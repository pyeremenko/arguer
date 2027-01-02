import { expect, test, type Page } from "@playwright/test";

let count = 0;
/** The fake OpenRouter remembers topics, so every topic is different. */
export const unique = (topic: string) => `${topic} ${test.info().project.name} ${Date.now()}-${count++}`;

export async function create(page: Page, topic: string, { pauseAfter = "2", costLimit = "100" } = {}) {
  await page.goto("/discussions/new");
  await page.getByLabel("Topic").fill(topic);
  for (const [i, name] of ["Ada", "Bob"].entries()) {
    const persona = page.getByRole("group", { name: i === 0 ? "First persona" : "Second persona" });
    await persona.getByLabel("Name").fill(name);
    await persona.getByLabel("Role").fill("Expert");
    await persona.getByLabel("Point of view").fill(i === 0 ? "Yes" : "No");
  }
  await page.getByLabel("Pause after replicas").fill(pauseAfter);
  await page.getByLabel("Cost limit").fill(costLimit);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { level: 1, name: topic })).toBeVisible();
}
export const replicas = (page: Page) => page.getByRole("article").locator("ol > li");
export const names = (page: Page) => page.getByRole("article").getByRole("heading", { level: 2 });
