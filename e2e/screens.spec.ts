import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import en from "../messages/en.json";
import ru from "../messages/ru.json";
import { adminEmail, brokenEmail, unlistedEmail } from "./env";
import { unique } from "./debate";
import { brokenDiscussionId, newTester, signInAs, userIds } from "./session";

const texts = { en, ru };

/** No accessibility problem, no sideways scroll, and no key of a missing text. */
async function check(page: Page, screen: string) {
  // The costs page lists all 800 test users. Ten rows are enough.
  const { violations } = await new AxeBuilder({ page }).exclude("tbody tr:nth-child(n+11)").analyze();
  const problems = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  expect.soft(problems, screen).toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${screen}: width`).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect.soft(await page.locator("body").innerText(), screen).not.toMatch(/\b(signIn|home|landing|lesson|form|debate|outcome|claims|share|compare|personas|usage|header|error)\.\w+/);
}

/** The screens in three parts that run at the same time. */
function screens(part: string, visit: (page: Page, context: BrowserContext, m: typeof en) => Promise<void>) {
  for (const locale of ["en", "ru"] as const) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`${part}: ${locale}, ${colorScheme}`, async ({ page, context, baseURL }) => {
        const isPhone = test.info().project.name === "phone";
        // All four on a small phone. Two are enough to see a problem of the wide layout.
        test.skip(!isPhone && (locale === "ru") !== (colorScheme === "dark"), "checked on the phone");
        test.slow();
        await page.emulateMedia({ colorScheme });
        if (isPhone) await page.setViewportSize({ width: 360, height: 740 });
        await context.addCookies([{ name: "locale", value: locale, url: baseURL! }]);
        await visit(page, context, texts[locale]);
      });
    }
  }
}
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

screens("start and form", async (page, context, m) => {
  await page.goto("/sign-in?error=AccessDenied");
  await check(page, "sign-in");
  await page.goto("/");
  await check(page, "start page of a visitor");
  await button(page, m.landing.reveal).click();
  await expect(page.getByText(m.landing.convincing)).toBeVisible();
  await page.waitForTimeout(1700); // the text appears slowly
  await check(page, "start page, the end of the example");

  await signInAs(context, unlistedEmail);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: m.signIn.invitation })).toBeVisible();
  await check(page, "no access");

  await signInAs(context, newTester());
  await page.goto("/");
  await expect(page.getByText(m.lesson.title)).toBeVisible();
  await check(page, "lesson");

  await page.getByRole("link", { name: m.home.example }).click();
  await expect(page.getByLabel(m.form.topic)).toHaveValue(m.example.topic);
  await check(page, "example");
  await button(page, m.form.savePersona).first().click();
  await expect(page.getByText(m.form.personaSaved)).toBeVisible();
  await check(page, "form with a saved persona");
  await page.getByLabel(m.form.pauseAfter).fill("0");
  await button(page, m.form.create).click();
  await expect(page.getByLabel(m.form.pauseAfter)).toBeFocused();
  await check(page, "form with an error");

  await page.goto("/personas");
  await check(page, "saved personas");
  await page.goto("/no-such-page");
  await check(page, "not found");
  await signInAs(context, adminEmail);
  await page.goto("/usage");
  await check(page, "costs");
  await page.goto("/discussions/new?example=1");
  await button(page, m.form.create).click();
  await page.waitForURL(/discussions\/[\w-]{36}$/);
  const id = page.url().split("/").pop();
  await page.goto(`/usage/${userIds[adminEmail]}`);
  await check(page, "debates of a person");
  await page.goto(`/usage/${userIds[adminEmail]}/${id}`);
  await expect(button(page, m.share.print)).toBeVisible();
  await check(page, "debate of a person");
  await signInAs(context, brokenEmail);
  await page.goto(`/discussions/${brokenDiscussionId}`);
  await expect(page.getByRole("heading", { name: m.error.title })).toBeVisible();
  await check(page, "error");
});

async function startDebate(page: Page, context: BrowserContext, m: typeof en) {
  await signInAs(context, newTester());
  await page.goto("/discussions/new?example=1");
  await page.getByLabel(m.form.pauseAfter).fill("2");
  await page.getByLabel(m.form.costLimit).fill("100");
  await page.getByLabel(m.form.topic).fill(unique(`${m.example.topic} AGREE SOURCES`));
  await button(page, m.form.create).click();
  await button(page, m.debate.start).click();
  await expect(button(page, m.debate.continueAnyway)).toBeVisible();
}

screens("debate and list", async (page, context, m) => {
  await startDebate(page, context, m);
  await check(page, "proposal");

  await page.getByLabel(m.debate.comment).fill("?");
  await button(page, m.debate.addComment).click();
  await expect(page.locator("#replica-3")).toBeVisible();
  const edit = button(page, m.debate.editReplica.replace("{number}", "1"));
  await edit.click();
  await check(page, "edit");
  await page.getByLabel(m.debate.newText).fill("New");
  await page.getByRole("radio").first().check();
  await button(page, m.debate.save).click();
  await expect(edit).toBeFocused();
  await button(page, m.debate.estimate).click();
  await expect(page.getByText(m.outcome.moreConvincing)).toBeVisible();
  await check(page, "outcome");

  await page.goto("/");
  await page.getByRole("button", { name: m.home.rename }).click();
  await check(page, "list, rename");
  await button(page, m.home.cancel).click();
  await page.getByRole("button", { name: m.home.delete }).click();
  await check(page, "list, delete");
});

screens("claims, share and versions", async (page, context, m) => {
  await startDebate(page, context, m);
  await button(page, m.debate.checkClaims).click();
  await expect(page.getByText(m.claims.verdict.refuted)).toBeVisible();
  await check(page, "claims");
  await page.getByText(m.share.title, { exact: true }).click();
  await button(page, m.share.on).click();
  const link = await page.getByLabel(m.share.link, { exact: true }).inputValue();
  await check(page, "share");
  const debate = page.url();
  await page.goto(link);
  await check(page, "shared debate");
  await page.goto(debate);
  await page.getByText(m.share.title, { exact: true }).click();
  await page.getByRole("link", { name: m.share.pdf }).click();
  await expect(button(page, m.share.print)).toBeVisible();
  await check(page, "print");
  await page.goto(debate);

  await page.getByRole("link", { name: m.debate.newVersion }).click();
  await page.getByLabel(m.form.maxWords).fill("90");
  await button(page, m.form.create).click();
  await expect(page.getByRole("navigation", { name: m.debate.versions })).toBeVisible();
  await check(page, "version 2");
  await page.getByRole("link", { name: m.debate.compare }).click();
  await expect(page.getByRole("heading", { level: 1, name: m.compare.title })).toBeVisible();
  await check(page, "compare");
});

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
