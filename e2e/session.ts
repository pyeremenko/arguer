import { test, type BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";
import { adminEmail, baseURL, brokenEmail, strangerEmail, testEnv, testerEmails, unlistedEmail } from "./env";

/** e2e/services.ts puts the same people in the database. */
export const userIds: Record<string, string> = {
  ...Object.fromEntries([adminEmail, strangerEmail, brokenEmail, ...testerEmails, unlistedEmail].map((email, i) =>
    [email, `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`])),
};

let testers = 0;
/** A new user for each test. The tests of one worker run one after another. */
export function newTester() {
  // A worker that restarts after a failed test has a new index, so no user is used twice.
  return testerEmails[(test.info().workerIndex * 100 + testers++) % testerEmails.length];
}
export const brokenDiscussionId = "00000000-0000-4000-9000-000000000001";
const cookieName = "authjs.session-token";

/** Makes the same cookie that a Google sign-in makes. */
export async function signInAs(context: BrowserContext, email = adminEmail, secret = testEnv.AUTH_SECRET) {
  const value = await encode({
    salt: cookieName,
    secret,
    token: { email, name: "Test", userId: userIds[email] },
  });
  await context.addCookies([{ name: cookieName, value, url: baseURL, httpOnly: true, sameSite: "Lax" }]);
}
