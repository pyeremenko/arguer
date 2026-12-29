import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { loadLocalEnv } from "./env";

async function main() {
  loadLocalEnv();
  const connectionString = process.env.DATABASE_MIGRATION_URL;
  if (!connectionString) throw new Error("DATABASE_MIGRATION_URL is not set. See .env.example.");
  const { host, pathname } = new URL(connectionString);
  if (host.includes("-pooler.")) {
    throw new Error("DATABASE_MIGRATION_URL must be the direct Neon address, without \"-pooler\".");
  }
  console.log(`Migrating ${pathname.slice(1)} on ${host}`);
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
