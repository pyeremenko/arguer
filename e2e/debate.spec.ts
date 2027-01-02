import { expect, test } from "@playwright/test";
import { strangerEmail } from "./env";
import { create, names, replicas, unique } from "./debate";
import { newTester, signInAs } from "./session";

test.beforeEach(({ context }) => signInAs(context, newTester()));

test("a full debate: start, pause, continue, stop", async ({ page }) => {
  await create(page, unique("Coffee"));
  await expect(page.getByRole("status")).toHaveText("Ready to start.");
  await expect(replicas(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
  await expect(names(page)).toHaveText(["1Bob", "2Ada"]);
  await expect(page.getByText("What matters most?")).toBeVisible();
  await expect(replicas(page).first().locator("strong")).toHaveText("strong");
  await expect(replicas(page).first()).toContainText("GPT-6.2 Sol · 1 point");
  await expect(page.getByText("4 of 100 points")).toBeVisible();

  await page.getByRole("button", { name: "Continue" }).click();
  await expect(names(page)).toHaveText(["1Bob", "2Ada", "3Bob", "4Ada"]);
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByRole("status")).toHaveText("You stopped this debate.");
  await page.reload();
  await expect(names(page)).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
});

test("text appears live, and Pause waits for the replica", async ({ page }) => {
  await create(page, unique("SLOW"), { pauseAfter: "6" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(replicas(page).first()).toContainText("Reply");
  await expect(replicas(page).first()).not.toContainText("words", { timeout: 1 });
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("status")).toHaveText("The debate stops after this replica.");
  await expect(page.getByRole("status")).toHaveText("You paused the debate.");
  await expect(replicas(page)).toHaveCount(1);
  await expect(replicas(page).first()).toContainText("words");
});

test("a reload in the middle waits for the replica and spends nothing more", async ({ page }) => {
  await create(page, unique("SLOW"), { pauseAfter: "6" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(replicas(page).first()).toContainText("Reply");
  await page.reload();
  await expect(replicas(page).first()).toContainText("words", { timeout: 10_000 });
  await expect(page.getByRole("status")).toHaveText("The debate was interrupted.");
  await page.goto("/");
  await expect(page.getByRole("listitem")).toContainText("Interrupted");
  await page.goBack();
  await page.waitForTimeout(500);
  await expect(replicas(page)).toHaveCount(1);
});

test("a broken connection does not lose the replica", async ({ page }) => {
  await create(page, unique("Network"));
  let broken = 0;
  await page.route("**/next", async (route) => {
    // The server works, but the browser never gets the answer.
    if (broken++ > 0) return route.continue();
    await route.fetch();
    await route.abort();
  });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
  await expect(names(page)).toHaveText(["1Bob", "2Ada"]);
});

for (const [word, message] of [
  ["BUSY", "The model is busy. Try again in a minute."],
  ["GONE", "This model is not available now. Try again later, or make a new version with another model."],
  ["NOCREDIT", "The OpenRouter key has no credit left. Please tell the owner of the site."],
  ["BROKEN", "The model did not answer correctly."],
]) {
  test(`${word}: a clear reason, and Try again makes the replica`, async ({ page }) => {
    await create(page, unique(word));
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.getByRole("status")).toHaveText(message);
    await expect(replicas(page).nth(1)).toContainText("not finished");
    if (word === "BROKEN") await expect(replicas(page).nth(1)).toContainText("Half of a reply");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
    await expect(names(page)).toHaveText(["1Bob", "2Ada"]);
    await expect(replicas(page).nth(1)).not.toContainText("Half");
  });
}

test("the cost limit pauses, and a higher limit continues", async ({ page }) => {
  await create(page, unique("Money"), { costLimit: "5", pauseAfter: "4" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("status")).toContainText("cost limit");
  await page.getByLabel("New limit").fill("4");
  await expect(page.getByRole("button", { name: "Raise and continue" })).toBeDisabled();
  await page.getByLabel("New limit").fill("100");
  await page.getByRole("button", { name: "Raise and continue" }).click();
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
  await expect(replicas(page)).toHaveCount(4);
});

test("model text is safe, and sources are links", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await create(page, unique("UNSAFE SOURCES"), { pauseAfter: "1" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
  const replica = replicas(page).first();
  await expect(replica.getByRole("link")).toHaveText(["good", "A source"]);
  await expect(replica.getByRole("link", { name: "A source" })).toHaveAttribute("href", "https://source.test/a");
  await expect(replica.locator("img")).toHaveCount(0);
  expect(await page.evaluate(() => "hacked" in window)).toBe(false);
  expect(requests.filter((url) => url.includes("evil.test"))).toEqual([]);
});

test("the form shows errors next to the fields", async ({ page }) => {
  await page.goto("/discussions/new");
  await page.getByLabel("Words per replica").fill("5000");
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByLabel("Topic")).toBeFocused();
  await expect(page.getByLabel("Topic")).toHaveAccessibleDescription("Please fill this in.");
  await expect(page.getByLabel("Words per replica")).toHaveAccessibleDescription("Please enter a number from 30 to 400.");
  await page.getByRole("button", { name: "RU" }).click();
  await page.getByRole("button", { name: "Создать" }).click();
  await expect(page.getByLabel("Тема")).toHaveAccessibleDescription("Заполните это поле.");
});

test("list, rename, delete", async ({ page }) => {
  const [topic, renamed] = [unique("Old name"), unique("New name")];
  await create(page, topic);
  await page.goto("/");
  const item = page.getByRole("listitem").filter({ hasText: topic });
  await expect(item).toContainText("Not started");
  await expect(item).toContainText("0 points");
  await item.getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("New title").fill(renamed);
  await page.getByRole("button", { name: "Save" }).click();
  const after = page.getByRole("listitem").filter({ hasText: renamed });
  await expect(after).toBeVisible();
  await after.getByRole("button", { name: "Delete" }).click();
  await after.getByRole("button", { name: "Yes, delete" }).click();
  await expect(after).toHaveCount(0);
});

test("another user cannot open or run the discussion", async ({ page, context }) => {
  const topic = unique("Private");
  await create(page, topic);
  const address = page.url();
  const [request] = await Promise.all([
    page.waitForRequest("**/next"),
    page.getByRole("button", { name: "Start" }).click(),
  ]);
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");

  await signInAs(context, strangerEmail);
  await page.goto(address);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  expect((await page.request.post(request.url())).status()).toBe(404);
  expect((await page.request.get(request.url().replace(/\/next$/, ""))).status()).toBe(404);
  await page.goto("/");
  await expect(page.getByText(topic)).toHaveCount(0);
});

test("no sideways scroll at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const fits = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await create(page, unique("Longwordwithoutanyspacesatallinsideit".repeat(2)), { pauseAfter: "1" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
  await fits();
  for (const path of ["/", "/discussions/new"]) {
    await page.goto(path);
    await fits();
  }
});

test("a comment: both personas answer it", async ({ page }) => {
  await create(page, unique("Comment"));
  await expect(page.getByLabel("Your comment or question")).toHaveCount(0);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
  await page.getByLabel("Your comment or question").fill("tea");
  await page.getByRole("button", { name: "Add comment" }).click();
  await expect(names(page)).toHaveText(["1Bob", "2Ada", "3You"]);
  await expect(page.getByLabel("Your comment or question")).toHaveValue("");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(names(page)).toHaveText(["1Bob", "2Ada", "3You", "4Bob", "5Ada"]);
  await expect(replicas(page).nth(3)).toContainText("about tea");
  await expect(replicas(page).nth(4)).toContainText("about tea");
});

test("edit: the choice about later replicas, and the original text", async ({ page }) => {
  await create(page, unique("Edit"));
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");

  // The last replica has nothing after it, so there is no question.
  await page.getByRole("button", { name: "Edit replica 2" }).click();
  await page.getByLabel("New text").fill("Second version");
  await expect(page.getByRole("radio")).toHaveCount(0);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(replicas(page).nth(1)).toContainText("Second version");
  await expect(page.getByRole("status")).toHaveText("You edited a replica. Do you want to continue?");

  await page.getByRole("button", { name: "Edit replica 1" }).click();
  await page.getByLabel("New text").fill("First version");
  await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
  await page.getByRole("radio", { name: "Remove, and continue from this replica" }).check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(names(page)).toHaveText(["1Bob"]);
  await page.reload();
  const first = replicas(page).first();
  await expect(first).toContainText("First version");
  await expect(first.getByText("Reply")).toBeHidden();
  await first.getByText("Edited. Show the original text").click();
  await expect(first.getByText("Reply")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(names(page)).toHaveText(["1Bob", "2Ada", "3Bob"]);
});

test("the moderator proposes an end, and the user decides", async ({ page }) => {
  await create(page, unique("AGREE"), { pauseAfter: "6" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("status")).toHaveText("The moderator proposes to end: the personas agree.");
  await expect(page.getByText("Both say the same.")).toBeVisible();
  await expect(names(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Continue anyway" }).click();
  await expect(names(page)).toHaveCount(6);
  await expect(page.getByRole("status")).toContainText("The moderator proposes");
  await page.getByRole("button", { name: "End the debate" }).click();
  await expect(page.getByRole("status")).toHaveText("You stopped this debate.");
});

test("an outcome estimate: limit, content, cost, out of date", async ({ page }) => {
  await create(page, unique("SLOW outcome"), { costLimit: "10" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?", { timeout: 15_000 });
  await page.getByRole("button", { name: "Estimate outcome" }).click();
  await expect(page.getByRole("status")).toHaveText("The estimate could go over the cost limit.");
  await page.getByLabel("New limit").fill("100");
  await page.getByRole("button", { name: "Raise and estimate" }).click();
  await expect(page.getByRole("status")).toHaveText("The outcome is being estimated. This can take a minute.");

  const outcome = page.getByRole("region", { name: "Outcome estimates" });
  await expect(outcome).toContainText("Outcome estimate after replica 2");
  await expect(outcome).toContainText("This is the opinion of a model (Claude Opus 5.6), not proof.");
  await expect(outcome.getByRole("heading", { level: 3 }).first()).toHaveText("Who was more convincing");
  for (const text of ["Bob. Better examples. (replicas 1)", "It depends. (replicas 1, 2)", "Low confidence.", "Both like facts.", "Ada: A strong point.", "Bob: Another strong point.", "A weak claim.", "None."]) {
    await expect(outcome).toContainText(text);
  }
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
  await expect(page.getByText("5 of 100 points")).toBeVisible();
  await expect(outcome).not.toContainText("out of date");

  await page.getByRole("button", { name: "Edit replica 2" }).click();
  await page.getByLabel("New text").fill("Changed");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(outcome).toContainText("out of date");
});

test("a new version: filled form, clean debate, switch and changes", async ({ page }) => {
  const topic = unique("Versions");
  await create(page, topic);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
  await page.getByRole("link", { name: "New version" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "New version" })).toBeVisible();
  await expect(page.getByLabel("Topic")).toHaveValue(topic);
  await expect(page.getByLabel("Name").nth(1)).toHaveValue("Bob");
  await expect(page.getByLabel("Pause after replicas")).toHaveValue("2");
  await page.getByLabel("Point of view").nth(1).fill("Maybe");
  await page.getByLabel("Words per replica").fill("90");
  await page.getByRole("button", { name: "Create" }).click();

  await expect(page.getByRole("status")).toHaveText("Ready to start.");
  await expect(replicas(page)).toHaveCount(0);
  await expect(page.getByText("Changes since the version before: 2")).toBeVisible();
  await expect(page.getByText("Second persona, Point of view: No Maybe")).toBeVisible();
  await expect(page.getByText("Words per replica, at most: 33 90")).toBeVisible();
  await expect(page.getByText("All versions: 4 points")).toBeVisible();

  const versions = page.getByRole("navigation", { name: "Versions" });
  await versions.getByRole("link", { name: "1" }).click();
  await expect(names(page)).toHaveText(["1Bob", "2Ada"]);
  await expect(versions.getByRole("link", { name: "1" })).toHaveAttribute("aria-current", "page");
  const address = page.url();
  await page.goto(address.replace("version=1", "version=9"));
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("a new version and an outcome of another user are not possible", async ({ page, context }) => {
  await create(page, unique("Private version"));
  const address = page.url();
  const [request] = await Promise.all([
    page.waitForRequest("**/next"),
    page.getByRole("button", { name: "Start" }).click(),
  ]);
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
  await signInAs(context, strangerEmail);
  await page.goto(`${address}/new`);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  const outcome = request.url().replace(/next$/, "outcome");
  expect((await page.request.post(outcome)).status()).toBe(404);
  await context.clearCookies();
  expect((await page.request.post(outcome)).status()).toBe(401);
});
