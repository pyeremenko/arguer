import "server-only";
import { getUser, type CurrentUser } from "./session";

const refuse = (error: string, status: number) => Response.json({ error }, { status });

/** The user of an API request that can cost money, or the answer that refuses it. */
export async function paidUser(request: Request): Promise<CurrentUser | Response> {
  // Another website must not send such a request with the cookie of the user.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return refuse("forbidden", 403);
  return (await getUser()) ?? refuse("unauthorized", 401);
}
