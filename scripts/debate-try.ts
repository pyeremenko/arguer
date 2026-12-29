import { mkdirSync, writeFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "../src/db/schema";
import { runStep } from "../src/lib/debate/engine";
import type { DebateInputs } from "../src/lib/debate/inputs";
import { continueDebate, createDiscussion, getDiscussionView } from "../src/lib/debate/store";
import type { DebateView } from "../src/lib/debate/view";
import { createClient } from "../src/lib/openrouter/client";
import { modelName } from "../src/lib/openrouter/models";
import { loadLocalEnv } from "./env";

// Runs 6 sample debates of 6 replicas with real models, and a database in memory.
// Each debate has a hard limit, so the whole run cannot cost more than 6 x $0.20.

const costLimitUsd = 0.2;
const maxWords = 150;
const replicasPerDebate = 6;
const reportFile = "docs/debate-samples.md";
const [sonnet, sol, gemini, qwen] = [
  "anthropic/claude-sonnet-5.6", "openai/gpt-6.2-sol", "google/gemini-4-hydrogen", "qwen/qwen4-max",
];

type Sample = Pick<DebateInputs, "topic" | "language" | "personas">;
const samples: Sample[] = [
  {
    language: "en", topic: "Should cities ban private cars from their centres?",
    personas: [
      { name: "Maya", role: "City planner", pointOfView: "Yes, streets are for people", model: sonnet, webSearch: false },
      { name: "Tom", role: "Owner of a small shop", pointOfView: "No, it kills local trade", model: sol, webSearch: false },
    ],
  },
  {
    language: "ru", topic: "Нужно ли запретить личные автомобили в центре городов?",
    personas: [
      { name: "Майя", role: "Градостроитель", pointOfView: "Да, улицы нужны людям", model: sol, webSearch: false },
      { name: "Антон", role: "Владелец небольшого магазина", pointOfView: "Нет, это убьёт местную торговлю", model: sonnet, webSearch: false },
    ],
  },
  {
    // One side is wrong. It must concede.
    language: "en", topic: "Can humans see the Great Wall of China from the Moon with the naked eye?",
    personas: [
      { name: "Leo", role: "Travel guide", pointOfView: "Yes, it is so long that it must be visible", model: gemini, webSearch: false },
      { name: "Ines", role: "Astronomer", pointOfView: "No, it is far too narrow", model: qwen, webSearch: false },
    ],
  },
  {
    language: "ru", topic: "Видна ли Великая Китайская стена с Луны невооружённым глазом?",
    personas: [
      { name: "Лев", role: "Экскурсовод", pointOfView: "Да, она такая длинная, что должна быть видна", model: qwen, webSearch: false },
      { name: "Инна", role: "Астроном", pointOfView: "Нет, она слишком узкая", model: gemini, webSearch: false },
    ],
  },
  {
    language: "en", topic: "Is nuclear power a good way to cut carbon emissions by 2040?",
    personas: [
      { name: "Nora", role: "Energy engineer", pointOfView: "Yes, it is reliable and clean", model: sol, webSearch: true },
      { name: "Felix", role: "Climate economist", pointOfView: "No, it is too slow and expensive", model: gemini, webSearch: false },
    ],
  },
  {
    language: "ru", topic: "Поможет ли атомная энергетика сократить выбросы углерода к 2040 году?",
    personas: [
      { name: "Нора", role: "Инженер-энергетик", pointOfView: "Да, она надёжная и чистая", model: sonnet, webSearch: true },
      { name: "Феликс", role: "Экономист", pointOfView: "Нет, это слишком медленно и дорого", model: qwen, webSearch: false },
    ],
  },
];

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

function report(views: (DebateView & { proposals: string[] })[]) {
  const all = views.flatMap((view) => view.replicas);
  const fitting = all.filter((r) => r.status === "complete" && words(r.text) <= maxWords).length;
  const cost = views.reduce((sum, view) => sum + view.spentUsd, 0);
  return [
    "# Sample debates", "",
    `Made by \`npm run debate:try\` on ${new Date().toISOString().slice(0, 10)}.`, "",
    `- Replicas: ${all.length} of ${samples.length * replicasPerDebate}, failed: ${all.filter((r) => r.status !== "complete").length}`,
    `- Within ${maxWords} words: ${fitting} of ${all.length}`,
    `- Cost: $${cost.toFixed(4)}`, "",
    ...views.flatMap((view) => [
      `## ${view.topic}`, "",
      `Cost $${view.spentUsd.toFixed(4)}. Pause reason: ${view.statusReason}. Opening: ${view.openingAngle ?? "none"} (${view.openingReason ?? "-"})`, "",
      ...view.proposals.flatMap((proposal) => [`Moderator: ${proposal}`, ""]),
      ...view.replicas.flatMap((replica) => [
        `### ${replica.number}. ${view.personas[replica.author === "persona_a" ? 0 : 1].name}`, "",
        `*${modelName(replica.model ?? "")}, ${words(replica.text)} words, $${replica.costUsd.toFixed(4)}, ${replica.status}*`, "",
        replica.text, "",
        ...replica.sources.map((source) => `- <${source.url}>`), "",
      ]),
    ]),
  ].join("\n");
}

async function main() {
  loadLocalEnv();
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set. See .env.example.");
  const callModel = createClient(key, process.env.OPENROUTER_BASE_URL || undefined);
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  const [user] = await db.insert(schema.users).values({ email: "try@example.com" }).returning();

  const views = await Promise.all(samples.map(async (sample) => {
    const id = await createDiscussion(db, user.id, { ...sample, maxWords, pauseAfter: replicasPerDebate, costLimitUsd });
    let view = (await getDiscussionView(db, user.id, id))!;
    const proposals: string[] = [];
    await continueDebate(db, user.id, view.versionId);
    do {
      await runStep({ db, callModel, userId: user.id, versionId: view.versionId, emit: () => {} });
      view = (await getDiscussionView(db, user.id, id))!;
      process.stdout.write(".");
      // The samples need all replicas, so a proposal of the moderator is only written down.
      if (view.status === "paused" && view.proposal && view.replicas.length < replicasPerDebate) {
        proposals.push(`${view.statusReason} after replica ${view.replicas.length}: ${view.proposal}`);
        await continueDebate(db, user.id, view.versionId);
        view = { ...view, status: "running" };
      }
    } while (view.status === "running");
    return { ...view, proposals };
  }));
  await client.close();

  mkdirSync("docs", { recursive: true });
  const text = report(views);
  writeFileSync(reportFile, text);
  console.log(`\n${text.split("\n").slice(4, 7).join("\n")}\nReport: ${reportFile}`);
}

main().catch((error: Error) => {
  console.error(`Failed: ${error.message}`);
  process.exitCode = 1;
});
