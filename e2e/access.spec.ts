import { expect, test } from "@playwright/test";
import { signInAs } from "./session";

test("pages and APIs are closed without sign-in", async ({ page, request }) => {
  for (const path of ["/discussions/new", "/stream-test", "/no-such-page"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/sign-in");
  }
  const api = await request.get("/api/stream-test");
  expect(api.status()).toBe(401);
  expect(await api.json()).toEqual({ error: "unauthorized" });
});

test("an allowed user gets in and can sign out", async ({ page, context }) => {
  await signInAs(context);
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: "Your first debate in three steps" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  await page.goto("/usage");
  await expect(page).toHaveURL("/sign-in");
});

test("a removed user and a forged session are refused", async ({ page, context }) => {
  await signInAs(context, "removed@example.com");
  await page.goto("/usage");
  await expect(page).toHaveURL("/sign-in");
  await signInAs(context, undefined, "another-secret-another-secret-another-1");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("changes their mind");
  await page.goto("/usage");
  await expect(page).toHaveURL("/sign-in");
});

test("the sign-in page explains a refused account", async ({ page }) => {
  await page.goto("/sign-in?error=AccessDenied");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("has no access");
});

test("the button leads to Google with the right return address", async ({ page }) => {
  await page.route("https://accounts.google.com/**", (route) => route.fulfill({ body: "google" }));
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await page.waitForURL("https://accounts.google.com/**");
  expect(new URL(page.url()).searchParams.get("redirect_uri")).toBe(
    "http://localhost:3100/api/auth/callback/google",
  );
});

test("a late prefetch does not bring the session back after sign-out", async ({ page, context }) => {
  await signInAs(context);
  let release = () => {};
  const signedOut = new Promise<void>((resolve) => (release = resolve));
  let held = 0;
  await page.route("**/stream-test?*", async (route) => {
    // The server answers with the valid session, but the browser gets it after the sign-out.
    const response = await route.fetch();
    held++;
    await signedOut;
    await route.fulfill({ response });
  });
  await page.goto("/");
  // Next.js loads a link early only when it is on the screen, and the list can be long.
  await page.getByRole("link", { name: "Live text test" }).scrollIntoViewIfNeeded();
  await expect.poll(() => held).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  const late = page.waitForResponse("**/stream-test?*");
  release();
  await late;
  await page.goto("/usage");
  await expect(page).toHaveURL("/sign-in");
});

test("a page load renews the session", async ({ page, context }) => {
  await signInAs(context);
  const response = await page.goto("/");
  expect(await response?.headerValue("set-cookie")).toContain("authjs.session-token");
});
