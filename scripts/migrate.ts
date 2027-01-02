import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import * as schema from "../src/db/schema";
import { loadLocalEnv } from "./env";
import { grantAccess } from "./grant-access";

// "migrate.ts" uses .env.local or the shell. "migrate.ts production" uses only .env.production.

const name = "DATABASE_MIGRATION_URL";
const readFile = (file: string) => (existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {});

function developmentUrl() {
  loadLocalEnv();
  const url = process.env[name];
  if (!url) throw new Error(`${name} is not set. See .env.example.`);
  return { url, list: process.env.ALLOWED_EMAILS };
}

function productionUrl() {
  const { [name]: url, ALLOWED_EMAILS: list } = readFile(".env.production");
  if (!url) throw new Error(`${name} is not set in .env.production. See .env.production.example.`);
  const development = readFile(".env.local")[name];
  if (development && new URL(development).host === new URL(url).host) {
    throw new Error(".env.production and .env.local have the same database host. Check both files.");
  }
  return { url, list };
}

async function main() {
  const target = process.argv[2] ?? "development";
  if (target !== "development" && target !== "production") throw new Error(`Unknown target: ${target}`);
  const { url: connectionString, list } = target === "production" ? productionUrl() : developmentUrl();
  const { host, pathname } = new URL(connectionString);
  if (host.includes("-pooler.")) {
    throw new Error(`${name} must be the direct Neon address, without "-pooler".`);
  }
  console.log(`Migrating ${target}: ${pathname.slice(1)} on ${host}`);
  const client = new Client({ connectionString, connectionTimeoutMillis: 15_000 });
  await client.connect();
  try {
    // Migration 0004 moves the access from ALLOWED_EMAILS into the database. Only one time: later the admin decides.
    const { rows: [{ old }] } = await client.query<{ old: boolean }>(`select to_regclass('users') is not null and not exists (
      select from information_schema.columns where table_schema = 'public' and table_name = 'users' and column_name = 'has_access') as old`);
    if (old && !list?.trim()) throw new Error("ALLOWED_EMAILS is not set. This migration moves the list into the database.");
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
    if (old && list) console.log(`People with access: ${await grantAccess(drizzle(client, { schema }), list)}`);
  } finally {
    await client.end();
  }
  console.log("Done. The database is up to date.");
}

main().catch((error: Error) => {
  console.error(`Failed: ${error.message}`);
  process.exitCode = 1;
});
