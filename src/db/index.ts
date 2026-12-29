import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type Db = NodePgDatabase<typeof schema>;

// Kept on globalThis so that a reload in development does not open new connections.
const store = globalThis as unknown as { arguerDb?: Db };

/** Connects on first use, so a build needs no database. */
export function getDb(): Db {
  if (!store.arguerDb) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    const pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 10_000 });
    // Neon closes idle connections. Without a listener that would stop the process.
    pool.on("error", (error) => console.error("Idle database connection failed:", error.message));
    store.arguerDb = drizzle(pool, { schema });
  }
  return store.arguerDb;
}
