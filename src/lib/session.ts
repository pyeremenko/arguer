import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/auth";

export type CurrentUser = { id: string; email: string; name: string | null };

/** For APIs: null means "answer 401". */
export const getUser = cache(async (): Promise<CurrentUser | null> => {
  const user = (await auth())?.user;
  if (!user?.id || !user.email) return null;
  return { id: user.id, email: user.email, name: user.name ?? null };
});

/** For pages and server actions. */
export async function requireUser(): Promise<CurrentUser> {
  return (await getUser()) ?? redirect("/sign-in");
}
