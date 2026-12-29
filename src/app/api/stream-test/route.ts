import type { NextRequest } from "next/server";
import { setTimeout as sleep } from "node:timers/promises";
import { getUser } from "@/lib/session";
import { streamTestWords } from "@/lib/stream-test";

export async function GET(request: NextRequest) {
  if (!(await getUser())) return Response.json({ error: "unauthorized" }, { status: 401 });

  const asked = Number(request.nextUrl.searchParams.get("words"));
  const total = Number.isInteger(asked) && asked > 0 ? Math.min(asked, streamTestWords) : streamTestWords;
  const stop = new AbortController();
  const signal = AbortSignal.any([request.signal, stop.signal]);

  async function* words() {
    const encoder = new TextEncoder();
    for (let i = 1; i <= total; i++) {
      yield encoder.encode(`data: ${i}\n\n`);
      if (i < total) await sleep(1000, undefined, { signal });
    }
  }
  const iterator = words();

  const body = new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        try {
          const { value, done } = await iterator.next();
          if (done) controller.close();
          else controller.enqueue(value);
        } catch {
          // The browser left.
          controller.close();
        }
      },
      cancel: () => stop.abort(),
    },
    { highWaterMark: 0 },
  );

  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      // no-store keeps the CDN out, no-transform stops compression from collecting pieces.
      "Cache-Control": "no-store, no-transform",
    },
  });
}
