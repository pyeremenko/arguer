import assert from "node:assert/strict";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { createClient, requestBody } from "./client";
import { highestCostUsd } from "./cost";
import { ModelError, type CallModel, type ModelRequest } from "./types";

const request: ModelRequest = {
  model: "openai/gpt-6.2-sol", instructions: "Be brief", input: [{ role: "user", content: "Hi" }], maxOutputTokens: 1000,
};
let respond: (response: ServerResponse) => void;
let call: CallModel;
const server = createServer((_, response) => respond(response));

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  call = createClient("key", `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
});
after(() => { server.closeAllConnections(); server.close(); });

const events = (...list: object[]) => (response: ServerResponse) => {
  response.writeHead(200, { "Content-Type": "text/event-stream" });
  response.write(": OPENROUTER PROCESSING\n\n");
  for (const event of list) response.write(`data: ${JSON.stringify(event)}\n\n`);
  response.end();
};
const text = (delta: string) => ({ type: "response.output_text.delta", delta });
const usage = { cost: 0.0123, input_tokens: 10, output_tokens: 20 };
const completed = { type: "response.completed", response: { usage } };
const source = (url: string) => ({
  type: "response.output_text.annotation.added", annotation: { type: "url_citation", url, title: "T" },
});

async function failure(timeoutMs = 5000) {
  try {
    await call(request, { timeoutMs });
  } catch (error) {
    assert.ok(error instanceof ModelError);
    return error;
  }
  assert.fail("The call must fail");
}

test("a good answer: live text, safe sources once, cost", async () => {
  respond = events(
    text("Hel"), text("lo"), source("https://a.test/x"), source("https://a.test/x"), source("javascript:alert(1)"),
    { type: "response.output_item.done", item: { type: "openrouter:web_search" } }, completed,
  );
  const pieces: string[] = [];
  const answer = await call(request, { timeoutMs: 5000, onText: (piece) => pieces.push(piece) });
  assert.deepEqual(pieces, ["Hel", "lo"]);
  assert.deepEqual(answer, {
    text: "Hello", sources: [{ url: "https://a.test/x", title: "T" }],
    inputTokens: 10, outputTokens: 20, searches: 1, costUsd: 0.0123,
  });
});

test("a refused request is free and has the right kind", async () => {
  for (const [status, kind] of [[402, "no_credit"], [404, "unavailable"], [429, "busy"], [503, "busy"], [400, "failed"]] as const) {
    respond = (response) => response.writeHead(status).end("{}");
    const error = await failure();
    assert.equal(error.kind, kind);
    assert.equal(error.partial.costUsd, 0);
  }
});

test("an error in the middle keeps the text, and the cost is unknown", async () => {
  respond = events(text("Half"), { type: "response.failed", response: { error: { code: "rate_limit_exceeded", message: "x" } } });
  const error = await failure();
  assert.equal(error.kind, "busy");
  assert.equal(error.partial.text, "Half");
  assert.equal(error.partial.costUsd, null);
});

test("a cut or empty answer fails with its real cost", async () => {
  respond = events(text("Half"), { type: "response.incomplete", response: { usage, incomplete_details: { reason: "max_output_tokens" } } });
  assert.deepEqual([(await failure()).kind, (await failure()).partial.costUsd], ["cut", 0.0123]);
  respond = events(completed);
  assert.equal((await failure()).kind, "cut");
});

test("a stream without an end, and a broken connection", async () => {
  respond = events(text("Half"));
  assert.equal((await failure()).kind, "failed");
  respond = (response) => { response.writeHead(200); response.write("data: "); setTimeout(() => response.destroy(), 20); };
  assert.equal((await failure()).kind, "failed");
});

test("a silent model runs into the time limit", async () => {
  respond = (response) => { response.writeHead(200); response.write(": wait\n\n"); };
  assert.equal((await failure(100)).kind, "timeout");
});

test("the request limits price, output and search", () => {
  const body = requestBody({ ...request, webSearch: true });
  assert.deepEqual(body.provider, { max_price: { prompt: "2", completion: "10" } });
  assert.equal(body.max_output_tokens, 1000);
  assert.equal(body.max_tool_calls, 1);
  const { max_uses, max_results, max_characters } = body.tools![0].parameters;
  assert.deepEqual([max_uses, max_results, max_characters], [1, 3, 2000]);
  assert.equal(requestBody(request).tools, undefined);
});

test("the highest cost grows with text, output and search", () => {
  const base = highestCostUsd(request);
  // 1,000 output tokens at $10 are $0.01.
  assert.ok(base > 0.01 && base < 0.012, String(base));
  assert.ok(highestCostUsd({ ...request, input: [{ role: "user", content: "x".repeat(10_000) }] }) >= base + 0.0099);
  assert.ok(highestCostUsd({ ...request, webSearch: true }) > base + 0.02);
});
