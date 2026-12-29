import assert from "node:assert/strict";
import { test } from "node:test";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import { pickLocale } from "./locales";

function keys(value: object, prefix = ""): string[] {
  return Object.entries(value).flatMap(([key, v]) =>
    typeof v === "object" ? keys(v, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
}
const placeholders = (value: object) =>
  JSON.stringify(value).match(/\{\w+\}/g)?.sort();

test("both languages have the same texts and placeholders", () => {
  assert.deepEqual(keys(ru).sort(), keys(en).sort());
  assert.deepEqual(placeholders(ru), placeholders(en));
});

test("the saved choice wins, then the browser, then English", () => {
  assert.equal(pickLocale("ru", "en-US"), "ru");
  assert.equal(pickLocale(undefined, "de, en;q=0.5, ru-RU;q=0.9"), "ru");
  assert.equal(pickLocale("xx", "de"), "en");
  assert.equal(pickLocale(undefined, null), "en");
});
