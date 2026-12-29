import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/** The app uses Neon, the tests use PGlite. Both fit here. A transaction fits too. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
