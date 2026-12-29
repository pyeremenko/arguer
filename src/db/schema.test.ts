import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

const { users, discussions, versions, replicas, llmCalls } = schema;
const client = new PGlite();
const db = drizzle(client, { schema });

before(async () => {
  await migrate(db, { migrationsFolder: "drizzle" });
  // The second run must change nothing.
  await migrate(db, { migrationsFolder: "drizzle" });
});
after(() => client.close());

const persona = { role: "Scientist", pointOfView: "For", model: "test/model", webSearch: false };
const inputs = {
  topic: "First topic",
  language: "en",
  personas: [{ name: "Ada", ...persona }, { name: "Боб", ...persona }] as [schema.Persona, schema.Persona],
  maxWords: 150,
  pauseAfter: 6,
  costLimitUsd: 0.33,
};

let count = 0;
async function makeDiscussion() {
  const [user] = await db.insert(users).values({ email: `user${++count}@example.com` }).returning();
  const [discussion] = await db.insert(discussions).values({ ownerId: user.id, title: "Test" }).returning();
  const [version] = await db.insert(versions).values({ discussionId: discussion.id, number: 1, ...inputs }).returning();
  return { user, discussion, version };
}

/** Drizzle wraps the database error, so look at the cause. */
const code = (expected: string) => (error: Error) => (error.cause as { code?: string })?.code === expected;
const uniqueViolation = code("23505");
const checkViolation = code("23514");

test("writes and reads a version", async () => {
  const { version } = await makeDiscussion();
  const [read] = await db.select().from(versions).where(eq(versions.id, version.id));
  assert.deepEqual(read.personas, inputs.personas);
  assert.equal(read.costLimitUsd, 0.33);
  assert.equal(read.status, "ready");
});

test("a second version does not change the first one", async () => {
  const { discussion } = await makeDiscussion();
  await db.insert(versions).values({ discussionId: discussion.id, number: 2, ...inputs, topic: "Second topic" });
  const rows = await db.select().from(versions).where(eq(versions.discussionId, discussion.id)).orderBy(versions.number);
  assert.deepEqual(rows.map((row) => row.topic), ["First topic", "Second topic"]);
});

test("refuses repeated numbers", async () => {
  const { discussion, version } = await makeDiscussion();
  await assert.rejects(db.insert(versions).values({ discussionId: discussion.id, number: 1, ...inputs }), uniqueViolation);
  const replica = { versionId: version.id, number: 3, author: "persona_a" as const, text: "Hi" };
  await db.insert(replicas).values(replica);
  await assert.rejects(db.insert(replicas).values(replica), uniqueViolation);
});

test("refuses wrong inputs", async () => {
  const { discussion } = await makeDiscussion();
  const next = { discussionId: discussion.id, number: 2, ...inputs };
  await assert.rejects(db.insert(versions).values({ ...next, costLimitUsd: 0 }), checkViolation);
  await assert.rejects(db.insert(versions).values({ ...next, personas: [inputs.personas[0]] as never }), checkViolation);
});

test("cost records stay when a discussion is deleted", async () => {
  const { user, discussion, version } = await makeDiscussion();
  await db.insert(replicas).values({ versionId: version.id, number: 1, author: "persona_a" });
  await db.insert(llmCalls).values({
    userId: user.id, versionId: version.id, purpose: "replica", model: "test/model", costUsd: 0.000123,
  });
  await db.delete(discussions).where(eq(discussions.id, discussion.id));
  assert.equal(await db.$count(versions, eq(versions.discussionId, discussion.id)), 0);
  assert.equal(await db.$count(replicas, eq(replicas.versionId, version.id)), 0);
  const [call] = await db.select().from(llmCalls).where(eq(llmCalls.userId, user.id));
  assert.equal(call.versionId, null);
  assert.equal(call.costUsd, 0.000123);
});
