import { and, asc, desc, eq, gt, gte, ne, sql } from "drizzle-orm";
import { assessments, discussions, llmCalls, replicas, users, versions } from "../../db/schema";
import type { Db } from "../../db/types";
import { inputChanges, limits, type DebateInputs } from "./inputs";
import type { CheckResult } from "./moderator";
import type { ClaimCheckView, DebateView, OutcomeView, StatusReason } from "./view";

// Every function takes the user and touches only the rows of that user.

export const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export async function createDiscussion(db: Db, userId: string, inputs: DebateInputs) {
  return db.transaction(async (tx) => {
    const title = inputs.topic.replace(/\s+/g, " ").slice(0, 120);
    const [discussion] = await tx
      .insert(discussions).values({ ownerId: userId, title }).returning({ id: discussions.id });
    await tx.insert(versions).values({ discussionId: discussion.id, number: 1, ...inputs });
    return discussion.id;
  });
}

const busySql = sql<boolean>`coalesce(${versions.leaseUntil} > now(), false)`;

/** The caller must check who may see it. */
export async function readView(db: Db, where: ReturnType<typeof and>): Promise<DebateView | null> {
  const [row] = await db
    .select({ version: versions, title: discussions.title, busy: busySql })
    .from(versions)
    .innerJoin(discussions, eq(discussions.id, versions.discussionId))
    .where(where)
    .orderBy(desc(versions.number))
    .limit(1);
  if (!row) return null;
  const { version, title, busy } = row;
  const [replicaRows, allCalls, assessmentRows, siblings, [others]] = await Promise.all([
    db.select().from(replicas).where(eq(replicas.versionId, version.id)).orderBy(asc(replicas.number)),
    db.select().from(llmCalls).where(eq(llmCalls.versionId, version.id)),
    db.select().from(assessments).where(eq(assessments.versionId, version.id)).orderBy(desc(assessments.createdAt)),
    db.select().from(versions).where(eq(versions.discussionId, version.discussionId)).orderBy(asc(versions.number)),
    db
      .select({ usd: sql`coalesce(sum(${llmCalls.costUsd}), 0)`.mapWith(Number) })
      .from(llmCalls)
      .innerJoin(versions, eq(versions.id, llmCalls.versionId))
      .where(and(eq(versions.discussionId, version.discussionId), ne(versions.id, version.id))),
  ]);
  // The running call has no real cost yet. Showing its highest cost would make the total jump.
  const running = busy ? allCalls.find((call) => call.id === version.leaseId) : undefined;
  // The claims are checked at the same time, so many calls can wait for their cost.
  const calls = allCalls.filter((call) =>
    call !== running && !(running?.purpose === "claims" && call.purpose === "claims" && call.costIsEstimate));
  const sum = (rows: typeof calls) => rows.reduce((total, call) => total + call.costUsd, 0);
  const spentUsd = sum(calls);
  const previous = siblings.findLast((sibling) => sibling.number < version.number);
  const assessmentsOf = (kind: "outcome" | "claims") => assessmentRows.filter((row) => row.kind === kind).map((row) => ({
    id: row.id,
    lastReplicaNumber: row.lastReplicaNumber,
    model: row.model,
    // Later replicas are removed only together with an edit of the one before them.
    outdated: replicaRows.some((replica) =>
      replica.number <= row.lastReplicaNumber && replica.editedAt !== null && replica.editedAt > row.createdAt),
    result: row.result,
  }));
  const lastCheck = assessmentRows.find((row) => row.kind === "check")?.result as CheckResult | undefined;

  return {
    discussionId: version.discussionId,
    versionId: version.id,
    versionNumber: version.number,
    versionNumbers: siblings.map((sibling) => sibling.number),
    changes: previous ? inputChanges(previous, version) : [],
    title,
    topic: version.topic,
    language: version.language,
    personas: version.personas,
    maxWords: version.maxWords,
    pauseAfter: version.pauseAfter,
    costLimitUsd: version.costLimitUsd,
    spentUsd,
    discussionSpentUsd: spentUsd + others.usd,
    status: version.status,
    statusReason: version.statusReason as StatusReason | null,
    busy,
    working: running?.purpose ?? null,
    proposal: version.statusReason?.startsWith("moderator_") ? (lastCheck?.reason ?? null) : null,
    openingAngle: version.openingAngle,
    openingReason: version.openingReason,
    replicas: replicaRows.map((replica) => {
      const own = calls.filter((call) => call.replicaId === replica.id);
      return {
        id: replica.id,
        number: replica.number,
        author: replica.author,
        text: replica.text,
        originalText: replica.originalText,
        sources: replica.sources,
        model: replica.model,
        // A replica without a running call was left behind by a stopped server.
        status: replica.status === "streaming" && !busy ? "failed" : replica.status,
        costUsd: sum(own),
        costIsEstimate: own.some((call) => call.costIsEstimate),
      };
    }),
    outcomes: assessmentsOf("outcome") as OutcomeView[],
    claimChecks: assessmentsOf("claims") as ClaimCheckView[],
  };
}

export async function getVersionView(db: Db, userId: string, versionId: string) {
  if (!isUuid(versionId)) return null;
  return readView(db, and(eq(versions.id, versionId), eq(discussions.ownerId, userId)));
}

/** One version of a discussion, or the newest. */
export async function getDiscussionView(db: Db, userId: string, discussionId: string, number?: number) {
  if (!isUuid(discussionId)) return null;
  return readView(db, and(
    eq(discussions.id, discussionId),
    eq(discussions.ownerId, userId),
    number === undefined ? undefined : eq(versions.number, number),
  ));
}

/** Locks the version until the end of the transaction, so nothing else changes it. */
export async function lockVersion(tx: Db, userId: string, versionId: string) {
  if (!isUuid(versionId)) return null;
  const [row] = await tx
    .select({ version: versions, busy: busySql })
    .from(versions)
    .innerJoin(discussions, eq(discussions.id, versions.discussionId))
    .where(and(eq(versions.id, versionId), eq(discussions.ownerId, userId)))
    .for("update", { of: versions });
  return row ?? null;
}

/**
 * True while a model works on another debate of this user. The lock on the user makes two
 * debates that start together wait for each other. Call it before lockVersion.
 */
export async function lockUser(tx: Db, userId: string, versionId: string) {
  await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("no key update");
  const [other] = await tx
    .select({ id: versions.id }).from(versions)
    .innerJoin(discussions, eq(discussions.id, versions.discussionId))
    .where(and(eq(discussions.ownerId, userId), sql`${versions.id}::text <> ${versionId}`, busySql))
    .limit(1);
  return { otherIsBusy: other !== undefined };
}

/**
 * Lets the user change a debate while no model works on it. A debate that runs in another tab
 * pauses. False: not possible now.
 */
async function changeDebate(
  db: Db, userId: string, versionId: string,
  change: (tx: Db) => Promise<{ reason?: StatusReason } | null>,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const row = await lockVersion(tx, userId, versionId);
    if (!row || row.busy || row.version.status === "ready") return false;
    const result = await change(tx);
    if (!result) return false;
    const { status, statusReason } = row.version;
    if (status !== "ended") {
      // The cost limit stays the reason, because the page must offer to raise it.
      const reason = statusReason === "cost_limit" ? statusReason : result.reason ?? statusReason ?? "user";
      await tx.update(versions).set({ status: "paused", statusReason: reason }).where(eq(versions.id, versionId));
    }
    return true;
  });
}

const cleanText = (text: string, max: number) => {
  const clean = text.trim();
  return clean && clean.length <= max ? clean : null;
};

/** The comment is not a turn: the same persona speaks next, and the pause comes at the same place. */
export async function addComment(db: Db, userId: string, versionId: string, text: string) {
  const clean = cleanText(text, limits.comment);
  if (!clean) return false;
  return changeDebate(db, userId, versionId, async (tx) => {
    // An unfinished replica would be made again before the comment. Its cost stays in llm_calls.
    await tx.delete(replicas).where(and(eq(replicas.versionId, versionId), ne(replicas.status, "complete")));
    const [{ last }] = await tx
      .select({ last: sql`coalesce(max(${replicas.number}), 0)`.mapWith(Number) })
      .from(replicas).where(eq(replicas.versionId, versionId));
    await tx.insert(replicas).values({ versionId, number: last + 1, author: "user", text: clean });
    return {};
  });
}

export async function editReplica(
  db: Db, userId: string, versionId: string, replicaId: string, text: string, later: "keep" | "remove",
) {
  const clean = cleanText(text, limits.replica);
  if (!clean || !isUuid(replicaId)) return false;
  return changeDebate(db, userId, versionId, async (tx) => {
    const [replica] = await tx
      .select().from(replicas).where(and(eq(replicas.id, replicaId), eq(replicas.versionId, versionId)));
    if (!replica || replica.author === "user" || replica.status !== "complete") return null;
    const original = replica.originalText ?? replica.text;
    await tx
      .update(replicas)
      .set({ text: clean, originalText: clean === original ? null : original, editedAt: sql`now()` })
      .where(eq(replicas.id, replicaId));
    if (later === "remove") {
      await tx.delete(replicas).where(and(eq(replicas.versionId, versionId), gt(replicas.number, replica.number)));
      // The next check counts from the replicas that are still there.
      await tx
        .update(assessments)
        .set({ lastReplicaNumber: replica.number })
        .where(and(
          eq(assessments.versionId, versionId), eq(assessments.kind, "check"),
          gt(assessments.lastReplicaNumber, replica.number),
        ));
    }
    return { reason: "edited" };
  });
}

/** A clean debate in the same discussion. Gives the number of the new version. */
export async function createVersion(db: Db, userId: string, discussionId: string, inputs: DebateInputs) {
  if (!isUuid(discussionId)) return null;
  return db.transaction(async (tx) => {
    // The lock stops two requests from taking the same number.
    const [discussion] = await tx
      .select({ id: discussions.id }).from(discussions).where(ownDiscussion(userId, discussionId)).for("update");
    if (!discussion) return null;
    const [{ last }] = await tx
      .select({ last: sql`coalesce(max(${versions.number}), 0)`.mapWith(Number) })
      .from(versions).where(eq(versions.discussionId, discussionId));
    await tx.insert(versions).values({ discussionId, number: last + 1, ...inputs });
    return last + 1;
  });
}

/** Finds the version of this user, or gives a condition that matches nothing. */
const ownVersion = (userId: string, versionId: string) =>
  and(
    eq(versions.id, isUuid(versionId) ? versionId : "00000000-0000-0000-0000-000000000000"),
    sql`${versions.discussionId} in (select ${discussions.id} from ${discussions} where ${discussions.ownerId} = ${userId})`,
  );

/** Start and Continue. After an error or the cost limit, the turns that are left stay. */
export async function continueDebate(db: Db, userId: string, versionId: string) {
  await db
    .update(versions)
    .set({
      status: "running",
      statusReason: null,
      replicasLeft: sql`case when ${versions.replicasLeft} > 0 then ${versions.replicasLeft} else ${versions.pauseAfter} end`,
    })
    .where(ownVersion(userId, versionId));
}

/** The replica that is being written is still finished and saved. */
export async function pauseDebate(db: Db, userId: string, versionId: string) {
  await db
    .update(versions)
    .set({ status: "paused", statusReason: "user" })
    .where(and(ownVersion(userId, versionId), eq(versions.status, "running")));
}

export async function endDebate(db: Db, userId: string, versionId: string) {
  await db
    .update(versions)
    .set({ status: "ended", statusReason: null, replicasLeft: 0 })
    .where(ownVersion(userId, versionId));
}

/** Only up, and at most to the general maximum. */
export async function raiseCostLimit(db: Db, userId: string, versionId: string, limit: number) {
  if (!Number.isFinite(limit) || limit > limits.costLimitUsd.max) return;
  await db
    .update(versions)
    .set({ costLimitUsd: limit })
    .where(and(ownVersion(userId, versionId), sql`${versions.costLimitUsd} < ${limit}`));
}

export async function listDiscussions(db: Db, userId: string) {
  const latest = db.$with("latest").as(
    db
      .selectDistinctOn([versions.discussionId], {
        discussionId: versions.discussionId, status: versions.status, busy: sql<boolean>`${busySql}`.as("busy"),
      })
      .from(versions)
      .orderBy(versions.discussionId, desc(versions.number)),
  );
  const cost = db.$with("cost").as(
    db
      .select({ discussionId: versions.discussionId, usd: sql<string>`sum(${llmCalls.costUsd})`.as("usd") })
      .from(llmCalls)
      .innerJoin(versions, eq(versions.id, llmCalls.versionId))
      .where(eq(llmCalls.userId, userId))
      .groupBy(versions.discussionId),
  );
  return db
    .with(latest, cost)
    .select({
      id: discussions.id,
      title: discussions.title,
      createdAt: discussions.createdAt,
      // A debate that says "running" without a model was interrupted.
      status: sql<DebateView["status"] | "interrupted">`case when ${latest.status} = 'running' and not ${latest.busy} then 'interrupted' else ${latest.status}::text end`,
      costUsd: sql`coalesce(${cost.usd}, 0)`.mapWith(Number),
    })
    .from(discussions)
    .innerJoin(latest, eq(latest.discussionId, discussions.id))
    .leftJoin(cost, eq(cost.discussionId, discussions.id))
    .where(eq(discussions.ownerId, userId))
    .orderBy(desc(discussions.createdAt));
}

const ownDiscussion = (userId: string, id: string) =>
  and(eq(discussions.id, id), eq(discussions.ownerId, userId));

export async function renameDiscussion(db: Db, userId: string, id: string, title: string) {
  const clean = title.trim().slice(0, 120);
  if (!isUuid(id) || !clean) return;
  await db.update(discussions).set({ title: clean }).where(ownDiscussion(userId, id));
}

export async function deleteDiscussion(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return;
  await db.delete(discussions).where(ownDiscussion(userId, id));
}

/** The calendar month in UTC. */
export const monthStart = sql`date_trunc('month', now() at time zone 'utc') at time zone 'utc'`;

export async function monthSpentUsd(db: Db, userId: string) {
  const [{ usd }] = await db
    .select({ usd: sql`coalesce(sum(${llmCalls.costUsd}), 0)`.mapWith(Number) })
    .from(llmCalls).where(and(eq(llmCalls.userId, userId), gte(llmCalls.createdAt, monthStart)));
  return usd;
}

/** What every user costs. Deleted discussions still count. */
export async function listUsage(db: Db) {
  const cost = db.$with("cost").as(
    db
      .select({
        userId: llmCalls.userId,
        total: sql<string>`sum(${llmCalls.costUsd})`.as("total"),
        month: sql<string>`coalesce(sum(${llmCalls.costUsd}) filter (where ${llmCalls.createdAt} >= ${monthStart}), 0)`.as("month"),
      })
      .from(llmCalls).groupBy(llmCalls.userId),
  );
  return db
    .with(cost)
    .select({
      id: users.id,
      email: users.email,
      createdAt: users.createdAt,
      discussions: sql`(select count(*) from ${discussions} where ${discussions.ownerId} = ${users.id})`.mapWith(Number),
      totalUsd: sql`coalesce(${cost.total}, 0)`.mapWith(Number),
      monthUsd: sql`coalesce(${cost.month}, 0)`.mapWith(Number),
    })
    .from(users)
    .leftJoin(cost, eq(cost.userId, users.id))
    .orderBy(desc(sql`coalesce(${cost.total}, 0)`), asc(users.email));
}
