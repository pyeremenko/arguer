import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { assessments, llmCalls, replicas, versions } from "../../db/schema";
import type { Db } from "../../db/types";
import { log } from "../log";
import { highestCostUsd } from "../openrouter/cost";
import { ModelError, type CallModel, type ModelAnswer, type ModelRequest } from "../openrouter/types";
import {
  checkClaimRequest, claimsRequest, highestClaimCheckUsd, maxClaims, readClaimAnswer, readClaims, type CheckedClaim,
} from "./claims";
import {
  checkRequest, isCheckDue, isProposal, outcomeRequest, readCheck, readOutcome,
  type CheckResult, type TranscriptReplica,
} from "./moderator";
import {
  openingRequest, otherPersona, readOpening, replicaRequest, type PersonaAuthor,
} from "./prompts";
import { getSpentUsd } from "./balance";
import { getVersionView, lockUser, lockVersion } from "./store";
import { readSuggestion, suggestRequest, type SuggestedPersona } from "./suggest";
import type { StatusReason, StepEvent } from "./view";

/** For the opening and the check. */
const moderatorTimeoutMs = 45_000;
/** For a replica and the outcome. */
const longTimeoutMs = 170_000;
/** Longer than any call. After it, the call is lost and its replica can be made again. */
const lease = sql`now() + interval '4 minutes'`;
/** The claims are found first, and both steps must end before the lease. */
const claimTimeoutMs = 150_000;
const openingTries = 2;

type Claim =
  | { kind: "stopped" }
  | { kind: "busy" }
  | { kind: "opening"; callId: string; request: ModelRequest }
  | { kind: "check"; callId: string; request: ModelRequest; lastReplicaNumber: number }
  | { kind: "replica"; callId: string; request: ModelRequest; replicaId: string };

type Version = typeof versions.$inferSelect;

type Purpose = typeof llmCalls.$inferInsert["purpose"];
/** Who pays, and the credit of this person, before the costs. null: no limit, for scripts and tests. */
export type Payer = { userId: string; creditUsd: number | null };
// One millionth of a dollar is the precision of the database.
const isOver = (usd: number, limit: number) => usd > limit + 1e-9;

/** Call it only after lockUser: two calls at the same time must not both fit into the rest of the balance. */
async function isOverBalance(tx: Db, { userId, creditUsd }: Payer, costUsd: number) {
  return creditUsd !== null && isOver((await getSpentUsd(tx, userId)) + costUsd, creditUsd);
}

/** Which limit this cost could break. */
async function brokenLimit(tx: Db, payer: Payer, version: Version, costUsd: number) {
  const [{ spent }] = await tx
    .select({ spent: sql`coalesce(sum(${llmCalls.costUsd}), 0)`.mapWith(Number) })
    .from(llmCalls).where(eq(llmCalls.versionId, version.id));
  if (isOver(spent + costUsd, version.costLimitUsd)) return "cost_limit" as const;
  return (await isOverBalance(tx, payer, costUsd)) ? ("user_limit" as const) : null;
}

type NewCall = { id: string; purpose: Purpose; request: ModelRequest };

/** Saves the highest cost. The real cost replaces it after the call. */
const saveCall = (tx: Db, { userId }: Payer, versionId: string | null, { id, purpose, request }: NewCall) =>
  tx.insert(llmCalls).values({
    id, userId, versionId, purpose, model: request.model, costUsd: highestCostUsd(request), costIsEstimate: true,
  });

/** Saves the highest cost and takes the lease, or gives the limit that the call could break. */
async function reserve(tx: Db, payer: Payer, version: Version, call: NewCall, laterCostUsd = 0) {
  const broken = await brokenLimit(tx, payer, version, highestCostUsd(call.request) + laterCostUsd);
  if (broken) return broken;
  await saveCall(tx, payer, version.id, call);
  await tx.update(versions).set({ leaseId: call.id, leaseUntil: lease }).where(eq(versions.id, version.id));
  return null;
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
async function claim(db: Db, payer: Payer, versionId: string): Promise<Claim> {
  const { userId } = payer;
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
      if (!(await reserve(tx, payer, version, { id: callId, purpose: "check", request }))) {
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
        const broken = await reserve(tx, payer, version, { id: callId, purpose: "opening", request });
        return broken ? pause(broken) : { kind: "opening", callId, request };
      }
      firstSpeaker = "persona_a";
      await tx.update(versions).set({ firstSpeaker }).where(eq(versions.id, versionId));
    }

    const last = spoken.findLast((replica) => replica.author !== "user")?.author as PersonaAuthor | undefined;
    const author = last ? otherPersona(last) : (firstSpeaker as PersonaAuthor);
    const request = replicaRequest(version, author, spoken);
    const broken = await reserve(tx, payer, version, { id: callId, purpose: "replica", request });
    if (broken) return pause(broken);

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

export type Work = Payer & {
  db: Db;
  callModel: CallModel;
  versionId: string;
  emit: (event: StepEvent) => void;
};

async function sendView({ db, userId, versionId, emit }: Work) {
  const view = await getVersionView(db, userId, versionId);
  if (view) emit({ type: "view", view });
}

/**
 * Makes one replica (with the opening before it if needed) or one check of the moderator.
 * "busy": another request does it now. "done": see the last view.
 */
export async function runStep(options: Work): Promise<"busy" | "done"> {
  const { db, callModel, versionId, emit } = options;
  const emitView = () => sendView(options);
  while (true) {
    const work = await claim(db, options, versionId);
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

/**
 * Reads the whole debate for the user: an outcome estimate or a check of claims. Only when the
 * debate does not run. "make" gives the result to save, or the reason why there is none.
 */
async function runAssessment(
  options: Work, kind: "outcome" | "claims",
  requestFor: (version: Version, spoken: TranscriptReplica[]) => { request: ModelRequest; laterCostUsd?: number },
  make: (work: { callId: string; request: ModelRequest; version: Version; spoken: TranscriptReplica[] }) =>
    Promise<{ value: object } | { failed: ModelError["kind"] }>,
): Promise<"busy" | "done"> {
  const { db, userId, versionId, emit } = options;
  const work = await db.transaction(async (tx) => {
    const { otherIsBusy } = await lockUser(tx, userId, versionId);
    const row = await lockVersion(tx, userId, versionId);
    if (row?.busy) return "busy" as const;
    const spoken = spokenOf(await readReplicas(tx, versionId));
    const authors = new Set(spoken.map((replica) => replica.author));
    if (!row || !authors.has("persona_a") || !authors.has("persona_b")) return null;
    // Another tab must not go on while the model reads.
    if (row.version.status === "running") {
      await tx.update(versions).set({ status: "paused", statusReason: "user" }).where(eq(versions.id, versionId));
    }
    if (otherIsBusy) return "other_running" as const;
    const callId = randomUUID();
    const { request, laterCostUsd } = requestFor(row.version, spoken);
    const broken = await reserve(tx, options, row.version, { id: callId, purpose: kind, request }, laterCostUsd);
    return broken ?? { callId, request, version: row.version, spoken };
  });
  if (work === "busy") return "busy";
  await sendView(options);
  if (!work) return "done";
  if (typeof work === "string") {
    emit({ type: "refused", reason: work });
    return "done";
  }
  const made = await make(work);
  await finish(db, versionId, work.callId, async (tx) => {
    if ("value" in made) {
      await tx.insert(assessments).values({
        versionId, kind, lastReplicaNumber: work.spoken.at(-1)!.number, result: made.value, model: work.request.model,
      });
    }
    return {};
  });
  await sendView(options);
  if ("failed" in made) emit({ type: "refused", reason: `model_${made.failed}` });
  return "done";
}

/** Estimates the outcome of a debate that does not run now. */
export const runOutcome = (options: Work) =>
  runAssessment(
    options, "outcome",
    (version, spoken) => ({ request: outcomeRequest(version, spoken) }),
    (work) => askForJson(options.db, options.callModel, work, longTimeoutMs, (text) => readOutcome(text, work.spoken)),
  );

/** Finds the main claims of the debate and looks for each one on the web. */
export const runClaims = (options: Work) =>
  runAssessment(
    options, "claims",
    // The whole check must fit into the limit before the first call.
    (version, spoken) => ({
      request: claimsRequest(version, spoken), laterCostUsd: maxClaims * highestClaimCheckUsd(version),
    }),
    async (work) => {
      const { db, callModel, versionId } = options;
      const found = await askForJson(db, callModel, work, moderatorTimeoutMs, (text) => readClaims(text, work.spoken));
      if ("failed" in found) return found;
      const calls = found.value.map((claim) => ({ claim, id: randomUUID(), request: checkClaimRequest(work.version, claim.text) }));
      const mayGoOn = await db.transaction(async (tx) => {
        await lockUser(tx, options.userId, versionId);
        const [version] = await tx
          .select().from(versions).where(and(eq(versions.id, versionId), eq(versions.leaseId, work.callId))).for("update");
        const costUsd = calls.reduce((sum, call) => sum + highestCostUsd(call.request), 0);
        if (!version || (await brokenLimit(tx, options, version, costUsd))) return false;
        for (const { id, request } of calls) await saveCall(tx, options, versionId, { id, request, purpose: "claims" });
        return true;
      });
      if (!mayGoOn) return { failed: "failed" as const };
      const claims = await Promise.all(calls.map(async ({ claim, id, request }): Promise<CheckedClaim> => {
        let answer: ModelAnswer;
        try {
          answer = await callModel(request, { timeoutMs: claimTimeoutMs });
        } catch (error) {
          const failure = asModelError(error);
          logFailure("A claim check", failure);
          await settle(db, id, failure.partial);
          return { ...claim, verdict: "failed", explanation: "", sources: [] };
        }
        await settle(db, id, answer);
        return { ...claim, ...readClaimAnswer(answer) };
      }));
      return { value: { claims } };
    },
  );

/** Suggests two personas for a topic. It belongs to no debate, so only the monthly limit counts. */
export async function runSuggestion(
  { db, callModel, ...payer }: Payer & { db: Db; callModel: CallModel }, topic: string, language: string,
): Promise<{ personas: [SuggestedPersona, SuggestedPersona] } | { refused: StatusReason }> {
  const work = { callId: randomUUID(), request: suggestRequest(topic, language) };
  const saved = await db.transaction(async (tx) => {
    await lockUser(tx, payer.userId, "");
    if (await isOverBalance(tx, payer, highestCostUsd(work.request))) return false;
    await saveCall(tx, payer, null, { id: work.callId, purpose: "suggest", request: work.request });
    return true;
  });
  if (!saved) return { refused: "user_limit" };
  const made = await askForJson(db, callModel, work, moderatorTimeoutMs, readSuggestion);
  return "value" in made ? { personas: made.value } : { refused: `model_${made.failed}` };
}
