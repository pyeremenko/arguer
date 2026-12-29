import { and, asc, desc, eq, sql } from "drizzle-orm";
import { discussions, llmCalls, replicas, versions } from "../../db/schema";
import type { Db } from "../../db/types";
import { limits, type DebateInputs } from "./inputs";
import type { DebateView, StatusReason } from "./view";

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

async function readView(db: Db, where: ReturnType<typeof and>): Promise<DebateView | null> {
  const [row] = await db
    .select({ version: versions, title: discussions.title, busy: busySql })
    .from(versions)
    .innerJoin(discussions, eq(discussions.id, versions.discussionId))
    .where(where)
    .orderBy(desc(versions.number))
    .limit(1);
  if (!row) return null;
  const { version, title, busy } = row;
  const [replicaRows, allCalls] = await Promise.all([
    db.select().from(replicas).where(eq(replicas.versionId, version.id)).orderBy(asc(replicas.number)),
    db.select().from(llmCalls).where(eq(llmCalls.versionId, version.id)),
  ]);
  // The running call has no real cost yet. Showing its highest cost would make the total jump.
  const calls = allCalls.filter((call) => !(busy && call.id === version.leaseId));
  const sum = (rows: typeof calls) => rows.reduce((total, call) => total + call.costUsd, 0);

  return {
    versionId: version.id,
    versionNumber: version.number,
    title,
    topic: version.topic,
    language: version.language,
    personas: version.personas,
    maxWords: version.maxWords,
    pauseAfter: version.pauseAfter,
    costLimitUsd: version.costLimitUsd,
    spentUsd: sum(calls),
    status: version.status,
    statusReason: version.statusReason as StatusReason | null,
    busy,
    openingAngle: version.openingAngle,
    openingReason: version.openingReason,
    replicas: replicaRows.map((replica) => {
      const own = calls.filter((call) => call.replicaId === replica.id);
      return {
        id: replica.id,
        number: replica.number,
        author: replica.author,
        text: replica.text,
        sources: replica.sources,
        model: replica.model,
        // A replica without a running call was left behind by a stopped server.
        status: replica.status === "streaming" && !busy ? "failed" : replica.status,
        costUsd: sum(own),
        costIsEstimate: own.some((call) => call.costIsEstimate),
      };
    }),
  };
}

export async function getVersionView(db: Db, userId: string, versionId: string) {
  if (!isUuid(versionId)) return null;
  return readView(db, and(eq(versions.id, versionId), eq(discussions.ownerId, userId)));
}

/** The newest version of a discussion. */
export async function getDiscussionView(db: Db, userId: string, discussionId: string) {
  if (!isUuid(discussionId)) return null;
  return readView(db, and(eq(discussions.id, discussionId), eq(discussions.ownerId, userId)));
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
        discussionId: versions.discussionId, status: versions.status, language: versions.language,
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
      status: latest.status,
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
