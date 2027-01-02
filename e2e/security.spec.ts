import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { create, names, unique } from "./debate";
import { adminEmail, testEnv, unlistedEmail } from "./env";
import { newTester, signInAs, userIds } from "./session";

test("the whole journey, and no key ever reaches the browser", async ({ page, context }) => {
  test.slow();
  const secrets = [testEnv.OPENROUTER_API_KEY, testEnv.AUTH_SECRET, testEnv.DATABASE_URL, testEnv.OPENROUTER_BASE_URL];
  const bodies: Promise<string>[] = [];
  const cspErrors: string[] = [];
  page.on("response", (response) => bodies.push(response.text().catch(() => "")));
  page.on("console", (message) => { if (/Content Security Policy/i.test(message.text())) cspErrors.push(message.text()); });

  await signInAs(context, newTester());
  await create(page, unique("Journey"));
  const status = page.getByRole("status");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(status).toHaveText("Pause. Do you want to continue?");
  await page.getByLabel("Your comment or question").fill("tea");
  await page.getByRole("button", { name: "Add comment" }).click();
  await expect(names(page)).toHaveCount(3);
  await page.getByRole("button", { name: "Edit replica 2" }).click();
  await page.getByLabel("New text").fill("Edited words");
  await page.getByRole("radio", { name: "Keep" }).check();
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(names(page)).toHaveText(["1Bob", "2Ada", "3You", "4Bob", "5Ada"]);
  await page.getByRole("button", { name: "Estimate outcome" }).click();
  await expect(page.getByRole("region", { name: "Outcome estimates" })).toContainText("after replica 5");
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(status).toHaveText("You stopped this debate.");
  await page.getByRole("link", { name: "New version" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await expect(status).toHaveText("Ready to start.");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(status).toHaveText("Pause. Do you want to continue?");

  const text = (await Promise.all(bodies)).join("\n");
  expect(text.length).toBeGreaterThan(10_000);
  for (const secret of secrets) expect(text.includes(secret)).toBe(false);
  expect(cspErrors).toEqual([]);
});

test("the browser files name no server setting", () => {
  const files = readdirSync(".next/static", { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".js"));
  expect(files.length).toBeGreaterThan(5);
  for (const file of files) {
    expect(readFileSync(`.next/static/${file}`, "utf8"), file).not.toMatch(/OPENROUTER_API_KEY|AUTH_SECRET|DATABASE_URL/);
    expect(readFileSync(`.next/static/${file}`, "utf8").includes(adminEmail), file).toBe(false);
  }
});

test("every API and page refuses a visitor, and another website", async ({ page, context }) => {
  const id = "00000000-0000-4000-8000-000000000000";
  const post = (path: string, site?: string) =>
    page.request.post(path, { headers: site ? { "sec-fetch-site": site } : {} }).then((r) => r.status());
  const work = [`/api/versions/${id}/next`, `/api/versions/${id}/outcome`, `/api/versions/${id}/claims`];
  expect((await page.request.get(`/api/versions/${id}`)).status()).toBe(401);
  expect((await page.request.get(`/api/versions/${id}/export`)).status()).toBe(401);
  expect(await post("/api/personas/suggest")).toBe(401);
  for (const path of work) expect(await post(path)).toBe(401);
  for (const path of ["/usage", `/usage/${userIds[adminEmail]}`, `/usage/${userIds[adminEmail]}/${id}`, "/discussions/new", `/discussions/${id}`, `/discussions/${id}/new`, `/discussions/${id}/print`, `/discussions/${id}/compare`, "/personas"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/sign-in");
  }
  await signInAs(context, newTester());
  expect((await page.request.get(`/api/versions/${id}/export`)).status()).toBe(404);
  expect(await post("/api/personas/suggest", "same-origin")).toBe(400);
  expect(await post("/api/personas/suggest", "cross-site")).toBe(403);
  for (const path of work) {
    expect(await post(path, "same-origin")).toBe(404);
    expect(await post(path, "same-site")).toBe(403);
    expect(await post(path, "cross-site")).toBe(403);
  }
});

test("security headers", async ({ request }) => {
  const headers = (await request.get("/sign-in")).headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).not.toContain("unsafe-eval");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["strict-transport-security"]).toContain("max-age");
});

test("only the admin sees the users and costs", async ({ page, context }) => {
  const tester = newTester();
  await signInAs(context, tester);
  await create(page, unique("Costs"));
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
  await page.goto("/usage");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Users and costs", exact: true })).toHaveCount(0);

  await signInAs(context, adminEmail);
  await page.goto("/");
  await page.getByRole("link", { name: "Users and costs", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: tester })).toContainText("Balance: 995 points");
  await expect(page.getByRole("row").filter({ hasText: tester })).toContainText("Has access");
  const unlisted = page.getByRole("row").filter({ hasText: unlistedEmail });
  await expect(unlisted).toContainText("No access yet");
  await expect(unlisted.getByRole("textbox")).toHaveCount(0);
});

test("the admin allows a person and removes the access", async ({ page, context, browser }) => {
  test.slow();
  const tester = newTester();
  await signInAs(context, tester);
  const owner = await browser.newContext();
  await signInAs(owner, adminEmail);
  const table = await owner.newPage();
  await table.goto("/usage");
  await expect(table.getByRole("button", { name: `Remove access: ${adminEmail}` })).toHaveCount(0);
  await table.getByRole("button", { name: `Remove access: ${tester}`, exact: true }).click();
  const allow = table.getByRole("button", { name: `Allow: ${tester}`, exact: true });
  // The test page has 800 users, so the new page needs some seconds.
  await expect(allow).toBeVisible({ timeout: 25_000 });

  await page.goto("/discussions/new");
  await expect(page).toHaveURL("/");
  await expect(page.getByText("You are on the waitlist now")).toBeVisible();
  expect((await page.request.get("/api/stream-test")).status()).toBe(401);

  await allow.click();
  await expect(table.getByRole("button", { name: `Remove access: ${tester}`, exact: true })).toBeVisible({ timeout: 25_000 });
  await owner.close();
  await page.goto("/discussions/new");
  await expect(page.getByLabel("Topic")).toBeVisible();
});

test("the admin reads debates only of people on the list", async ({ page, context }) => {
  const mine = `/usage/${userIds[adminEmail]}`;
  const tester = newTester();
  await signInAs(context, tester);
  await create(page, unique("Private"));
  const debate = page.url().split("/").pop();
  for (const path of [mine, `/usage/${userIds[tester]}`, `/usage/${userIds[tester]}/${debate}`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  }

  await signInAs(context, adminEmail);
  const topic = unique("Readable");
  await create(page, topic);
  await page.goto("/usage");
  await expect(page.getByRole("row").filter({ hasText: tester }).getByRole("link")).toHaveCount(0);
  await page.getByRole("link", { name: `Read debates: ${adminEmail}` }).click();
  await page.getByRole("link", { name: topic }).click();
  await expect(page.getByRole("heading", { level: 1, name: topic })).toBeVisible();
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start" })).toHaveCount(0);
  // The address of a person on the list does not open the debate of another person.
  for (const path of [`/usage/${userIds[tester]}`, `/usage/${userIds[tester]}/${debate}`, `${mine}/${debate}`, "/usage/x"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  }
});

test("a second debate waits for the first one", async ({ page, context }) => {
  await signInAs(context, newTester());
  await create(page, unique("Second"));
  const second = page.url();
  await create(page, unique("SLOW first"), { pauseAfter: "3" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(names(page)).toHaveCount(1);
  const other = await context.newPage();
  await other.goto(second);
  await other.getByRole("button", { name: "Start" }).click();
  await expect(other.getByRole("status")).toHaveText("Another debate of yours is running now. Wait for its pause, then continue here.");
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?", { timeout: 20_000 });
  await other.getByRole("button", { name: "Continue" }).click();
  await expect(other.getByRole("status")).toHaveText("Pause. Do you want to continue?");
});
