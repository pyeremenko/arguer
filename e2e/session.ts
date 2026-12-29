import type { BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";
import { allowedEmail, baseURL, testEnv } from "./env";

const cookieName = "authjs.session-token";

/** Makes the same cookie that a Google sign-in makes. */
export async function signInAs(context: BrowserContext, email = allowedEmail, secret = testEnv.AUTH_SECRET) {
  const value = await encode({
    salt: cookieName,
    secret,
    token: { email, name: "Test", userId: "00000000-0000-4000-8000-000000000001" },
  });
  await context.addCookies([{ name: cookieName, value, url: baseURL, httpOnly: true, sameSite: "Lax" }]);
}
