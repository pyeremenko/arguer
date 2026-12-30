import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "../src/db/schema";
import { runOutcome, runStep } from "../src/lib/debate/engine";
import type { DebateInputs } from "../src/lib/debate/inputs";
import { continueDebate, createDiscussion, getDiscussionView } from "../src/lib/debate/store";
import type { DebateView } from "../src/lib/debate/view";
import { createClient } from "../src/lib/openrouter/client";
import { loadLocalEnv } from "./env";

export type Sample = Pick<DebateInputs, "topic" | "language" | "personas">;
export type SampleResult = DebateView & { proposals: string[] };

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

type Options = {
  maxWords: number;
  replicas: number;
  /** A hard limit for each debate. */
  costLimitUsd: number;
  /** Stop at the first proposal of the moderator, as most users do. */
  stopAtProposal?: boolean;
  /** Press "Try again" one time in each debate after a model failed. */
  retry?: boolean;
  /** Also estimate the outcome. */
  outcome?: boolean;
};

/** Runs debates with real models and a database in memory. All of them at the same time. */
export async function runSamples(samples: Sample[], options: Options): Promise<SampleResult[]> {
  loadLocalEnv();
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set. See .env.example.");
  const callModel = createClient(key, process.env.OPENROUTER_BASE_URL || undefined);
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  // One user can run only one debate at a time.
  const people = await db
    .insert(schema.users).values(samples.map((_, i) => ({ email: `try-${i}@example.com` }))).returning();

  const { maxWords, replicas, costLimitUsd } = options;
  const results = await Promise.all(samples.map(async (sample, i) => {
    const userId = people[i].id;
    const id = await createDiscussion(db, userId, { ...sample, maxWords, pauseAfter: replicas, costLimitUsd });
    const read = async () => (await getDiscussionView(db, userId, id))!;
    let view = await read();
    const work = { db, callModel, userId, monthlyLimitUsd: null, versionId: view.versionId, emit: () => {} };
    const proposals: string[] = [];
    let retries = options.retry ? 1 : 0;
    await continueDebate(db, userId, view.versionId);
    do {
      await runStep(work);
      view = await read();
      process.stdout.write(".");
      if (view.status === "paused" && view.proposal) {
        proposals.push(`${view.statusReason} after replica ${view.replicas.length}: ${view.proposal}`);
        if (!options.stopAtProposal && view.replicas.length < replicas) {
          await continueDebate(db, userId, view.versionId);
          view = { ...view, status: "running" };
        }
      }
      if (view.status === "paused" && view.statusReason?.startsWith("model_") && retries-- > 0) {
        await continueDebate(db, userId, view.versionId);
        view = { ...view, status: "running" };
      }
    } while (view.status === "running");
    if (options.outcome) {
      await runOutcome(work);
      view = await read();
    }
    return { ...view, proposals };
  }));
  await client.close();
  return results;
}
