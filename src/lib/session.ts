import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/auth";
import { getDb } from "@/db";
import { hasAccess } from "./users";

export type CurrentUser = { id: string; email: string; name: string | null };

/** Anybody who signed in with Google, also without access. Only for the start page, the sign-in and the header. */
export const getPerson = cache(async (): Promise<CurrentUser | null> => {
  const user = (await auth())?.user;
  if (!user?.id || !user.email) return null;
  return { id: user.id, email: user.email, name: user.name ?? null };
});

/** A signed-in person who may use the site. For APIs: null means "answer 401". */
export const getUser = cache(async (): Promise<CurrentUser | null> => {
  const person = await getPerson();
  return person && (await hasAccess(getDb(), person)) ? person : null;
});

/** For pages and server actions. The start page tells a person without access what to do. */
export async function requireUser(): Promise<CurrentUser> {
  return (await getUser()) ?? redirect((await getPerson()) ? "/" : "/sign-in");
}
