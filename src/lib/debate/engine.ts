import { randomUUID } from "node:crypto";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { discussions, llmCalls, replicas, versions } from "../../db/schema";
import type { Db } from "../../db/types";
import { highestCostUsd } from "../openrouter/cost";
import { ModelError, type CallModel, type ModelAnswer, type ModelRequest } from "../openrouter/types";
import {
  openingRequest, otherPersona, readOpening, replicaRequest, type PersonaAuthor, type SpokenReplica,
} from "./prompts";
import { getVersionView } from "./store";
import type { StatusReason, StepEvent } from "./view";

const openingTimeoutMs = 45_000;
const replicaTimeoutMs = 170_000;
/** Longer than any call. After it, the call is lost and its replica can be made again. */
const lease = sql`now() + interval '4 minutes'`;
const openingTries = 2;

type Claim =
  | { kind: "stopped" }
  | { kind: "busy" }
  | { kind: "opening"; callId: string; request: ModelRequest }
  | { kind: "replica"; callId: string; request: ModelRequest; replicaId: string };

/**
 * Decides what comes next, checks the cost, and takes the lease. All in one transaction that
 * locks the version, so two requests can never start two calls.
 */
async function claim(db: Db, userId: string, versionId: string): Promise<Claim> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ version: versions, busy: sql<boolean>`coalesce(${versions.leaseUntil} > now(), false)` })
      .from(versions)
      .innerJoin(discussions, eq(discussions.id, versions.discussionId))
      .where(and(eq(versions.id, versionId), eq(discussions.ownerId, userId)))
      .for("update", { of: versions });
    if (!row || row.version.status !== "running") return { kind: "stopped" };
    if (row.busy) return { kind: "busy" };
    const { version } = row;

    const pause = async (reason: StatusReason): Promise<Claim> => {
      await tx
        .update(versions)
        .set({ status: "paused", statusReason: reason, leaseId: null, leaseUntil: null })
        .where(eq(versions.id, versionId));
      return { kind: "stopped" };
    };
    if (version.replicasLeft <= 0) return pause("turn_limit");

    /** False: the call could go over the limit. */
    const reserve = async (
      callId: string, purpose: "opening" | "replica", request: ModelRequest, replicaId?: string,
    ) => {
      await tx.insert(llmCalls).values({
        id: callId, userId, versionId, replicaId, purpose, model: request.model,
        costUsd: highestCostUsd(request), costIsEstimate: true,
      });
      await tx.update(versions).set({ leaseId: callId, leaseUntil: lease }).where(eq(versions.id, versionId));
    };
    const [{ spent }] = await tx
      .select({ spent: sql`coalesce(sum(${llmCalls.costUsd}), 0)`.mapWith(Number) })
      .from(llmCalls).where(eq(llmCalls.versionId, versionId));
    // One millionth of a dollar is the precision of the database.
    const fits = (request: ModelRequest) => spent + highestCostUsd(request) <= version.costLimitUsd + 1e-9;
    const callId = randomUUID();

    let { firstSpeaker } = version;
    if (!firstSpeaker) {
      const [{ tries }] = await tx
        .select({ tries: count() }).from(llmCalls)
        .where(and(eq(llmCalls.versionId, versionId), eq(llmCalls.purpose, "opening")));
      if (tries < openingTries) {
        const request = openingRequest(version);
        if (!fits(request)) return pause("cost_limit");
        await reserve(callId, "opening", request);
        return { kind: "opening", callId, request };
      }
      firstSpeaker = "persona_a";
      await tx.update(versions).set({ firstSpeaker }).where(eq(versions.id, versionId));
    }

    const rows = await tx
      .select().from(replicas).where(eq(replicas.versionId, versionId)).orderBy(asc(replicas.number));
    const spoken: SpokenReplica[] = rows.filter((replica) => replica.status === "complete");
    const last = spoken.findLast((replica) => replica.author !== "user")?.author as PersonaAuthor | undefined;
    const author = last ? otherPersona(last) : (firstSpeaker as PersonaAuthor);
    const request = replicaRequest(version, author, spoken);
    if (!fits(request)) return pause("cost_limit");

    const fresh = { author, text: "", sources: [], model: request.model, status: "streaming" as const };
    // A failed or lost replica is made again in its place.
    const unfinished = rows.find((replica) => replica.status !== "complete");
    const [{ id: replicaId }] = unfinished
      ? await tx.update(replicas).set(fresh).where(eq(replicas.id, unfinished.id)).returning({ id: replicas.id })
      : await tx
          .insert(replicas)
          .values({ versionId, number: (rows.at(-1)?.number ?? 0) + 1, ...fresh })
          .returning({ id: replicas.id });
    await reserve(callId, "replica", request, replicaId);
    return { kind: "replica", callId, request, replicaId };
  });
}

/** Writes the real cost. If it is unknown, the highest possible cost stays. */
async function settle(db: Db, callId: string, answer: ModelAnswer) {
  await db
    .update(llmCalls)
    .set({
      inputTokens: answer.inputTokens,
      outputTokens: answer.outputTokens,
      searches: answer.searches,
      ...(answer.costUsd !== null && { costUsd: answer.costUsd, costIsEstimate: false }),
    })
    .where(eq(llmCalls.id, callId));
}

/** Runs write only if this call still has the lease, and gives the lease back. */
async function finish(
  db: Db, versionId: string, callId: string,
  write: (tx: Db, version: typeof versions.$inferSelect) => Promise<Partial<typeof versions.$inferInsert>>,
) {
  await db.transaction(async (tx) => {
    const [version] = await tx
      .select().from(versions)
      .where(and(eq(versions.id, versionId), eq(versions.leaseId, callId)))
      .for("update");
    if (!version) return;
    const changes = await write(tx, version);
    await tx.update(versions).set({ ...changes, leaseId: null, leaseUntil: null }).where(eq(versions.id, versionId));
  });
}

function asModelError(error: unknown): ModelError {
  if (error instanceof ModelError) return error;
  return new ModelError("failed", (error as Error).message, {
    text: "", sources: [], inputTokens: null, outputTokens: null, searches: 0, costUsd: null,
  });
}

async function makeOpening(db: Db, callModel: CallModel, versionId: string, work: Claim & { kind: "opening" }) {
  let opening: ReturnType<typeof readOpening> = null;
  let answer: ModelAnswer;
  try {
    answer = await callModel(work.request, { timeoutMs: openingTimeoutMs });
    opening = readOpening(answer.text);
    if (!opening) console.error("The opening does not fit the schema");
  } catch (error) {
    const failure = asModelError(error);
    console.error(`Opening failed (${failure.kind}): ${failure.message}`);
    answer = failure.partial;
  }
  await settle(db, work.callId, answer);
  // Without an opening the next claim tries again, or lets persona A start.
  await finish(db, versionId, work.callId, async () => opening ?? {});
}

async function makeReplica(
  db: Db, callModel: CallModel, versionId: string, work: Claim & { kind: "replica" },
  onText: (text: string) => void,
) {
  let answer: ModelAnswer;
  let failure: ModelError | null = null;
  try {
    answer = await callModel(work.request, { timeoutMs: replicaTimeoutMs, onText });
  } catch (error) {
    failure = asModelError(error);
    console.error(`Replica failed (${failure.kind}): ${failure.message}`);
    answer = failure.partial;
  }
  await settle(db, work.callId, answer);
  await finish(db, versionId, work.callId, async (tx, version) => {
    await tx
      .update(replicas)
      .set({ text: answer.text.trim(), sources: answer.sources, status: failure ? "failed" : "complete" })
      .where(eq(replicas.id, work.replicaId));
    // The user can have paused or ended the debate in the meantime. That stays.
    const running = version.status === "running";
    if (failure) return running ? { status: "paused", statusReason: `model_${failure.kind}` } : {};
    const replicasLeft = Math.max(0, version.replicasLeft - 1);
    return running && replicasLeft === 0
      ? { replicasLeft, status: "paused", statusReason: "turn_limit" }
      : { replicasLeft };
  });
}

/**
 * Makes the next replica, and the opening before it if needed.
 * "busy": another request does it now. "done": see the last view.
 */
export async function runStep(options: {
  db: Db;
  callModel: CallModel;
  userId: string;
  versionId: string;
  emit: (event: StepEvent) => void;
}): Promise<"busy" | "done"> {
  const { db, callModel, userId, versionId, emit } = options;
  const emitView = async () => {
    const view = await getVersionView(db, userId, versionId);
    if (view) emit({ type: "view", view });
  };
  while (true) {
    const work = await claim(db, userId, versionId);
    if (work.kind === "busy") return "busy";
    await emitView();
    if (work.kind === "stopped") return "done";
    if (work.kind === "opening") {
      await makeOpening(db, callModel, versionId, work);
      continue;
    }
    await makeReplica(db, callModel, versionId, work, (text) => emit({ type: "text", text }));
    await emitView();
    return "done";
  }
}
