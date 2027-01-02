import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { create, names, unique } from "./debate";
import { adminEmail } from "./env";
import { newTester, signInAs } from "./session";

const status = (page: Page) => page.getByRole("status").first();
async function runToPause(page: Page) {
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText("Pause. Do you want to continue?")).toBeVisible();
}

test("the start page has three looks", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("An argument where someone actually changes their mind");
  // The coloured blocks go from edge to edge, and the last two touch each other.
  const blocks = await page.locator("main > section").evaluateAll((all) => all.map((block) => block.getBoundingClientRect().toJSON()));
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  expect(blocks.map((block) => [block.left, block.width])).toEqual([[0, width], [0, width], [0, width]]);
  expect(blocks[2].top).toBeCloseTo(blocks[1].bottom, 0);
  await expect(page.getByText("That changes my mind.")).toHaveCount(0);
  await page.getByRole("button", { name: "See who changes their mind" }).click();
  await expect(page.getByText("That changes my mind.")).toBeVisible();
  await page.route("https://accounts.google.com/**", (route) => route.fulfill({ body: "google" }));
  await page.getByRole("button", { name: "Continue with Google" }).first().click();
  await page.waitForURL("https://accounts.google.com/**");

  await signInAs(context, newTester());
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your first debate in three steps");
  await page.getByRole("link", { name: "Open an example" }).click();
  await expect(page.getByLabel("Topic")).toHaveValue(/private cars/);

  await create(page, unique("Third look"));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your discussions");
  await expect(page.getByText("Tip:")).toBeVisible();
  await expect(page.getByText("Balance: 999 points")).toBeVisible();
  await page.getByRole("button", { name: /^Delete/ }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your first debate in three steps");
});

test("suggested and saved personas", async ({ page, context }) => {
  await signInAs(context, newTester());
  await page.goto("/discussions/new");
  const [first, second] = ["First persona", "Second persona"].map((name) => page.getByRole("group", { name }));
  await page.getByRole("button", { name: "Suggest personas" }).click();
  await expect(page.getByLabel("Topic")).toBeFocused();
  await page.getByLabel("Topic").fill(unique("Suggest"));
  await second.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Suggest personas" }).click();
  await expect(first.getByLabel("Name")).toHaveValue("Eva");
  await expect(second.getByLabel("Point of view")).toHaveValue("No, it costs too much.");
  await expect(second.getByRole("checkbox")).toBeChecked();

  await second.getByLabel("Role").fill("");
  await second.getByRole("button", { name: "Save persona" }).click();
  await expect(second.getByLabel("Role")).toBeFocused();
  await second.getByLabel("Role").fill("Old farmer");
  await second.getByRole("button", { name: "Save persona" }).click();
  await expect(second.getByText(/saved/i).last()).toBeVisible();
  await expect(second.getByLabel("Use a saved persona")).toBeVisible();

  await page.goto("/discussions/new");
  await first.getByLabel("Use a saved persona").selectOption({ label: "Max, Old farmer" });
  await expect(first.getByLabel("Role")).toHaveValue("Old farmer");
  await expect(first.getByRole("checkbox")).toBeChecked();
  await expect(second.getByLabel("Name")).toHaveValue("");

  await page.goto("/personas");
  await page.getByRole("button", { name: "Delete: Max" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("There are no saved personas yet.")).toBeVisible();
});

test("claims, a shared link without private data, export and print", async ({ page, context, browser }) => {
  test.slow();
  const tester = newTester();
  await signInAs(context, tester);
  const topic = unique("Shared");
  await create(page, topic);
  await runToPause(page);
  await page.getByRole("button", { name: "Edit replica 1" }).click();
  const original = (await page.getByLabel("New text").inputValue()).trim();
  expect(original).toMatch(/^Reply \d+/);
  await page.getByLabel("New text").fill("Better words");
  await page.getByRole("radio", { name: "Keep" }).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Check claims" }).click();
  const claims = page.getByRole("region", { name: "Claim checks" });
  await expect(claims.getByText("Refuted")).toBeVisible();
  await expect(claims.getByText("Supported")).toBeVisible();
  await expect(claims.getByRole("link", { name: "A claim source" }).first()).toHaveAttribute("href", "https://source.test/claim");
  await expect(claims.getByRole("link", { name: "2" }).first()).toHaveAttribute("href", "#replica-2");
  await expect(status(page)).toHaveText("You edited a replica. Do you want to continue?");

  await page.getByText("Share and export").click();
  await page.getByRole("button", { name: "Create a read-only link" }).click();
  const link = await page.getByLabel("Link", { exact: true }).inputValue();
  expect(link).toMatch(/^http:\/\/localhost:3100\/shared\/[\w-]{32}$/);

  const visitor = await browser.newContext();
  const open = await visitor.newPage();
  const html = await (await open.goto(link))!.text();
  await expect(open.getByRole("heading", { level: 1, name: topic })).toBeVisible();
  await expect(open.getByText("Better words")).toBeVisible();
  await expect(open.getByText("The listener changed this text.")).toBeVisible();
  await expect(open.getByRole("region", { name: "Claim checks" })).toBeVisible();
  for (const secret of [tester, `${original}<`, "spentUsd", "costLimitUsd", "originalText"]) expect(html.includes(secret), secret).toBe(false);
  expect(await open.locator("body").innerText()).not.toMatch(/\d points?\b/);
  expect(html).toMatch(/<meta name="robots" content="noindex/);

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download as Markdown" }).click();
  const text = readFileSync(await (await download).path(), "utf8");
  expect(text).toContain(`# ${topic}`);
  expect(text).toContain("Better words");
  expect(text).not.toContain(original);

  await page.getByRole("button", { name: "Turn the link off" }).click();
  await expect(page.getByRole("button", { name: "Create a read-only link" })).toBeVisible();
  expect((await open.goto(link))!.status()).toBe(404);
  await visitor.close();

  await page.getByRole("link", { name: "Print or save as PDF" }).click();
  await expect(page.getByText("Better words")).toBeVisible();
  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeHidden();
  await expect(page.getByRole("banner")).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("article li[id]")!).color)).not.toMatch(/oklch\(0\.9|lab\(9/);
});

test("two versions side by side", async ({ page, context }) => {
  test.slow();
  await signInAs(context, newTester());
  await create(page, unique("Compare"));
  await runToPause(page);
  await page.getByRole("button", { name: "Estimate outcome" }).click();
  await expect(page.getByRole("region", { name: "Outcome estimates" })).toBeVisible();
  await page.getByRole("button", { name: "Stop" }).click();
  await page.getByRole("link", { name: "New version" }).click();
  await page.getByRole("group", { name: "First persona" }).getByLabel("Role").fill("Pilot");
  await page.getByRole("button", { name: "Create" }).click();
  await page.getByRole("link", { name: "Compare versions" }).click();
  await expect(page).toHaveURL(/a=1&b=2$/);
  const row = (name: string) => page.locator("dl > div").filter({ has: page.locator("dt", { hasText: name }) }).last();
  await expect(row("First persona: Role").locator("dd")).toHaveText(["Expert", "Pilot"]);
  await expect(row("First persona: Role")).toContainText("different");
  await expect(row("Second persona: Role")).not.toContainText("different");
  await expect(row("Who was more convincing").locator("dd")).toHaveText(["Bob", "No estimate yet"]);
  await page.getByLabel("Left version").selectOption("2");
  await page.getByRole("button", { name: "Show" }).click();
  await expect(row("First persona: Role").locator("dd")).toHaveText(["Pilot", "Pilot"]);
  await page.goto(page.url().replace("b=2", "b=7"));
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("the balance stops new calls, and the admin adds and takes points", async ({ page, context, browser }) => {
  test.slow();
  const tester = newTester();
  await signInAs(context, tester);
  await create(page, unique("Balance"));
  const owner = await browser.newContext();
  await signInAs(owner, adminEmail);
  const costs = await owner.newPage();
  await costs.goto("/usage");
  const person = costs.getByRole("row").filter({ hasText: tester });
  const field = costs.getByRole("textbox", { name: `Add points: ${tester}`, exact: true });
  await expect(person).toContainText("Balance: 999 points");
  await field.fill("-998,5");
  await field.press("Enter");
  // The test page has 800 users, so the new page needs some seconds.
  await expect(person).toContainText("Balance: 0.5 points", { timeout: 25_000 });

  await page.getByRole("button", { name: "Start" }).click();
  await expect(status(page)).toContainText("enough points");
  await expect(names(page)).toHaveCount(0);

  await field.fill("200");
  await field.press("Enter");
  await expect(person).toContainText("Balance: 200.5 points", { timeout: 25_000 });
  await owner.close();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(names(page)).toHaveCount(2);
  await expect(page.getByText("4 of 100 points")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("Balance: 196.5 points")).toBeVisible();
});
