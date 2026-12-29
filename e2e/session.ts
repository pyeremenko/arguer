import type { BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";
import { allowedEmail, baseURL, strangerEmail, testEnv } from "./env";

/** e2e/services.ts puts the same people in the database. */
export const userIds: Record<string, string> = {
  [allowedEmail]: "00000000-0000-4000-8000-000000000001",
  [strangerEmail]: "00000000-0000-4000-8000-000000000002",
};
const cookieName = "authjs.session-token";

/** Makes the same cookie that a Google sign-in makes. */
export async function signInAs(context: BrowserContext, email = allowedEmail, secret = testEnv.AUTH_SECRET) {
  const value = await encode({
    salt: cookieName,
    secret,
    token: { email, name: "Test", userId: userIds[email] },
  });
  await context.addCookies([{ name: cookieName, value, url: baseURL, httpOnly: true, sameSite: "Lax" }]);
}
