import { mkdirSync, writeFileSync } from "node:fs";
import { readEvents } from "../src/lib/sse";
import { loadLocalEnv } from "./env";
import { addEvent, emptyAnswer, type Answer } from "./openrouter-events";

// Calls 3 models through both OpenRouter APIs, with and without web search.
// Writes the facts to docs/openrouter-findings.md. Costs a few cents.

const models = ["anthropic/claude-sonnet-5.6", "openai/gpt-6.2-sol", "google/gemini-4-hydrogen"];
const spendingLimitUsd = 0.5;
/** Counted for a call whose real cost is unknown. Higher than any normal call here. */
const unknownCostUsd = 0.05;
const reportFile = "docs/openrouter-findings.md";
const prompt =
  "You are a careful debater. In at most 150 words, argue for or against: remote work is better than " +
  "office work. Use one fact that was published this month, if you can search the web. " +
  "If you cannot search, say so. Do not invent sources.";

type Api = "responses" | "chat";
type Run = { model: string; api: Api; search: boolean; firstTextMs: number | null; totalMs: number; answer: Answer };

function request(api: Api, model: string, search: boolean) {
  const tools = search ? { tools: [{ type: "openrouter:web_search", parameters: { max_results: 3 } }] } : {};
  return api === "responses"
    ? { path: "responses", body: { model, input: prompt, stream: true, max_output_tokens: 2000, ...tools } }
    : {
        path: "chat/completions",
        body: { model, messages: [{ role: "user", content: prompt }], stream: true, max_tokens: 2000, ...tools },
      };
}

async function probe(key: string, api: Api, model: string, search: boolean): Promise<Run> {
  const answer = emptyAnswer();
  const begin = performance.now();
  let firstTextMs: number | null = null;
  try {
    const { path, body } = request(api, model, search);
    const response = await fetch(`https://openrouter.ai/api/v1/${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000),
    });
    if (!response.ok || !response.body) {
      answer.error = `HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`;
      // A refused request is free.
      answer.cost = 0;
    } else {
      for await (const data of readEvents(response.body)) {
        addEvent(answer, data);
        if (answer.text) firstTextMs ??= Math.round(performance.now() - begin);
      }
    }
  } catch (error) {
    answer.error = (error as Error).message;
  }
  return { model, api, search, firstTextMs, totalMs: Math.round(performance.now() - begin), answer };
}

const cell = (value: unknown) => String(value).replace(/\s+/g, " ").replaceAll("|", "\\|");

function report(runs: Run[]) {
  const rows = runs.map(({ model, api, search, firstTextMs, totalMs, answer }) =>
    [
      model, api, search ? "yes" : "no", answer.sources.length,
      answer.text.split(/\s+/).filter(Boolean).length,
      `${answer.inputTokens ?? "?"} / ${answer.outputTokens ?? "?"}`,
      answer.cost === null ? "UNKNOWN" : `$${answer.cost.toFixed(5)}`,
      firstTextMs ?? "-", totalMs, answer.error ?? "",
    ].map(cell).join(" | "),
  );
  const details = runs
    .filter((run) => run.search)
    .map(({ model, api, answer }) => [
      `### ${model}, ${api}`, "",
      ...Object.entries(answer.events).map(([type, count]) => `- \`${type}\`: ${count}`), "",
      "First event with a source:", "", "```json",
      answer.sourceExample ? JSON.stringify(answer.sourceExample, null, 2).slice(0, 2500) : "none",
      "```", "",
    ].join("\n"));
  return [
    "# OpenRouter findings", "",
    `Made by \`npm run openrouter:probe\` on ${new Date().toISOString().slice(0, 10)}.`, "",
    "## Decision for P1.1", "",
    "Not decided yet. Write here which API we use and why.", "",
    "## Results", "",
    "| Model | API | Search | Sources | Words | Tokens in / out | Cost | First text, ms | Total, ms | Error |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...rows.map((row) => `| ${row} |`), "",
    "## Events of the calls with web search", "",
    ...details,
  ].join("\n");
}

async function main() {
  loadLocalEnv();
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set. See .env.example.");
  const runs: Run[] = [];
  let spent = 0;
  for (const model of models) {
    for (const search of [false, true]) {
      for (const api of ["responses", "chat"] as const) {
        if (spent + unknownCostUsd > spendingLimitUsd) {
          console.log(`Stopped: $${spent.toFixed(3)} spent, the limit is $${spendingLimitUsd}.`);
          continue;
        }
        const run = await probe(key, api, model, search);
        spent += run.answer.cost ?? unknownCostUsd;
        runs.push(run);
        console.log(
          `${model} ${api} search=${search}: ${run.answer.error ?? "ok"}, ` +
            `${run.answer.sources.length} sources, cost ${run.answer.cost ?? "unknown"}`,
        );
      }
    }
  }
  mkdirSync("docs", { recursive: true });
  writeFileSync(reportFile, report(runs));
  console.log(`\nSpent about $${spent.toFixed(3)}. Report: ${reportFile}`);
}

main().catch((error: Error) => {
  console.error(`Failed: ${error.message}`);
  process.exitCode = 1;
});
