import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "../../db/schema";
import { ModelError, type CallModel, type ModelRequest } from "../openrouter/types";
import { runOutcome, runStep } from "./engine";
import {
  addComment, continueDebate, createDiscussion, createVersion, deleteDiscussion, editReplica, endDebate, getDiscussionView, getVersionView,
  listDiscussions, listUsage, pauseDebate, raiseCostLimit, renameDiscussion,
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
const check = (verdict: string) => answer(JSON.stringify({ reason: "Reason.", verdict }));
const point = { text: "Point", replicas: [2, 1, 99] };
const outcome = answer(JSON.stringify({
  moreConvincing: { persona: "B", ...point },
  agreements: [point], openPoints: [], strongestA: point, strongestB: point, weakClaims: [],
  likelyOutcome: point, confidence: "low", confidenceReason: "Few facts.",
}));
const opening = answer('{"reason":"r","firstSpeaker":"B","openingAngle":"Why?"}');

/** Good answers, except where a test says something else. */
function fakeModel(override: (request: ModelRequest, n: number) => ReturnType<CallModel> | undefined = () => undefined) {
  const requests: ModelRequest[] = [];
  const callModel: CallModel = async (request, { onText }) => {
    const n = requests.push(request);
    const other = override(request, n);
    if (other) return other;
    if (request.schema?.name === "check") return check("go_on");
    if (request.schema?.name === "outcome") return outcome;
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
  runStep({ db, monthlyLimitUsd: null, callModel, userId, versionId, emit });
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
  assert.equal(now.spentUsd.toFixed(6), "0.007000", "opening, 4 replicas and 2 checks");

  await step(versionId, callModel);
  assert.equal(requests.length, 7, "a paused debate makes no call");

  await continueDebate(db, userId, versionId);
  now = await runToPause(versionId, callModel);
  assert.equal(authors(now), "babababa");
});

test("the events show the opening, the text and the result", async () => {
  const { versionId } = await start();
  const events: StepEvent[] = [];
  await step(versionId, fakeModel().callModel, (event) => events.push(event));
  assert.deepEqual(events.map((e) =>
    e.type === "view" ? `${e.view.working}:${e.view.replicas[0]?.status}` : e.type), [
    "opening:undefined", "replica:streaming", "text", "null:complete",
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

  await Promise.all([step(versionId, callModel), step(versionId, callModel)]);
  // The second request is refused, or it comes later and makes the check.
  assert.equal((await view(versionId)).replicas.length, 2);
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
  await runStep({ db, monthlyLimitUsd: null, callModel, userId: strangerId, versionId, emit: () => assert.fail("no event") });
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
  assert.deepEqual([first.title, first.status, first.costUsd.toFixed(3)], ["New name", "paused", "0.007"]);
  await deleteDiscussion(db, userId, discussionId);
  assert.ok((await listDiscussions(db, userId)).every((d) => d.id !== discussionId));
});

const isCheck = (request: ModelRequest) => request.schema?.name === "check";
const replicaCalls = (requests: ModelRequest[]) => requests.filter((request) => !request.schema);

test("a proposal pauses early, and the next one waits for 4 replicas", async () => {
  const { versionId } = await start({ pauseAfter: 20 });
  const { callModel, requests } = fakeModel((request) =>
    isCheck(request) ? Promise.resolve(check("repetition")) : undefined);
  let now = await runToPause(versionId, callModel);
  assert.deepEqual([now.replicas.length, now.statusReason, now.proposal], [2, "moderator_repetition", "Reason."]);
  await continueDebate(db, userId, versionId);
  now = await runToPause(versionId, callModel);
  assert.equal(now.replicas.length, 6);
  assert.equal(requests.filter(isCheck).length, 2);
});

test("a check that fails does not stop the debate and is not repeated at once", async () => {
  const { versionId } = await start();
  const { callModel, requests } = fakeModel((request) => (isCheck(request) ? fails("busy") : undefined));
  const now = await runToPause(versionId, callModel);
  assert.deepEqual([now.statusReason, now.replicas.length], ["turn_limit", 4]);
  assert.equal(requests.filter(isCheck).length, 2);
});

test("a comment: both answer it, the turn and the pause stay", async () => {
  const { versionId } = await start({ pauseAfter: 1 });
  const { callModel, requests } = fakeModel();
  await runToPause(versionId, callModel);
  assert.equal(await addComment(db, userId, versionId, "  What about tea? "), true);
  assert.equal(await addComment(db, userId, versionId, "  "), false);
  assert.equal(await addComment(db, strangerId, versionId, "Hi"), false);
  for (let i = 0; i < 3; i++) {
    await continueDebate(db, userId, versionId);
    await runToPause(versionId, callModel);
  }
  assert.equal(authors(await view(versionId)), "braba", "r is the user");
  const told = replicaCalls(requests).map((r) => r.instructions.includes("The listener, for whom"));
  assert.deepEqual(told, [false, true, true, false]);
  for (const request of replicaCalls(requests).slice(1)) assert.match(JSON.stringify(request.input), /What about tea\?/);
  assert.equal(requests.filter(isCheck).length, 1, "the check waits for both answers");
});

test("a comment replaces an unfinished replica, and its cost stays", async () => {
  const { versionId } = await start();
  const { callModel } = fakeModel((_, n) => (n === 3 ? fails("busy", "Half", 0.003) : undefined));
  const before = await runToPause(versionId, callModel);
  await addComment(db, userId, versionId, "Question");
  let now = await view(versionId);
  assert.deepEqual([authors(now), now.spentUsd], ["br", before.spentUsd]);
  await continueDebate(db, userId, versionId);
  now = await runToPause(versionId, callModel);
  assert.equal(authors(now).slice(0, 3), "bra");
});

test("edit: the personas see only the new text, and later replicas stay or go", async () => {
  const { versionId } = await start();
  const { callModel, requests } = fakeModel();
  let now = await runToPause(versionId, callModel);
  const [first, second] = now.replicas;
  const { spentUsd } = now;

  assert.equal(await editReplica(db, userId, versionId, second.id, "New words", "keep"), true);
  now = await view(versionId);
  assert.equal(now.replicas.length, 4);
  assert.deepEqual([now.replicas[1].text, now.replicas[1].originalText, now.statusReason], ["New words", second.text, "edited"]);

  assert.equal(await editReplica(db, userId, versionId, second.id, "Newer words", "remove"), true);
  now = await view(versionId);
  assert.deepEqual([now.replicas.length, now.replicas[1].originalText, now.spentUsd], [2, second.text, spentUsd]);

  const made = requests.length;
  await continueDebate(db, userId, versionId);
  await step(versionId, callModel);
  const next = requests[made];
  assert.equal(next.schema, undefined, "no check of a text that the user just wrote");
  assert.match(JSON.stringify(next.input), /Newer words/);
  assert.ok(!JSON.stringify(next.input).includes(second.text));
  assert.equal(authors(await view(versionId)), "bab");

  await editReplica(db, userId, versionId, second.id, second.text, "keep");
  assert.equal((await view(versionId)).replicas[1].originalText, null, "the old text is not an edit");

  assert.equal(await editReplica(db, strangerId, versionId, first.id, "Mine", "remove"), false);
  assert.equal(await editReplica(db, userId, versionId, first.id, "", "keep"), false);
  const other = await start();
  await runToPause(other.versionId, callModel);
  assert.equal(await editReplica(db, userId, other.versionId, first.id, "Wrong debate", "keep"), false);
});

test("nothing changes while a model works", async () => {
  const { versionId } = await start();
  const { callModel } = fakeModel((request) => (request.schema ? undefined : (async () => {
    assert.equal(await addComment(db, userId, versionId, "Now"), false);
    const { replicas: [replica] } = await view(versionId);
    assert.equal(await editReplica(db, userId, versionId, replica.id, "Now", "keep"), false);
    assert.equal(await runOutcome({ db, monthlyLimitUsd: null, callModel, userId, versionId, emit: () => {} }), "busy");
    return answer("Done");
  })()));
  await step(versionId, callModel);
  assert.deepEqual((await view(versionId)).replicas.map((r) => r.text), ["Done"]);
});

test("outcome: cost, replica numbers, edits, out of date", async () => {
  const { versionId } = await start();
  const { callModel, requests } = fakeModel();
  let now = await runToPause(versionId, callModel);
  await editReplica(db, userId, versionId, now.replicas[0].id, "Changed", "keep");
  const events: StepEvent[] = [];
  const estimate = () => runOutcome({ db, monthlyLimitUsd: null, callModel, userId, versionId, emit: (event) => events.push(event) });
  await estimate();
  now = await view(versionId);
  assert.deepEqual(events.map((e) => (e.type === "view" ? e.view.working : e.type)), ["outcome", null]);
  assert.equal(now.outcomes[0].lastReplicaNumber, 4);
  assert.equal(now.outcomes[0].outdated, false, "it read the edited text");
  assert.deepEqual(now.outcomes[0].result.likelyOutcome.replicas, [1, 2], "only real replicas");
  assert.deepEqual(now.outcomes[0].result.moreConvincing, { persona: "B", text: "Point", replicas: [1, 2] });
  assert.equal(now.spentUsd.toFixed(6), "0.008000");
  const sent = requests.at(-1)!;
  assert.match(sent.input[0].content, /\[1\] Bob \(the listener changed this text\):\nChanged/);
  assert.ok(!/gpt|claude/i.test(sent.instructions + sent.input[0].content), "no names of AI models");

  await editReplica(db, userId, versionId, now.replicas[2].id, "Changed too", "remove");
  await estimate();
  now = await view(versionId);
  assert.deepEqual(now.outcomes.map((o) => [o.lastReplicaNumber, o.outdated]), [[3, false], [4, true]]);
});

test("outcome: refused over the limit, after a failure, and with one side only", async () => {
  const { versionId } = await start({ costLimitUsd: 0.05, pauseAfter: 1 });
  const events: string[] = [];
  const estimate = (callModel: CallModel) => runOutcome({
    db, monthlyLimitUsd: null, callModel, userId, versionId, emit: (e) => { if (e.type === "refused") events.push(e.reason); },
  });
  const { callModel, requests } = fakeModel((request) => (request.schema?.name === "outcome" ? fails("busy") : undefined));
  await runToPause(versionId, callModel);
  await estimate(callModel);
  assert.equal(requests.length, 2, "one side has not spoken");
  await continueDebate(db, userId, versionId);
  await runToPause(versionId, callModel);
  const made = requests.length;
  await estimate(callModel);
  assert.deepEqual([requests.length, events], [made, ["cost_limit"]]);
  await raiseCostLimit(db, userId, versionId, 1);
  await estimate(callModel);
  assert.deepEqual(events, ["cost_limit", "model_busy"]);
  assert.equal((await view(versionId)).busy, false);
});

test("version 2 starts clean, and no model sees version 1", async () => {
  const { discussionId, versionId } = await start({ topic: "Old secret topic" });
  const first = fakeModel((request) => (request.schema ? undefined : Promise.resolve(answer("Old secret text"))));
  await runToPause(versionId, first.callModel);
  await addComment(db, userId, versionId, "Old secret comment");

  const next = { ...inputs, topic: "Tea", maxWords: 80, personas: [inputs.personas[0], { ...inputs.personas[1], webSearch: true }] as typeof inputs.personas };
  assert.equal(await createVersion(db, strangerId, discussionId, next), null);
  assert.equal(await createVersion(db, userId, discussionId, next), 2);
  let now = (await getDiscussionView(db, userId, discussionId))!;
  assert.deepEqual([now.versionNumber, now.replicas.length, now.spentUsd, now.versionNumbers], [2, 0, 0, [1, 2]]);
  assert.deepEqual(now.changes, [
    { field: "topic", persona: null, before: "Old secret topic", after: "Tea" },
    { field: "webSearch", persona: 1, before: false, after: true },
    { field: "maxWords", persona: null, before: 100, after: 80 },
  ]);
  assert.ok(now.discussionSpentUsd > 0);

  const second = fakeModel();
  await continueDebate(db, userId, now.versionId);
  now = await runToPause(now.versionId, second.callModel);
  await runOutcome({ db, monthlyLimitUsd: null, callModel: second.callModel, userId, versionId: now.versionId, emit: () => {} });
  assert.ok(second.requests.length > 6);
  assert.ok(!JSON.stringify(second.requests).includes("Old secret"));

  const old = (await getDiscussionView(db, userId, discussionId, 1))!;
  assert.equal(old.replicas[0].text, "Old secret text");
  assert.equal(await getDiscussionView(db, userId, discussionId, 3), null);
  assert.equal((await listDiscussions(db, userId)).filter((d) => d.id === discussionId).length, 1);
  assert.deepEqual(
    (await Promise.all([createVersion(db, userId, discussionId, next), createVersion(db, userId, discussionId, next)])).sort(),
    [3, 4],
  );
});

test("one user runs one debate at a time", async () => {
  const [one, two] = [await start(), await start()];
  const { callModel, requests } = fakeModel((request) => (request.schema ? undefined : (async () => {
    const made = requests.length;
    await step(two.versionId, callModel);
    const events: StepEvent[] = [];
    await runOutcome({ db, monthlyLimitUsd: null, callModel, userId, versionId: two.versionId, emit: (e) => events.push(e) });
    assert.equal(requests.length, made, "no call for the second debate");
    return answer("Done");
  })()));
  await step(one.versionId, callModel);
  let other = await view(two.versionId);
  assert.deepEqual([other.status, other.statusReason], ["paused", "other_running"]);

  // Another user is not blocked.
  const theirs = await createDiscussion(db, strangerId, inputs);
  const { versionId } = (await getDiscussionView(db, strangerId, theirs))!;
  await continueDebate(db, strangerId, versionId);
  await runStep({ db, monthlyLimitUsd: null, callModel: fakeModel().callModel, userId: strangerId, versionId, emit: () => {} });
  assert.equal((await getVersionView(db, strangerId, versionId))!.replicas.length, 1);

  await continueDebate(db, userId, two.versionId);
  other = await runToPause(two.versionId, fakeModel().callModel);
  assert.deepEqual([other.statusReason, other.replicas.length], ["turn_limit", 4]);
});

test("two debates that start together: only one gets a model", async () => {
  const [one, two] = [await start(), await start()];
  const { callModel } = fakeModel();
  await Promise.all([step(one.versionId, callModel), step(two.versionId, callModel)]);
  const states = [await view(one.versionId), await view(two.versionId)];
  assert.equal(states.filter((v) => v.statusReason === "other_running").length, 1);
});

test("the list says when a debate was interrupted, and the costs outlive a discussion", async () => {
  const { discussionId, versionId } = await start();
  await step(versionId, fakeModel().callModel);
  assert.equal((await listDiscussions(db, userId)).find((d) => d.id === discussionId)!.status, "interrupted");
  const mine = async () => (await listUsage(db)).find((row) => row.id === userId)!;
  const before = await mine();
  assert.ok(before.totalUsd > 0 && before.monthUsd === before.totalUsd);
  await deleteDiscussion(db, userId, discussionId);
  const after = await mine();
  assert.deepEqual([after.totalUsd, after.discussions], [before.totalUsd, before.discussions - 1]);
  await db.update(schema.llmCalls).set({ createdAt: sql`now() - interval '40 days'` }).where(eq(schema.llmCalls.userId, userId));
  assert.equal((await mine()).monthUsd, 0);
});
