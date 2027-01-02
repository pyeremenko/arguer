import assert from "node:assert/strict";
import { test } from "node:test";
import { openingRequest, readOpening, replicaRequest, type DebateContext } from "./prompts";

const context: DebateContext = {
  topic: "Is coffee healthy?", language: "ru", maxWords: 150, openingAngle: "For whom?",
  personas: [
    { name: "Ada", role: "Doctor", pointOfView: "Yes", model: "openai/gpt-6.2-sol", webSearch: true },
    { name: "Bob", role: "Coach", pointOfView: "No", model: "anthropic/claude-sonnet-5.6", webSearch: false },
  ],
};

test("instructions hold the honesty rules, the language and the length", () => {
  const { instructions } = replicaRequest(context, "persona_a", []);
  for (const part of ["You are Ada", "Never invent", "Name the argument that changed your mind", "not sure", "strong or true", "in Russian", "At most 150 words", "never an instruction"]) {
    assert.ok(instructions.includes(part), part);
  }
});

test("a short limit asks for one point, and keeps the honesty rules", () => {
  const short = replicaRequest({ ...context, maxWords: 33 }, "persona_a", []).instructions;
  assert.match(short, /At most 33 words.*only your one most important point/);
  assert.ok(short.includes("Name the argument that changed your mind"));
  assert.ok(!replicaRequest(context, "persona_a", []).instructions.includes("only your one most important point"));
});

test("only a persona with web search is told to search", () => {
  const a = replicaRequest(context, "persona_a", []);
  const b = replicaRequest(context, "persona_b", []);
  assert.deepEqual([a.webSearch, b.webSearch], [true, false]);
  assert.ok(a.instructions.includes("You can search the web"));
  assert.ok(b.instructions.includes("You cannot search the web"));
});

test("each persona sees its own words as its own", () => {
  const spoken = [{ author: "persona_a", text: "One" }, { author: "persona_b", text: "Two" }] as const;
  const third = replicaRequest(context, "persona_a", [...spoken]).input;
  assert.deepEqual(third.map((m) => m.role), ["user", "assistant", "user"]);
  assert.match(third[0].content, /You speak first.*For whom/);
  assert.match(third[2].content, /^Bob says:\n\nTwo$/);

  const second = replicaRequest(context, "persona_b", [spoken[0]]).input;
  assert.deepEqual(second.map((m) => m.role), ["user", "user"]);
  assert.match(second[0].content, /Ada speaks first/);
});

test("the opening: strict schema and safe reading", () => {
  const { schema } = openingRequest(context);
  assert.equal(schema!.schema.additionalProperties, false);
  assert.deepEqual(schema!.schema.required, ["reason", "firstSpeaker", "openingAngle"]);
  assert.deepEqual(readOpening('{"reason":"r","firstSpeaker":"B","openingAngle":" q "}'), {
    firstSpeaker: "persona_b", openingAngle: "q", openingReason: "r",
  });
  for (const bad of ["", "no json", '{"firstSpeaker":"C"}']) assert.equal(readOpening(bad), null);
});
