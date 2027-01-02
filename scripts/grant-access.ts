import { users } from "../src/db/schema";
import type { Db } from "../src/db/types";
import { normalizeEmail } from "../src/lib/access";

/** Moves the old list ALLOWED_EMAILS into the database. Also adds people who have not signed in yet. */
export async function grantAccess(db: Db, list: string) {
  const emails = [...new Set(list.split(",").map(normalizeEmail).filter(Boolean))];
  for (const email of emails) {
    await db.insert(users).values({ email, hasAccess: true })
      .onConflictDoUpdate({ target: users.email, set: { hasAccess: true } });
  }
  return emails.length;
}
