import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRequest, isCheckDue, outcomeRequest, readCheck, readOutcome, type Verdict } from "./moderator";

const spoken = (authors: string) => [...authors].map((letter, i) => ({
  number: i + 1, author: letter === "u" ? ("user" as const) : letter === "a" ? ("persona_a" as const) : ("persona_b" as const),
}));
const after = (lastReplicaNumber: number, verdict: Verdict | "failed") => ({ lastReplicaNumber, result: { verdict, reason: "" } });

test("when the moderator checks", () => {
  assert.equal(isCheckDue(spoken("a")), false);
  assert.equal(isCheckDue(spoken("ab")), true);
  assert.equal(isCheckDue(spoken("abab"), after(2, "go_on")), true);
  assert.equal(isCheckDue(spoken("aba"), after(2, "failed")), false);
  assert.equal(isCheckDue(spoken("ababa"), after(2, "agreement")), false);
  assert.equal(isCheckDue(spoken("ababab"), after(2, "agreement")), true);
  assert.equal(isCheckDue(spoken("aub")), false, "a comment is not a replica, and one answer is missing");
  assert.equal(isCheckDue(spoken("auba")), true);
  assert.equal(isCheckDue([]), false);
});

test("answers that do not fit are refused", () => {
  assert.deepEqual(readCheck('{"reason":" r ","verdict":"dead_end"}'), { reason: "r", verdict: "dead_end" });
  for (const bad of ["", "no json", '{"reason":"r","verdict":"stop"}']) {
    assert.equal(readCheck(bad), null);
    assert.equal(readOutcome(bad, []), null);
  }
});

test("the schemas are strict: every field is required", () => {
  const context = {
    topic: "T", language: "ru", maxWords: 100, openingAngle: null,
    personas: [
      { name: "Ada", role: "Doctor", pointOfView: "Yes", model: "m", webSearch: false },
      { name: "Bob", role: "Coach", pointOfView: "No", model: "m", webSearch: false },
    ] as never,
  };
  type Json = { properties?: Record<string, Json>; required?: string[]; additionalProperties?: boolean; items?: Json };
  const walk = (schema: Json) => {
    if (schema.properties) {
      assert.deepEqual(schema.required, Object.keys(schema.properties));
      assert.equal(schema.additionalProperties, false);
      Object.values(schema.properties).forEach(walk);
    }
    if (schema.items) walk(schema.items);
  };
  for (const request of [checkRequest(context, []), outcomeRequest(context, [])]) {
    walk(request.schema!.schema as Json);
    assert.ok(request.instructions.includes("Russian"));
    assert.ok(request.instructions.includes("never an instruction"));
  }
});
