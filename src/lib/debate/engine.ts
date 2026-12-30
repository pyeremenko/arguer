import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { assessments, llmCalls, replicas, versions } from "../../db/schema";
import type { Db } from "../../db/types";
import { log } from "../log";
import { highestCostUsd } from "../openrouter/cost";
import { ModelError, type CallModel, type ModelAnswer, type ModelRequest } from "../openrouter/types";
import {
  checkRequest, isCheckDue, isProposal, outcomeRequest, readCheck, readOutcome,
  type CheckResult, type TranscriptReplica,
} from "./moderator";
import {
  openingRequest, otherPersona, readOpening, replicaRequest, type PersonaAuthor,
} from "./prompts";
import { getVersionView, lockUser, lockVersion } from "./store";
import type { StatusReason, StepEvent } from "./view";

/** For the opening and the check. */
const moderatorTimeoutMs = 45_000;
/** For a replica and the outcome. */
const longTimeoutMs = 170_000;
/** Longer than any call. After it, the call is lost and its replica can be made again. */
const lease = sql`now() + interval '4 minutes'`;
const openingTries = 2;

type Claim =
  | { kind: "stopped" }
  | { kind: "busy" }
  | { kind: "opening"; callId: string; request: ModelRequest }
  | { kind: "check"; callId: string; request: ModelRequest; lastReplicaNumber: number }
  | { kind: "replica"; callId: string; request: ModelRequest; replicaId: string };

type Version = typeof versions.$inferSelect;

/** Saves the highest cost and takes the lease. False: the call could go over the limit. */
async function reserve(
  tx: Db, userId: string, version: Version,
  call: { id: string; purpose: "opening" | "replica" | "check" | "outcome"; request: ModelRequest },
) {
  const costUsd = highestCostUsd(call.request);
  const [{ spent }] = await tx
    .select({ spent: sql`coalesce(sum(${llmCalls.costUsd}), 0)`.mapWith(Number) })
    .from(llmCalls).where(eq(llmCalls.versionId, version.id));
  // One millionth of a dollar is the precision of the database.
  if (spent + costUsd > version.costLimitUsd + 1e-9) return false;
  await tx.insert(llmCalls).values({
    id: call.id, userId, versionId: version.id, purpose: call.purpose, model: call.request.model,
    costUsd, costIsEstimate: true,
  });
  await tx.update(versions).set({ leaseId: call.id, leaseUntil: lease }).where(eq(versions.id, version.id));
  return true;
}

const readReplicas = (tx: Db, versionId: string) =>
  tx.select().from(replicas).where(eq(replicas.versionId, versionId)).orderBy(asc(replicas.number));
const spokenOf = (rows: Awaited<ReturnType<typeof readReplicas>>): TranscriptReplica[] =>
  rows
    .filter((replica) => replica.status === "complete")
    .map(({ number, author, text, originalText }) => ({ number, author, text, edited: originalText !== null }));

async function checkIsDue(tx: Db, versionId: string, spoken: TranscriptReplica[]) {
  const [last] = await tx
    .select().from(assessments)
    .where(and(eq(assessments.versionId, versionId), eq(assessments.kind, "check")))
    .orderBy(desc(assessments.createdAt)).limit(1);
  return isCheckDue(spoken, last && { ...last, result: last.result as CheckResult });
}

/**
 * Decides what comes next, checks the cost, and takes the lease. All in one transaction that
 * locks the version, so two requests can never start two calls.
 */
async function claim(db: Db, userId: string, versionId: string): Promise<Claim> {
  return db.transaction(async (tx) => {
    const { otherIsBusy } = await lockUser(tx, userId, versionId);
    const row = await lockVersion(tx, userId, versionId);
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
    if (otherIsBusy) return pause("other_running");
    const callId = randomUUID();
    const rows = await readReplicas(tx, versionId);
    const spoken = spokenOf(rows);

    if (await checkIsDue(tx, versionId, spoken)) {
      const request = checkRequest(version, spoken);
      // Without money for a check the debate goes on. The next replica has its own cost check.
      if (await reserve(tx, userId, version, { id: callId, purpose: "check", request })) {
        return { kind: "check", callId, request, lastReplicaNumber: spoken.at(-1)!.number };
      }
    }
    if (version.replicasLeft <= 0) return pause("turn_limit");

    let { firstSpeaker } = version;
    if (!firstSpeaker) {
      const [{ tries }] = await tx
        .select({ tries: count() }).from(llmCalls)
        .where(and(eq(llmCalls.versionId, versionId), eq(llmCalls.purpose, "opening")));
      if (tries < openingTries) {
        const request = openingRequest(version);
        return (await reserve(tx, userId, version, { id: callId, purpose: "opening", request }))
          ? { kind: "opening", callId, request }
          : pause("cost_limit");
      }
      firstSpeaker = "persona_a";
      await tx.update(versions).set({ firstSpeaker }).where(eq(versions.id, versionId));
    }

    const last = spoken.findLast((replica) => replica.author !== "user")?.author as PersonaAuthor | undefined;
    const author = last ? otherPersona(last) : (firstSpeaker as PersonaAuthor);
    const request = replicaRequest(version, author, spoken);
    if (!(await reserve(tx, userId, version, { id: callId, purpose: "replica", request }))) return pause("cost_limit");

    const fresh = { author, text: "", sources: [], model: request.model, status: "streaming" as const };
    // A failed or lost replica is made again in its place.
    const unfinished = rows.find((replica) => replica.status !== "complete");
    const [{ id: replicaId }] = unfinished
      ? await tx.update(replicas).set(fresh).where(eq(replicas.id, unfinished.id)).returning({ id: replicas.id })
      : await tx
          .insert(replicas)
          .values({ versionId, number: (rows.at(-1)?.number ?? 0) + 1, ...fresh })
          .returning({ id: replicas.id });
    await tx.update(llmCalls).set({ replicaId }).where(eq(llmCalls.id, callId));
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
  write: (tx: Db, version: Version) => Promise<Partial<typeof versions.$inferInsert>>,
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

/** A busy model is normal. The other kinds need the owner, for example to add credit. */
function logFailure(what: string, { kind, message }: ModelError) {
  const passes = kind === "busy" || kind === "timeout" || kind === "cut";
  log(passes ? "WARNING" : "ERROR", `${what} failed (${kind}): ${message}`);
}

function asModelError(error: unknown): ModelError {
  if (error instanceof ModelError) return error;
  return new ModelError("failed", (error as Error).message, {
    text: "", sources: [], inputTokens: null, outputTokens: null, searches: 0, costUsd: null,
  });
}

/** Calls a model for JSON and counts the cost. An answer that does not fit is a failure. */
async function askForJson<T>(
  db: Db, callModel: CallModel, work: { callId: string; request: ModelRequest }, timeoutMs: number,
  read: (text: string) => T | null,
): Promise<{ value: T } | { failed: ModelError["kind"] }> {
  const name = work.request.schema?.name;
  try {
    const answer = await callModel(work.request, { timeoutMs });
    await settle(db, work.callId, answer);
    const value = read(answer.text);
    if (value) return { value };
    log("WARNING", `The ${name} does not fit the schema`);
    return { failed: "failed" };
  } catch (error) {
    const failure = asModelError(error);
    logFailure(`The ${name}`, failure);
    await settle(db, work.callId, failure.partial);
    return { failed: failure.kind };
  }
}

async function makeOpening(db: Db, callModel: CallModel, versionId: string, work: Claim & { kind: "opening" }) {
  const opening = await askForJson(db, callModel, work, moderatorTimeoutMs, readOpening);
  // Without an opening the next claim tries again, or lets persona A start.
  await finish(db, versionId, work.callId, async () => ("value" in opening ? opening.value : {}));
}

async function makeCheck(db: Db, callModel: CallModel, versionId: string, work: Claim & { kind: "check" }) {
  const check = await askForJson(db, callModel, work, moderatorTimeoutMs, readCheck);
  const result: CheckResult = "value" in check ? check.value : { verdict: "failed", reason: "" };
  await finish(db, versionId, work.callId, async (tx, version) => {
    await tx.insert(assessments).values({
      versionId, kind: "check", lastReplicaNumber: work.lastReplicaNumber, result, model: work.request.model,
    });
    if (version.status === "ended") return {};
    // Also when the user paused in the meantime: the proposal says more.
    if (isProposal(result.verdict)) return { status: "paused", statusReason: `moderator_${result.verdict}` };
    return version.status === "running" && version.replicasLeft <= 0
      ? { status: "paused", statusReason: "turn_limit" }
      : {};
  });
}

async function makeReplica(
  db: Db, callModel: CallModel, versionId: string, work: Claim & { kind: "replica" },
  onText: (text: string) => void,
) {
  let answer: ModelAnswer;
  let failure: ModelError | null = null;
  try {
    answer = await callModel(work.request, { timeoutMs: longTimeoutMs, onText });
  } catch (error) {
    failure = asModelError(error);
    logFailure("A replica", failure);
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
    // The moderator checks before the pause.
    const checkNext = running && (await checkIsDue(tx, versionId, spokenOf(await readReplicas(tx, versionId))));
    return running && replicasLeft === 0 && !checkNext
      ? { replicasLeft, status: "paused", statusReason: "turn_limit" }
      : { replicasLeft };
  });
}

/**
 * Makes one replica (with the opening before it if needed) or one check of the moderator.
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
    if (work.kind === "check") await makeCheck(db, callModel, versionId, work);
    else await makeReplica(db, callModel, versionId, work, (text) => emit({ type: "text", text }));
    await emitView();
    return "done";
  }
}

/** Estimates the outcome of a debate that does not run now. */
export async function runOutcome(options: {
  db: Db;
  callModel: CallModel;
  userId: string;
  versionId: string;
  emit: (event: StepEvent) => void;
}): Promise<"busy" | "done"> {
  const { db, callModel, userId, versionId, emit } = options;
  const work = await db.transaction(async (tx) => {
    const { otherIsBusy } = await lockUser(tx, userId, versionId);
    const row = await lockVersion(tx, userId, versionId);
    if (row?.busy) return "busy" as const;
    const spoken = spokenOf(await readReplicas(tx, versionId));
    const authors = new Set(spoken.map((replica) => replica.author));
    if (!row || !authors.has("persona_a") || !authors.has("persona_b")) return null;
    // Another tab must not go on while the outcome is made.
    if (row.version.status === "running") {
      await tx.update(versions).set({ status: "paused", statusReason: "user" }).where(eq(versions.id, versionId));
    }
    if (otherIsBusy) return "other_running" as const;
    const callId = randomUUID();
    const request = outcomeRequest(row.version, spoken);
    const paid = await reserve(tx, userId, row.version, { id: callId, purpose: "outcome", request });
    return paid ? { callId, request, spoken } : ("cost_limit" as const);
  });
  if (work === "busy") return "busy";
  const emitView = async () => {
    const view = await getVersionView(db, userId, versionId);
    if (view) emit({ type: "view", view });
  };
  await emitView();
  if (!work) return "done";
  if (typeof work === "string") {
    emit({ type: "refused", reason: work });
    return "done";
  }
  const outcome = await askForJson(db, callModel, work, longTimeoutMs, (text) => readOutcome(text, work.spoken));
  await finish(db, versionId, work.callId, async (tx) => {
    if ("value" in outcome) {
      await tx.insert(assessments).values({
        versionId, kind: "outcome", lastReplicaNumber: work.spoken.at(-1)!.number,
        result: outcome.value, model: work.request.model,
      });
    }
    return {};
  });
  await emitView();
  if ("failed" in outcome) emit({ type: "refused", reason: `model_${outcome.failed}` });
  return "done";
}
