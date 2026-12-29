import assert from "node:assert/strict";
import { test } from "node:test";
import { readEvents } from "./sse";

async function read(...pieces: (string | Uint8Array)[]) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const piece of pieces) controller.enqueue(typeof piece === "string" ? encoder.encode(piece) : piece);
      controller.close();
    },
  });
  return Array.fromAsync(readEvents(body));
}

test("joins events that are cut at any place", async () => {
  assert.deepEqual(await read("da", "ta: a\n", "\ndata: b\n\n"), ["a", "b"]);
  assert.deepEqual(await read("data: a\r", "\n\r\ndata: b\r\n\r", "\n"), ["a", "b"]);
});

test("skips comments and other fields, joins data lines", async () => {
  assert.deepEqual(await read(": OPENROUTER PROCESSING\n\nevent: x\ndata: a\ndata:b\n\n"), ["a\nb"]);
});

test("keeps a letter that is cut in the middle", async () => {
  const bytes = new TextEncoder().encode("data: Да\n\n");
  assert.deepEqual(await read(bytes.slice(0, 7), bytes.slice(7)), ["Да"]);
});

test("gives the last event without an empty line", async () => {
  assert.deepEqual(await read("data: a"), ["a"]);
});
