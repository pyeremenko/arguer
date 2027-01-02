import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { isAdminEmail } from "@/lib/access";
import { isUuid } from "@/lib/debate/store";
import { isReadableEmail } from "@/lib/readable";
import { requireUser } from "@/lib/session";

/** A person whose debates the admin may read. For everybody else, and about everybody else: not found. */
export const requireReadablePerson = cache(async (userId: string) => {
  if (!isAdminEmail((await requireUser()).email) || !isUuid(userId)) notFound();
  const [person] = await getDb().select({ id: users.id, email: users.email }).from(users).where(eq(users.id, userId));
  if (!person || !isReadableEmail(person.email)) notFound();
  return person;
});
