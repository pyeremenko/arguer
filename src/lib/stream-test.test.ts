import assert from "node:assert/strict";
import { test } from "node:test";
import { judgeStream } from "./stream-test";

const every = (ms: number, count: number) => Array.from({ length: count }, (_, i) => i * ms);

test("one word each second is live", () => {
  assert.deepEqual(judgeStream(every(1000, 120), 120), { kind: "live", longest: 1 });
});

test("all words at the end are buffered", () => {
  assert.equal(judgeStream(every(1, 120), 120).kind, "buffered");
});

test("groups of ten words are buffered", () => {
  const groups = Array.from({ length: 120 }, (_, i) => Math.floor(i / 10) * 10_000 + (i % 10));
  assert.equal(judgeStream(groups, 120).kind, "buffered");
});

test("missing words are an interruption", () => {
  assert.deepEqual(judgeStream(every(1000, 60), 120), { kind: "interrupted", count: 60 });
});
