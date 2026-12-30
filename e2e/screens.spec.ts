import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import en from "../messages/en.json";
import ru from "../messages/ru.json";
import { allowedEmail, brokenEmail } from "./env";
import { unique } from "./debate";
import { brokenDiscussionId, newTester, signInAs } from "./session";

const texts = { en, ru };

/** No accessibility problem, no sideways scroll, and no key of a missing text. */
async function check(page: Page, screen: string) {
  // The costs page lists all 2000 test users. Ten rows are enough.
  const { violations } = await new AxeBuilder({ page }).exclude("tbody tr:nth-child(n+11)").analyze();
  const problems = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  expect.soft(problems, screen).toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${screen}: width`).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect.soft(await page.locator("body").innerText(), screen).not.toMatch(/\b(home|form|debate|outcome|usage|header|error)\.\w+/);
}

for (const locale of ["en", "ru"] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`every screen: ${locale}, ${colorScheme}`, async ({ page, context, baseURL }) => {
      const isPhone = test.info().project.name === "phone";
      // All four on a small phone. Two are enough to see a problem of the wide layout.
      test.skip(!isPhone && (locale === "ru") !== (colorScheme === "dark"), "checked on the phone");
      test.slow();
      const m = texts[locale];
      const button = (name: string) => page.getByRole("button", { name, exact: true });
      await page.emulateMedia({ colorScheme });
      if (isPhone) await page.setViewportSize({ width: 360, height: 740 });
      await context.addCookies([{ name: "locale", value: locale, url: baseURL! }]);
      await page.goto("/sign-in?error=AccessDenied");
      await check(page, "sign-in");

      await signInAs(context, newTester());
      await page.goto("/");
      await expect(page.getByText(m.home.intro)).toBeVisible();
      await check(page, "empty list");

      await page.getByRole("link", { name: m.home.example }).click();
      await expect(page.getByLabel(m.form.topic)).toHaveValue(m.example.topic);
      await check(page, "example");
      await page.getByLabel(m.form.pauseAfter).fill("0");
      await button(m.form.create).click();
      await expect(page.getByLabel(m.form.pauseAfter)).toBeFocused();
      await check(page, "form with an error");

      await page.getByLabel(m.form.pauseAfter).fill("2");
      await page.getByLabel(m.form.costLimit).fill("1");
      await page.getByLabel(m.form.topic).fill(unique(`${m.example.topic} AGREE SOURCES`));
      await button(m.form.create).click();
      await button(m.debate.start).click();
      await expect(button(m.debate.continueAnyway)).toBeVisible();
      await check(page, "proposal");

      await page.getByLabel(m.debate.comment).fill("?");
      await button(m.debate.addComment).click();
      await expect(page.locator("#replica-3")).toBeVisible();
      const edit = button(m.debate.editReplica.replace("{number}", "1"));
      await edit.click();
      await check(page, "edit");
      await page.getByLabel(m.debate.newText).fill("New");
      await page.getByRole("radio").first().check();
      await button(m.debate.save).click();
      await expect(edit).toBeFocused();
      await button(m.debate.estimate).click();
      await expect(page.getByText(m.outcome.moreConvincing)).toBeVisible();
      await check(page, "outcome");

      await page.getByRole("link", { name: m.debate.newVersion }).click();
      await page.getByLabel(m.form.maxWords).fill("90");
      await button(m.form.create).click();
      await expect(page.getByRole("navigation", { name: m.debate.versions })).toBeVisible();
      await check(page, "version 2");

      await page.goto("/");
      await page.getByRole("button", { name: m.home.rename }).click();
      await check(page, "list, rename");
      await button(m.home.cancel).click();
      await page.getByRole("button", { name: m.home.delete }).click();
      await check(page, "list, delete");
      await page.goto("/no-such-page");
      await check(page, "not found");
      await signInAs(context, allowedEmail);
      await page.goto("/usage");
      await check(page, "costs");
      await signInAs(context, brokenEmail);
      await page.goto(`/discussions/${brokenDiscussionId}`);
      await expect(page.getByRole("heading", { name: m.error.title })).toBeVisible();
      await check(page, "error");
    });
  }
}

test("the keyboard is enough to run a debate", async ({ page, context }) => {
  await signInAs(context, newTester());
  await page.goto("/discussions/new?example=1");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Topic")).toBeFocused();
  await page.getByLabel("Pause after replicas").fill("2");
  await page.getByLabel("Pause after replicas").press("Enter");
  await page.getByRole("button", { name: "Start" }).press("Enter");
  await expect(page.getByRole("status")).toHaveText("Pause. Do you want to continue?");
  await expect(page.getByText("Replica 2 is ready.")).toBeAttached();
  // The pressed button is gone, but the next Tab is still in the bar.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Continue" })).toBeFocused();
});
