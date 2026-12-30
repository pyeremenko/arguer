import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { log } from "@/lib/log";
import * as schema from "./schema";

type AppDb = NodePgDatabase<typeof schema>;

// Kept on globalThis so that a reload in development does not open new connections.
const store = globalThis as unknown as { arguerDb?: AppDb };

/** Connects on first use, so a build needs no database. */
export function getDb(): AppDb {
  if (!store.arguerDb) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    const pool = new Pool({ connectionString, max: Number(process.env.DATABASE_POOL_SIZE) || 5, connectionTimeoutMillis: 10_000 });
    // Neon closes idle connections. Without a listener that would stop the process.
    pool.on("error", (error) => log("WARNING", `Idle database connection failed: ${error.message}`));
    store.arguerDb = drizzle(pool, { schema });
  }
  return store.arguerDb;
}
