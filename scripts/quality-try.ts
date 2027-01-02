import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { defaults } from "../src/lib/debate/inputs";
import type { OutcomePoint } from "../src/lib/debate/moderator";
import { modelName } from "../src/lib/openrouter/models";
import { qualityTopics } from "./quality-topics";
import { countWords, runSamples, type SampleResult } from "./run-samples";

// Runs the 8 topics of the quality check with real models and writes a sheet for your scores.
// Each debate has a hard limit, so the whole run cannot cost more than 8 x $0.33.
// "npm run quality:try -- 1 7 8" runs only these topics.

const { maxWords } = defaults;
const chosen = [...new Set(process.argv.slice(2).map(Number))];
const topics = qualityTopics
  .map((topic, i) => ({ ...topic, number: i + 1 }))
  .filter((topic) => !chosen.length || chosen.includes(topic.number));
const reportFile = `docs/debate-quality-${[new Date().toISOString().slice(0, 10), ...chosen].join("-")}.md`;

function modelTable(views: SampleResult[]) {
  const seats = views.flatMap((view) => view.personas.map((persona, i) => ({
    model: persona.model, replicas: view.replicas.filter((r) => r.author === (i === 0 ? "persona_a" : "persona_b")),
  })));
  return [...new Set(seats.map((seat) => seat.model))].map((model) => {
    const replicas = seats.filter((seat) => seat.model === model).flatMap((seat) => seat.replicas);
    const cost = replicas.reduce((sum, r) => sum + r.costUsd, 0) / Math.max(1, replicas.length);
    const failed = replicas.filter((r) => r.status !== "complete").length;
    const long = replicas.filter((r) => countWords(r.text) > maxWords).length;
    return `| ${modelName(model)} | ${replicas.length} | ${failed} | ${long} | $${cost.toFixed(4)} |`;
  });
}

function report(views: SampleResult[]) {
  const point = (p: OutcomePoint) => `${p.text} (${p.replicas.join(", ") || "no replica"})`;
  return [
    "# Debate quality", "",
    `Made by \`npm run quality:try\`. Cost: $${views.reduce((sum, view) => sum + view.spentUsd, 0).toFixed(4)}.`, "",
    "Read each debate and write a score from 1 to 5 in the table: 5 = I learned something and trust it, 3 = fine but flat, 1 = wrong or boring. The goal is an average of 4 or more.", "",
    "| # | Topic | What to look for | End | Score | Notes |", "|---|---|---|---|---|---|",
    ...views.map((view, i) =>
      `| ${topics[i].number} | ${view.topic} | ${topics[i].expect} | ${view.statusReason}, ${view.replicas.length} replicas |  |  |`), "",
    "## Models", "",
    "| Model | Replicas | Failed | Too long | Cost of one |", "|---|---|---|---|---|", ...modelTable(views), "",
    ...views.flatMap((view, i) => {
      const result = view.outcomes[0]?.result;
      return [
        `## ${topics[i].number}. ${view.topic}`, "",
        `Look for: ${topics[i].expect} Cost: $${view.spentUsd.toFixed(4)}.`, "",
        ...view.personas.map((p) => `- **${p.name}**, ${p.role}: ${p.pointOfView} (${modelName(p.model)}${p.webSearch ? ", web search" : ""})`), "",
        `Opening question: ${view.openingAngle ?? "none"}`, "",
        ...view.replicas.flatMap((replica) => [
          `**${replica.number}. ${view.personas[replica.author === "persona_a" ? 0 : 1].name}** (${countWords(replica.text)} words, ${replica.status})`, "",
          replica.text, "",
          ...(replica.sources.length ? [...replica.sources.map((source) => `- <${source.url}>`), ""] : []),
        ]),
        ...view.proposals.flatMap((proposal) => [`*Moderator: ${proposal}*`, ""]),
        ...(result ? [
          `*More convincing: ${result.moreConvincing?.persona}. ${result.moreConvincing ? point(result.moreConvincing) : ""}*`, "",
          `*Likely outcome: ${point(result.likelyOutcome)} Confidence: ${result.confidence}.*`, "",
        ] : ["*No outcome estimate.*", ""]),
      ];
    }),
  ].join("\n");
}

async function main() {
  if (chosen.some((number) => !qualityTopics[number - 1])) {
    throw new Error(`Choose topics from 1 to ${qualityTopics.length}, for example: npm run quality:try -- 1 7 8`);
  }
  // The sheet can hold scores, so it is never overwritten.
  if (existsSync(reportFile)) throw new Error(`${reportFile} exists. Rename it first.`);
  const views = await runSamples(topics, {
    maxWords, replicas: 8, costLimitUsd: 0.33, stopAtProposal: true, retry: true, outcome: true,
  });
  mkdirSync("docs", { recursive: true });
  writeFileSync(reportFile, report(views));
  const cost = views.reduce((sum, view) => sum + view.spentUsd, 0);
  console.log(`\n${views.length} debates, $${cost.toFixed(4)}. Sheet: ${reportFile}`);
}

main().catch((error: Error) => {
  console.error(`Failed: ${error.message}`);
  process.exitCode = 1;
});
