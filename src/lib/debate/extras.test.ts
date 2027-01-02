import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, mock, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { grantAccess } from "../../../scripts/grant-access";
import { createTranslator } from "use-intl/core";
import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import * as schema from "../../db/schema";
import { ADMIN_EMAIL } from "../access";
import { toPoints, toUsd } from "../points";
import { hasAccess, setAccess } from "../users";
import { ModelError, type CallModel, type ModelRequest } from "../openrouter/types";
import {
  addCredit, balanceStart, getBalanceUsd, getCreditUsd, getSpentUsd, hasGrants, listBalancesUsd,
} from "./balance";
import { maxClaims, readClaimAnswer, readClaims } from "./claims";
import { runClaims, runOutcome, runStep, runSuggestion } from "./engine";
import {
  deletePersona, getShare, getSharedView, hasExtras, listPersonas, savePersona, setSharing,
} from "./extras";
import { debateMarkdown } from "./markdown";
import { continueDebate, createDiscussion, editReplica, getDiscussionView, getVersionView, listDiscussions, listUsage } from "./store";
import { readSuggestion } from "./suggest";
import type { StepEvent } from "./view";

const client = new PGlite();
const db = drizzle(client, { schema });
const owner = { id: "", email: ADMIN_EMAIL };
const friend = { id: "", email: "friend@example.com" };

const persona = (name: string) => ({ name, role: "Doctor", pointOfView: "Yes", model: "openai/gpt-6.2-sol", webSearch: false });
const inputs = {
  topic: "Coffee", language: "en" as const, maxWords: 100, pauseAfter: 2, costLimitUsd: 2,
  personas: [persona("Ada"), persona("Bob")] as [schema.Persona, schema.Persona],
};
const source = { title: "A [source]", url: "https://source.test/a" };
const answer = (text: string, sources = [] as typeof source[]) =>
  ({ text, sources, inputTokens: 1, outputTokens: 1, searches: 0, costUsd: 0.001 });
const point = { text: "Point", replicas: [1] };
const answers: Record<string, object> = {
  opening: { reason: "r", firstSpeaker: "A", openingAngle: "Why?" },
  check: { reason: "r", verdict: "go_on" },
  claims: { claims: [{ text: "Coffee is a drink.", replicas: [2, 1, 1, 9] }, { text: "Tea is a rock.", replicas: [] }] },
  suggestion: { first: persona("Eva"), second: persona("Max") },
  outcome: {
    moreConvincing: { persona: "A", ...point }, agreements: [], openPoints: [point], strongestA: point, strongestB: point,
    weakClaims: [], likelyOutcome: point, confidence: "low", confidenceReason: "Few facts.",
  },
};
function fakeModel(override: (request: ModelRequest) => ReturnType<CallModel> | undefined = () => undefined) {
  const requests: ModelRequest[] = [];
  const callModel: CallModel = async (request) => {
    requests.push(request);
    const other = override(request);
    if (other) return other;
    if (request.schema) return answer(JSON.stringify(answers[request.schema.name]));
    const claim = /The claim: (.*)/.exec(request.input[0].content)?.[1];
    if (claim) return answer(`${claim.includes("rock") ? "REFUTED" : "SUPPORTED"}\nSources say so.`, [source]);
    return answer("A reply");
  };
  return { callModel, requests };
}
async function debate(user = owner, changes: Partial<typeof inputs> = {}, callModel = fakeModel().callModel, creditUsd: number | null = null) {
  const discussionId = await createDiscussion(db, user.id, { ...inputs, ...changes });
  const { versionId } = (await getDiscussionView(db, user.id, discussionId))!;
  await continueDebate(db, user.id, versionId);
  const reasons: string[] = [];
  const work = {
    db, callModel, userId: user.id, versionId, creditUsd,
    emit: (event: StepEvent) => { if (event.type === "refused") reasons.push(event.reason); },
  };
  const view = async () => (await getVersionView(db, user.id, versionId))!;
  for (let i = 0; i < 9 && (await view()).status === "running"; i++) await runStep(work);
  return { discussionId, versionId, work, reasons, view };
}

before(async () => {
  mock.method(console, "error", () => {});
  // The database as it is before migration 0002.
  const old = mkdtempSync(join(tmpdir(), "arguer-"));
  cpSync("drizzle", old, { recursive: true });
  const journal = JSON.parse(readFileSync(join(old, "meta/_journal.json"), "utf8"));
  writeFileSync(join(old, "meta/_journal.json"), JSON.stringify({ ...journal, entries: journal.entries.slice(0, 2) }));
  await migrate(db, { migrationsFolder: old });
  rmSync(old, { recursive: true });
  // Only the columns of that time.
  for (const user of [owner, friend]) {
    const { rows } = await client.query<{ id: string }>("insert into users (email) values ($1) returning id", [user.email]);
    user.id = rows[0].id;
  }
});
after(async () => {
  await client.close();
});

test("before the migration the older features work, and the new ones are off", async () => {
  assert.equal(await hasExtras(db), false);
  const { work, view, versionId } = await debate();
  await runOutcome(work);
  assert.equal((await view()).status, "paused");
  assert.equal((await view()).outcomes.length, 1);
  assert.equal((await listDiscussions(db, owner.id)).length, 1);
  assert.equal(await hasGrants(db), false);
  assert.equal(toPoints(await getBalanceUsd(db, friend.id)), 999);
  assert.equal((await listBalancesUsd(db)).size, 1);
  assert.deepEqual(await listPersonas(db, owner.id), []);
  assert.equal(await getShare(db, owner.id, versionId), null);
  assert.equal(await getSharedView(db, "x".repeat(32)), null);

  await migrate(db, { migrationsFolder: "drizzle" });
  assert.equal(await hasExtras(db), true, "no restart is needed");
  assert.equal(await hasGrants(db), true);
});

test("people from the old list get access once, everybody else waits for the admin", async () => {
  assert.equal(await hasAccess(db, friend), false);
  assert.equal(await hasAccess(db, owner), true, "the admin needs no flag");
  await grantAccess(db, " FRIEND@example.com, new@example.com ,");
  assert.equal(await hasAccess(db, friend), true);
  const people = (await listUsage(db)).filter((row) => row.hasAccess).map((row) => row.email).sort();
  assert.deepEqual(people, ["friend@example.com", "new@example.com"], "also a person who has not signed in yet");
  await setAccess(db, friend.id, false);
  assert.equal(await hasAccess(db, friend), false);
  await setAccess(db, "no id", true);
  for (const id of ["no id", "00000000-0000-4000-8000-000000000000"]) assert.equal(await hasAccess(db, { id, email: friend.email }), false);
  await setAccess(db, friend.id, true);
  assert.equal(await hasAccess(db, friend), true);
});

test("claims: read from the answer, and never a verdict without a source", () => {
  const known = [{ number: 1 }, { number: 2 }];
  assert.deepEqual(readClaims(JSON.stringify(answers.claims), known), [
    { text: "Coffee is a drink.", replicas: [1, 2] }, { text: "Tea is a rock.", replicas: [] },
  ]);
  const many = { claims: Array.from({ length: 9 }, () => ({ text: "x", replicas: [] })) };
  assert.equal(readClaims(JSON.stringify(many), known)!.length, maxClaims);
  assert.equal(readClaims("no json", known), null);
  assert.deepEqual(readClaimAnswer({ text: "**MIXED**\nPartly.", sources: [source] }), { verdict: "mixed", explanation: "Partly.", sources: [source] });
  assert.equal(readClaimAnswer({ text: "NOT_FOUND", sources: [source] }).verdict, "not_found");
  assert.equal(readClaimAnswer({ text: "SUPPORTED\nI remember it.", sources: [] }).verdict, "not_found");
  assert.equal(readClaimAnswer({ text: "Well, it is true.", sources: [source] }).verdict, "failed");
});

test("a claim check costs one call and one search for each claim", async () => {
  const { callModel, requests } = fakeModel();
  const { work, view, reasons } = await debate(owner, {}, callModel);
  const before = await view();
  const made = requests.length;
  await runClaims(work);
  const now = await view();
  assert.deepEqual(reasons, []);
  assert.deepEqual(requests.slice(made).map((r) => !!r.webSearch), [false, true, true]);
  assert.deepEqual(now.claimChecks[0].result.claims.map((c) => [c.verdict, c.replicas, c.sources.length]), [["supported", [1, 2], 1], ["refuted", [], 1]]);
  assert.deepEqual([now.busy, now.claimChecks[0].outdated, now.outcomes.length], [false, false, 0]);
  assert.equal((now.spentUsd - before.spentUsd).toFixed(6), "0.003000");
  await editReplica(db, owner.id, now.versionId, now.replicas[0].id, "Changed", "keep");
  assert.equal((await view()).claimChecks[0].outdated, true);
});

test("a claim check: one failed search is no result for that claim only", async () => {
  const { work, view } = await debate(owner, {}, fakeModel((request) =>
    /The claim: Tea/.test(request.input[0].content) ? Promise.reject(new ModelError("busy", "busy", answer(""))) : undefined).callModel);
  await runClaims(work);
  const now = await view();
  assert.deepEqual(now.claimChecks[0].result.claims.map((c) => c.verdict), ["supported", "failed"]);
  assert.equal(now.busy, false);
});

test("a claim check that does not fit into a limit makes no call", async () => {
  const { callModel, requests } = fakeModel();
  const small = await debate(owner, { costLimitUsd: 0.08 }, callModel);
  let made = requests.length;
  await runClaims(small.work);
  assert.deepEqual([requests.length - made, small.reasons], [0, ["cost_limit"]]);

  const large = await debate(owner, {}, callModel);
  made = requests.length;
  await runClaims({ ...large.work, creditUsd: await getSpentUsd(db, owner.id) + 0.05 });
  assert.deepEqual([requests.length - made, large.reasons], [0, ["user_limit"]]);
  assert.equal((await large.view()).busy, false);
});

test("the balance stops every kind of call, also for calls at the same time", async () => {
  const { callModel, requests } = fakeModel();
  const stopped = await debate(friend, {}, callModel, 0);
  assert.deepEqual([requests.length, (await stopped.view()).statusReason], [0, "user_limit"]);
  const payer = { db, callModel, userId: friend.id };
  assert.deepEqual(await runSuggestion({ ...payer, creditUsd: 0 }, "Coffee", "en"), { refused: "user_limit" });
  assert.equal(requests.length, 0);

  // There is place for the highest cost of one call, not of two.
  const costs = await Promise.all([1, 2, 3].map(async () => runSuggestion({ ...payer, creditUsd: 0.02 }, "Coffee", "en")));
  const good = costs.filter((result) => "personas" in result).length;
  assert.ok(good >= 1 && good < 3, `${good} of 3 calls were made`);
  assert.equal(requests.length, good);
});

test("everybody starts with 999 points, older costs do not count, and the admin adds or takes points", async () => {
  const { callModel } = fakeModel();
  const person = { id: "", email: "points@example.com" };
  [{ id: person.id }] = await db.insert(schema.users).values({ email: person.email }).returning();
  const points = async () => toPoints(await getBalanceUsd(db, person.id));
  const call = { userId: person.id, purpose: "suggest" as const, model: "m" };
  await db.insert(schema.llmCalls).values({ ...call, costUsd: 7, createdAt: new Date(balanceStart.getTime() - 1) });
  assert.equal(await points(), 999);
  assert.equal((await listBalancesUsd(db)).has(person.id), false);

  await runSuggestion({ db, callModel, userId: person.id, creditUsd: await getCreditUsd(db, person.id) }, "Coffee", "en");
  assert.equal(await points(), 998.9);
  await db.insert(schema.llmCalls).values({ ...call, costUsd: 9.989 });
  assert.equal(await points(), 0);
  const suggest = async () => runSuggestion({ db, callModel, userId: person.id, creditUsd: await getCreditUsd(db, person.id) }, "Coffee", "en");
  assert.deepEqual(await suggest(), { refused: "user_limit" });

  await addCredit(db, person.id, 1);
  assert.equal(await points(), 100);
  assert.ok("personas" in await suggest());
  await addCredit(db, person.id, -0.5);
  for (const wrong of [0, NaN, Infinity, 1e9]) await addCredit(db, person.id, wrong);
  await addCredit(db, "no id", 1);
  assert.equal(await points(), 49.9);
  assert.equal(toPoints((await listBalancesUsd(db)).get(person.id)!), 49.9);
  assert.equal(toPoints(await getCreditUsd(db, friend.id)), 999, "other people keep their own balance");
});

test("points: two decimals, and the way back is exact", () => {
  assert.deepEqual([0.33, 0.0071, 0.000049, 0, -0.000001].map(toPoints), [33, 0.71, 0, 0, 0]);
  for (let points = 5; points <= 500; points++) assert.equal(toPoints(toUsd(points)), points);
  const text = (locale: "en" | "ru", number: number) =>
    createTranslator({ locale, messages: locale === "en" ? en : ru })("points.amount", { number });
  assert.deepEqual([1, 0.71, 999].map((n) => text("en", n)), ["1 point", "0.71 points", "999 points"]);
  assert.deepEqual([1, 3, 999, 0.71].map((n) => text("ru", n)), ["1 балл", "3 балла", "999 баллов", "0,71 балла"]);
});

test("suggested personas: two different full people, or a reason", async () => {
  const run = (callModel: CallModel) => runSuggestion({ db, callModel, userId: owner.id, creditUsd: null }, "Coffee", "en");
  const spent = await getSpentUsd(db, owner.id);
  const result = await run(fakeModel().callModel);
  assert.deepEqual("personas" in result && result.personas.map((p) => p.name), ["Eva", "Max"]);
  assert.equal((await getSpentUsd(db, owner.id) - spent).toFixed(6), "0.001000", "it counts for the balance");
  assert.deepEqual(await run(fakeModel(() => Promise.reject(new ModelError("busy", "busy", answer("")))).callModel), { refused: "model_busy" });
  assert.equal(readSuggestion(JSON.stringify({ first: persona("Eva"), second: persona("eva") })), null);
  assert.equal(readSuggestion(JSON.stringify({ first: persona("Eva"), second: persona(" ") })), null);
});

test("saved personas belong to one user, and the same name replaces", async () => {
  await savePersona(db, owner.id, persona("Zoe"));
  await savePersona(db, owner.id, persona("Ada"));
  await savePersona(db, owner.id, { ...persona("ZOE"), role: "Pilot" });
  const saved = await listPersonas(db, owner.id);
  assert.deepEqual(saved.map((s) => `${s.persona.name} ${s.persona.role}`), ["Ada Doctor", "ZOE Pilot"]);
  assert.deepEqual(await listPersonas(db, friend.id), []);
  await deletePersona(db, friend.id, saved[0].id);
  await deletePersona(db, owner.id, "no id");
  assert.equal((await listPersonas(db, owner.id)).length, 2);
  await deletePersona(db, owner.id, saved[0].id);
  assert.equal((await listPersonas(db, owner.id)).length, 1);
});

test("a link shows one version, and stops when it is off, new, or its user is removed", async () => {
  const { versionId } = await debate(friend);
  assert.equal(await setSharing(db, owner.id, versionId, true), null, "only the user of the debate");
  const token = (await setSharing(db, friend.id, versionId, true))!;
  assert.equal(await setSharing(db, friend.id, versionId, true), token);
  assert.equal(await getShare(db, owner.id, versionId), null);
  assert.equal((await getSharedView(db, token))!.versionId, versionId);
  await setAccess(db, friend.id, false);
  assert.equal(await getSharedView(db, token), null);
  await setAccess(db, friend.id, true);
  assert.equal(await setSharing(db, friend.id, versionId, false), null);
  assert.equal(await getSharedView(db, token), null);
  assert.notEqual(await setSharing(db, friend.id, versionId, true), token);
  await db.delete(schema.discussions).where(eq(schema.discussions.ownerId, friend.id));
  assert.equal((await db.select().from(schema.shares)).length, 0);
});

test("Markdown has the debate, and no cost, title or replaced text", async () => {
  const { work, view } = await debate(owner, { topic: "Coffee\n# or tea" });
  await editReplica(db, owner.id, work.versionId, (await view()).replicas[0].id, "Better words", "keep");
  await runClaims(work);
  await runOutcome(work);
  const text = debateMarkdown({ ...(await view()), title: "Private title" }, createTranslator({ locale: "en", messages: en }));
  assert.match(text, /^# Coffee # or tea\n/);
  assert.match(text, /## 1\. Ada\n\n\*The listener changed this text\.\*\n\nBetter words/);
  assert.match(text, /\*\*Refuted\.\*\* Sources say so\.\n\n- \[A \\\[source\\\]\]\(<https:\/\/source\.test\/a>\)/);
  assert.match(text, /### Who was more convincing|### .*convincing/i);
  assert.doesNotMatch(text, /A reply\n[\s\S]*A reply|\$|Private title|@example/);
});
