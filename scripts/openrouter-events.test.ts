import assert from "node:assert/strict";
import { test } from "node:test";
import { addEvent, emptyAnswer } from "./openrouter-events";

const read = (...events: unknown[]) => {
  const answer = emptyAnswer();
  for (const event of events) addEvent(answer, typeof event === "string" ? event : JSON.stringify(event));
  return answer;
};

test("chat: text, sources and cost", () => {
  const citation = { type: "url_citation", url_citation: { url: "https://a.test", title: "A" } };
  const answer = read(
    { object: "chat.completion.chunk", choices: [{ delta: { content: "Hel" } }] },
    { object: "chat.completion.chunk", choices: [{ delta: { content: "lo", annotations: [citation] } }] },
    { object: "chat.completion.chunk", choices: [{ delta: { content: "" } }], usage: { cost: 0.01, prompt_tokens: 5, completion_tokens: 2 } },
    "[DONE]",
  );
  assert.equal(answer.text, "Hello");
  assert.deepEqual(answer.sources, [{ url: "https://a.test", title: "A" }]);
  assert.deepEqual([answer.cost, answer.inputTokens, answer.outputTokens], [0.01, 5, 2]);
  assert.equal(answer.error, null);
});

test("responses: text once, a repeated source once, and cost", () => {
  const citation = { type: "url_citation", url: "https://a.test", title: "A" };
  const answer = read(
    { type: "response.output_text.delta", delta: "Hi" },
    { type: "response.output_text.annotation.added", annotation: citation },
    {
      type: "response.completed",
      response: {
        output: [{ content: [{ type: "output_text", text: "Hi", annotations: [citation] }] }],
        usage: { cost: 0.02, input_tokens: 7, output_tokens: 1 },
      },
    },
  );
  assert.equal(answer.text, "Hi");
  assert.equal(answer.sources.length, 1);
  assert.equal(answer.cost, 0.02);
});

test("errors in the middle of an answer", () => {
  assert.equal(read({ error: { message: "busy" }, choices: [{ delta: {} }] }).error, "busy");
  assert.equal(read({ type: "response.failed", response: { error: { message: "gone" } } }).error, "gone");
  assert.equal(read("{broken").error, "An event is not JSON");
});

test("an unknown cost is not zero", () => {
  assert.equal(read({ type: "response.output_text.delta", delta: "Hi" }).cost, null);
});
