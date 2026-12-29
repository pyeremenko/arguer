import { expect, test } from "@playwright/test";
import { signInAs } from "./session";

test("words arrive one by one", async ({ page, context }) => {
  await signInAs(context);
  await page.goto("/stream-test?words=4");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByTestId("words")).toHaveText("1 2");
  await expect(page.getByRole("status")).toContainText("arrived live");
  await expect(page.getByTestId("words")).toHaveText("1 2 3 4");
});

test("the test can be stopped", async ({ page, context }) => {
  await signInAs(context);
  await page.goto("/stream-test");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByTestId("words")).toHaveText("1 2");
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByRole("status")).toContainText("Stopped after 2 words");
});
