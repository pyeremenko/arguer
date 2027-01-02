import { eq } from "drizzle-orm";
import { users } from "../db/schema";
import type { Db } from "../db/types";
import { isAdminEmail } from "./access";
import { isUuid } from "./debate/store";

/** Authorization: who may use the site. Read from the database on every request, so a change works at once. */
export async function hasAccess(db: Db, { id, email }: { id: string; email: string }) {
  if (isAdminEmail(email)) return true;
  if (!isUuid(id)) return false;
  const [user] = await db.select({ hasAccess: users.hasAccess }).from(users).where(eq(users.id, id));
  return user?.hasAccess ?? false;
}

/** The caller must be the admin. */
export async function setAccess(db: Db, userId: string, allowed: boolean) {
  if (isUuid(userId)) await db.update(users).set({ hasAccess: allowed }).where(eq(users.id, userId));
}
