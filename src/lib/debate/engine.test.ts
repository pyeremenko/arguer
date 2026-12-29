import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "../../db/schema";
import { ModelError, type CallModel, type ModelRequest } from "../openrouter/types";
import { runStep } from "./engine";
import {
  continueDebate, createDiscussion, deleteDiscussion, endDebate, getDiscussionView, getVersionView,
  listDiscussions, pauseDebate, raiseCostLimit, renameDiscussion,
} from "./store";
import type { DebateView, StepEvent } from "./view";

const client = new PGlite();
const db = drizzle(client, { schema });
let userId: string;
let strangerId: string;

before(async () => {
  mock.method(console, "error", () => {});
  await migrate(db, { migrationsFolder: "drizzle" });
  [{ id: userId }, { id: strangerId }] = await db
    .insert(schema.users).values([{ email: "a@example.com" }, { email: "b@example.com" }]).returning();
});
after(() => client.close());

const inputs = {
  topic: "Coffee", language: "en" as const, maxWords: 100, pauseAfter: 4, costLimitUsd: 1,
  personas: [
    { name: "Ada", role: "Doctor", pointOfView: "Yes", model: "openai/gpt-6.2-sol", webSearch: false },
    { name: "Bob", role: "Coach", pointOfView: "No", model: "anthropic/claude-sonnet-5.6", webSearch: false },
  ] as [schema.Persona, schema.Persona],
};
const answer = (text: string, costUsd: number | null = 0.001) => ({
  text, sources: [], inputTokens: 1, outputTokens: 1, searches: 0, costUsd,
});
const opening = answer('{"reason":"r","firstSpeaker":"B","openingAngle":"Why?"}');

/** Good answers, except where a test says something else. */
function fakeModel(override: (request: ModelRequest, n: number) => ReturnType<CallModel> | undefined = () => undefined) {
  const requests: ModelRequest[] = [];
  const callModel: CallModel = async (request, { onText }) => {
    const n = requests.push(request);
    const other = override(request, n);
    if (other) return other;
    if (request.schema) return opening;
    onText?.(`Text ${n}`);
    return answer(`Text ${n}`);
  };
  return { callModel, requests };
}
const fails = (kind: "busy" | "failed", text = "", costUsd: number | null = 0) =>
  Promise.reject(new ModelError(kind, kind, answer(text, costUsd)));

async function start(changes: Partial<typeof inputs> = {}) {
  const discussionId = await createDiscussion(db, userId, { ...inputs, ...changes });
  const { versionId } = (await getDiscussionView(db, userId, discussionId))!;
  await continueDebate(db, userId, versionId);
  return { discussionId, versionId };
}
const view = async (versionId: string) => (await getVersionView(db, userId, versionId))!;
const step = (versionId: string, callModel: CallModel, emit: (event: StepEvent) => void = () => {}) =>
  runStep({ db, callModel, userId, versionId, emit });
/** What the browser does: ask until the debate does not run. */
async function runToPause(versionId: string, callModel: CallModel): Promise<DebateView> {
  for (let i = 0; i < 30; i++) {
    await step(versionId, callModel);
    const now = await view(versionId);
    if (now.status !== "running") return now;
  }
  assert.fail("The debate never pauses");
}
const authors = (v: DebateView) => v.replicas.map((r) => r.author.at(-1)).join("");

test("opening, strict turns, pause after n, continue", async () => {
  const { versionId } = await start();
  const { callModel, requests } = fakeModel();
  let now = await runToPause(versionId, callModel);
  assert.equal(authors(now), "baba");
  assert.deepEqual([now.status, now.statusReason, now.openingAngle], ["paused", "turn_limit", "Why?"]);
  assert.deepEqual(now.replicas.map((r) => r.number), [1, 2, 3, 4]);
  assert.match(requests[1].input[0].content, /Why\?/);
  assert.equal(now.spentUsd.toFixed(6), "0.005000");

  await step(versionId, callModel);
  assert.equal(requests.length, 5, "a paused debate makes no call");

  await continueDebate(db, userId, versionId);
  now = await runToPause(versionId, callModel);
  assert.equal(authors(now), "babababa");
});

test("the events show the opening, the text and the result", async () => {
  const { versionId } = await start();
  const events: StepEvent[] = [];
  await step(versionId, fakeModel().callModel, (event) => events.push(event));
  assert.deepEqual(events.map((e) => (e.type === "text" ? "text" : `${e.view.busy}:${e.view.replicas[0]?.status}`)), [
    "true:undefined", "true:streaming", "text", "false:complete",
  ]);
});

test("a moderator that fails twice lets persona A start", async () => {
  const { versionId } = await start();
  const { callModel, requests } = fakeModel((request, n) =>
    request.schema ? (n === 1 ? fails("busy") : Promise.resolve(answer("no json"))) : undefined);
  await step(versionId, callModel);
  assert.equal(authors(await view(versionId)), "a");
  assert.equal(requests.filter((r) => r.schema).length, 2);
});

test("two requests at once make one replica", async () => {
  const { versionId } = await start();
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  const { callModel, requests } = fakeModel((request) =>
    request.schema ? undefined : gate.then(() => answer("Slow")));
  const first = step(versionId, callModel);
  while (requests.length < 2) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(await step(versionId, callModel), "busy");
  release();
  assert.equal(await first, "done");
  assert.equal((await view(versionId)).replicas.length, 1);
  assert.equal(requests.length, 2);

  const results = await Promise.all([step(versionId, callModel), step(versionId, callModel)]);
  assert.equal((await view(versionId)).replicas.length, results.includes("busy") ? 2 : 3);
});

test("a failed replica pauses, and Continue makes it again", async () => {
  const { versionId } = await start();
  const { callModel, requests } = fakeModel((_, n) => (n === 3 ? fails("busy", "Half", null) : undefined));
  let now = await runToPause(versionId, callModel);
  assert.deepEqual([now.statusReason, now.replicas[1].status, now.replicas[1].text], ["model_busy", "failed", "Half"]);
  assert.equal(now.replicas[1].costIsEstimate, true);
  assert.ok(now.replicas[1].costUsd > 0.02, "the highest cost counts");

  await continueDebate(db, userId, versionId);
  now = await runToPause(versionId, callModel);
  assert.equal(authors(now), "baba");
  assert.ok(now.replicas.every((r) => r.status === "complete"));
  assert.ok(!JSON.stringify(requests).includes("Half"), "nobody sees the unfinished text");
});

test("a lost server: the replica is made again after the lease, the late worker is ignored", async () => {
  const { versionId } = await start();
  let finishLate = () => {};
  const late = new Promise<void>((resolve) => (finishLate = resolve));
  const lost = fakeModel((request) => (request.schema ? undefined : late.then(() => answer("Late", 0.002))));
  const lostStep = step(versionId, lost.callModel);
  while (lost.requests.length < 2) await new Promise((resolve) => setTimeout(resolve, 5));
  await db.update(schema.versions).set({ leaseUntil: sql`now() - interval '1 second'` }).where(eq(schema.versions.id, versionId));
  assert.equal((await view(versionId)).replicas[0].status, "failed");

  await step(versionId, fakeModel().callModel);
  finishLate();
  await lostStep;
  const now = await view(versionId);
  assert.deepEqual([now.replicas.length, now.replicas[0].text], [1, "Text 1"]);
  assert.equal(now.spentUsd.toFixed(6), "0.004000", "the late call still counts");
});

test("pause and stop during a replica: it is saved, and no new one starts", async () => {
  for (const [action, status] of [[pauseDebate, "paused"], [endDebate, "ended"]] as const) {
    const { versionId } = await start();
    const { callModel } = fakeModel((request) =>
      request.schema ? undefined : action(db, userId, versionId).then(() => answer("Saved")));
    const now = await runToPause(versionId, callModel);
    assert.deepEqual([now.status, now.replicas.length, now.replicas[0].text], [status, 1, "Saved"]);
  }
});

test("the cost limit stops before the call, and a higher limit continues", async () => {
  const { versionId } = await start({ costLimitUsd: 0.05 });
  const { callModel, requests } = fakeModel((request) =>
    request.schema ? undefined : Promise.resolve(answer("Text", 0.02)));
  let now = await runToPause(versionId, callModel);
  assert.equal(now.statusReason, "cost_limit");
  assert.ok(now.spentUsd <= 0.05);
  const calls = requests.length;
  const made = now.replicas.length;

  await raiseCostLimit(db, userId, versionId, 0.01);
  await raiseCostLimit(db, userId, versionId, 100);
  await raiseCostLimit(db, userId, versionId, NaN);
  assert.equal((await view(versionId)).costLimitUsd, 0.05);
  await continueDebate(db, userId, versionId);
  await runToPause(versionId, callModel);
  assert.equal(requests.length, calls, "no call without a higher limit");

  await raiseCostLimit(db, userId, versionId, 1);
  await continueDebate(db, userId, versionId);
  now = await runToPause(versionId, callModel);
  assert.deepEqual([now.statusReason, now.replicas.length], ["turn_limit", 4]);
  assert.ok(made < 4);
});

test("another user sees and changes nothing", async () => {
  const { discussionId, versionId } = await start();
  const { callModel, requests } = fakeModel();
  assert.equal(await getVersionView(db, strangerId, versionId), null);
  assert.equal(await getDiscussionView(db, strangerId, discussionId), null);
  await runStep({ db, callModel, userId: strangerId, versionId, emit: () => assert.fail("no event") });
  assert.equal(requests.length, 0);
  await endDebate(db, strangerId, versionId);
  await raiseCostLimit(db, strangerId, versionId, 3);
  await renameDiscussion(db, strangerId, discussionId, "Mine");
  await deleteDiscussion(db, strangerId, discussionId);
  const now = await view(versionId);
  assert.deepEqual([now.status, now.costLimitUsd, now.title], ["running", 1, "Coffee"]);
  assert.deepEqual(await listDiscussions(db, strangerId), []);
  assert.equal(await getVersionView(db, userId, "not-an-id"), null);
});

test("list, rename and delete", async () => {
  const { discussionId, versionId } = await start({ topic: "Newest" });
  await runToPause(versionId, fakeModel().callModel);
  await renameDiscussion(db, userId, discussionId, "  New name ");
  await renameDiscussion(db, userId, discussionId, "   ");
  const [first] = await listDiscussions(db, userId);
  assert.deepEqual([first.title, first.status, first.costUsd.toFixed(3)], ["New name", "paused", "0.005"]);
  await deleteDiscussion(db, userId, discussionId);
  assert.ok((await listDiscussions(db, userId)).every((d) => d.id !== discussionId));
});
