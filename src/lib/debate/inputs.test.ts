import assert from "node:assert/strict";
import { test } from "node:test";
import en from "../../../messages/en.json";
import { debateInputs, errorKeys, fieldErrors, languageCodes } from "./inputs";
import { statusReasons } from "./view";

const persona = { name: "Ada", role: "Doctor", pointOfView: "Yes", model: "openai/gpt-6.2-sol", webSearch: false };
const valid = {
  topic: " Coffee ", language: "en", personas: [persona, { ...persona, name: "Bob" }],
  maxWords: 150, pauseAfter: 6, costLimitUsd: 0.33,
};
const errors = (value: unknown) => {
  const result = debateInputs.safeParse(value);
  return result.success ? {} : fieldErrors(result.error);
};

test("accepts good inputs and trims them", () => {
  assert.equal(debateInputs.parse(valid).topic, "Coffee");
});

test("names the field and the problem", () => {
  assert.deepEqual(errors({ ...valid, topic: "  " }), { topic: "required" });
  assert.deepEqual(errors({ ...valid, topic: "x".repeat(1001) }), { topic: "tooLong" });
  assert.deepEqual(errors({ ...valid, language: "xx" }), { language: "required" });
  assert.deepEqual(errors({ ...valid, maxWords: NaN, pauseAfter: 1.5, costLimitUsd: 6 }), {
    maxWords: "number", pauseAfter: "whole", costLimitUsd: "range",
  });
  assert.deepEqual(errors({ ...valid, personas: [persona, { ...persona, name: "ada " }] }), { "personas.1.name": "sameName" });
  assert.deepEqual(errors({ ...valid, personas: [persona, { ...persona, name: "Bob", model: "openai/gpt-6.1-terra" }] }), {
    "personas.1.model": "model",
  });
});

test("also finds equal names next to other errors, and survives nonsense", () => {
  assert.deepEqual(errors({ ...valid, topic: "", personas: [persona, persona] }), { topic: "required", "personas.1.name": "sameName" });
  for (const value of [null, "x", {}, { personas: 1 }]) assert.ok(Object.keys(errors(value)).length > 0);
});

test("every error, reason and language has a text", () => {
  assert.deepEqual(Object.keys(en.form.errors).sort(), [...errorKeys].sort());
  assert.deepEqual(Object.keys(en.debate.reasons).sort(), [...statusReasons].sort());
  assert.deepEqual(new Set(languageCodes).size, languageCodes.length);
});
