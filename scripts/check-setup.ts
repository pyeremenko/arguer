import { Client } from "pg";
import { loadLocalEnv } from "./env";

// Tells what is missing in .env.local. It never prints a key, a password or an email.

type Check = [name: string, run: () => Promise<string> | string];

function need(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error("not set");
  return value;
}

const checks: Check[] = [
  ["ALLOWED_EMAILS", () => {
    const emails = need("ALLOWED_EMAILS").split(",").map((e) => e.trim()).filter(Boolean);
    if (emails.some((e) => !/^[^\s@]+@[^\s@]+$/.test(e))) throw new Error("one entry is not an email");
    return `${emails.length} allowed`;
  }],
  ["AUTH_SECRET", () => {
    if (need("AUTH_SECRET").length < 32) throw new Error("shorter than 32 characters");
    return "set";
  }],
  ["AUTH_GOOGLE_ID", () => {
    if (!need("AUTH_GOOGLE_ID").endsWith(".apps.googleusercontent.com")) {
      throw new Error("must end with .apps.googleusercontent.com");
    }
    return "set";
  }],
  ["AUTH_GOOGLE_SECRET", () => (need("AUTH_GOOGLE_SECRET"), "set")],
  ["DATABASE_URL", async () => {
    const client = new Client({ connectionString: need("DATABASE_URL"), connectionTimeoutMillis: 15_000 });
    await client.connect();
    try {
      const { rows } = await client.query("select to_regclass('public.llm_calls') is not null as ready");
      if (!rows[0].ready) throw new Error("connected, but the tables are missing: run npm run db:migrate");
      return "connected, tables exist";
    } finally {
      await client.end();
    }
  }],
  ["DATABASE_MIGRATION_URL", () => {
    if (need("DATABASE_MIGRATION_URL").includes("-pooler.")) throw new Error("use the direct address, without -pooler");
    return "set";
  }],
  ["OPENROUTER_API_KEY", async () => {
    const response = await fetch("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: `Bearer ${need("OPENROUTER_API_KEY")}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`OpenRouter answered ${response.status}`);
    const { data } = (await response.json()) as { data: { limit: number | null; limit_reset: string | null } };
    if (data.limit === null) throw new Error("the key works but has no spending limit");
    if (data.limit_reset !== "monthly") throw new Error(`the limit of $${data.limit} does not reset monthly`);
    return `works, limit $${data.limit} a month`;
  }],
];

async function main() {
  loadLocalEnv();
  const results = await Promise.all(
    checks.map(async ([name, run]) => {
      try {
        return { name, ok: true, text: await run() };
      } catch (error) {
        return { name, ok: false, text: (error as Error).message || "failed" };
      }
    }),
  );
  for (const { name, ok, text } of results) console.log(`${ok ? "OK     " : "MISSING"} ${name}: ${text}`);
  if (results.some((r) => !r.ok)) process.exitCode = 1;
}

main();
