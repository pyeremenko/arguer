import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { loadLocalEnv } from "./env";

// "migrate.ts" uses .env.local or the shell. "migrate.ts production" uses only .env.production.

const name = "DATABASE_MIGRATION_URL";
const readFile = (file: string) => (existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {});

function developmentUrl() {
  loadLocalEnv();
  const url = process.env[name];
  if (!url) throw new Error(`${name} is not set. See .env.example.`);
  return url;
}

function productionUrl() {
  const url = readFile(".env.production")[name];
  if (!url) throw new Error(`${name} is not set in .env.production. See .env.production.example.`);
  const development = readFile(".env.local")[name];
  if (development && new URL(development).host === new URL(url).host) {
    throw new Error(".env.production and .env.local have the same database host. Check both files.");
  }
  return url;
}

async function main() {
  const target = process.argv[2] ?? "development";
  if (target !== "development" && target !== "production") throw new Error(`Unknown target: ${target}`);
  const connectionString = target === "production" ? productionUrl() : developmentUrl();
  const { host, pathname } = new URL(connectionString);
  if (host.includes("-pooler.")) {
    throw new Error(`${name} must be the direct Neon address, without "-pooler".`);
  }
  console.log(`Migrating ${target}: ${pathname.slice(1)} on ${host}`);
  const client = new Client({ connectionString, connectionTimeoutMillis: 15_000 });
  await client.connect();
  try {
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  } finally {
    await client.end();
  }
  console.log("Done. The database is up to date.");
}

main().catch((error: Error) => {
  console.error(`Failed: ${error.message}`);
  process.exitCode = 1;
});
