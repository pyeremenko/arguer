import { mkdirSync, writeFileSync } from "node:fs";
import {
  checkRequest, outcomeRequest, readCheck, readOutcome, type OutcomePoint, type TranscriptReplica,
} from "../src/lib/debate/moderator";
import type { DebateContext } from "../src/lib/debate/prompts";
import { createClient } from "../src/lib/openrouter/client";
import { highestCostUsd } from "../src/lib/openrouter/cost";
import { loadLocalEnv } from "./env";
import { transcripts, type Transcript } from "./moderator-transcripts";

// Tests the moderator on 6 written debates and makes 2 outcome estimates, with real models.
// It adds up the highest possible cost first and does not start above the limit.

const costLimitUsd = 0.5;
const outcomesFor = ["healthy-en", "agreement-ru"];
const reportFile = "docs/moderator-samples.md";

function read(transcript: Transcript) {
  const context: DebateContext = {
    ...transcript, maxWords: 150, openingAngle: null,
    personas: transcript.personas.map(([name, role, pointOfView]) =>
      ({ name, role, pointOfView, model: "", webSearch: false })) as DebateContext["personas"],
  };
  const replicas: TranscriptReplica[] = transcript.replicas.map((text, i) =>
    ({ number: i + 1, author: i % 2 === 0 ? "persona_a" : "persona_b", text, edited: false }));
  return { transcript, context, replicas };
}

async function main() {
  loadLocalEnv();
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set. See .env.example.");
  const callModel = createClient(key, process.env.OPENROUTER_BASE_URL || undefined);

  const checks = transcripts.map(read).map((debate) => ({ ...debate, request: checkRequest(debate.context, debate.replicas) }));
  const outcomes = transcripts.filter(({ id }) => outcomesFor.includes(id)).map(read)
    .map((debate) => ({ ...debate, request: outcomeRequest(debate.context, debate.replicas) }));
  const highest = [...checks, ...outcomes].reduce((sum, { request }) => sum + highestCostUsd(request), 0);
  if (highest > costLimitUsd) throw new Error(`This could cost $${highest.toFixed(2)}, more than $${costLimitUsd}`);
  console.log(`${checks.length} checks and ${outcomes.length} estimates, at most $${highest.toFixed(2)}`);

  let cost = 0;
  let unknownCosts = 0;
  const ask = async (request: Parameters<typeof callModel>[0]) => {
    const result = await callModel(request, { timeoutMs: 170_000 }).catch((error) => {
      console.error(error.message);
      return { text: "", costUsd: error.partial?.costUsd ?? null };
    });
    if (result.costUsd === null) unknownCosts++;
    cost += result.costUsd ?? 0;
    return result.text;
  };
  const [checked, estimated] = await Promise.all([
    Promise.all(checks.map(async ({ transcript, request }) => ({ transcript, result: readCheck(await ask(request)) }))),
    Promise.all(outcomes.map(async ({ transcript, replicas, request }) =>
      ({ transcript, result: readOutcome(await ask(request), replicas) }))),
  ]);

  const right = checked.filter(({ transcript, result }) =>
    result && result.verdict !== "failed" && transcript.accept.includes(result.verdict)).length;
  const point = (p: OutcomePoint) => `${p.text} (${p.replicas.join(", ") || "no replica"})`;
  const list = (title: string, points: OutcomePoint[]) => [`**${title}**`, "", ...points.map((p) => `- ${point(p)}`), ""];
  const report = [
    "# Moderator samples", "",
    `Made by \`npm run moderator:try\` on ${new Date().toISOString().slice(0, 10)}. The debates are in \`scripts/moderator-transcripts.ts\`.`, "",
    `- Right verdicts: ${right} of ${checked.length} (the goal is 5)`,
    `- Cost: $${cost.toFixed(4)}${unknownCosts ? `, and ${unknownCosts} calls with an unknown cost` : ""}`, "",
    "| Debate | Accepted | Verdict | Reason |", "|---|---|---|---|",
    ...checked.map(({ transcript, result }) =>
      `| ${transcript.id} | ${transcript.accept.join(", ")} | ${result?.verdict ?? "no answer"} | ${(result?.reason ?? "").replace(/[|\n]/g, " ")} |`), "",
    ...estimated.flatMap(({ transcript, result }) => [
      `## Outcome: ${transcript.topic}`, "",
      ...(result ? [
        `**More convincing:** ${result.moreConvincing?.persona}. ${result.moreConvincing ? point(result.moreConvincing) : ""}`, "",
        `**Likely:** ${point(result.likelyOutcome)}`, "",
        `**Confidence:** ${result.confidence}. ${result.confidenceReason}`, "",
        ...list("Agreements", result.agreements), ...list("Open points", result.openPoints),
        ...list("Strongest arguments", [result.strongestA, result.strongestB]), ...list("Weak claims", result.weakClaims),
      ] : ["No answer.", ""]),
    ]),
  ].join("\n");
  mkdirSync("docs", { recursive: true });
  writeFileSync(reportFile, report);
  console.log(`Right verdicts: ${right} of ${checked.length}. Cost: $${cost.toFixed(4)}. Report: ${reportFile}`);
}

main().catch((error: Error) => {
  console.error(`Failed: ${error.message}`);
  process.exitCode = 1;
});
