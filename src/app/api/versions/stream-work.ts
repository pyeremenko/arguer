import { after } from "next/server";
import { getDb } from "@/db";
import type { runStep } from "@/lib/debate/engine";
import { getVersionView } from "@/lib/debate/store";
import type { StepEvent } from "@/lib/debate/view";
import { errorText, log } from "@/lib/log";
import { callModel } from "@/lib/openrouter";
import { getUser } from "@/lib/session";

/** Does one piece of work on a version and sends its events live. "busy" means that another request works on it. */
export async function streamWork(request: Request, params: Promise<{ id: string }>, run: typeof runStep) {
  // Each request can cost money, so another website must not send one with the cookie of the user.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return Response.json({ error: "forbidden" }, { status: 403 });
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const db = getDb();
  const { id: versionId } = await params;
  if (!(await getVersionView(db, user.id, versionId))) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  const encoder = new TextEncoder();
  let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
  const send = (text: string) => controller?.enqueue(encoder.encode(text));
  const emit = (event: StepEvent | { type: "busy" }) => send(`data: ${JSON.stringify(event)}\n\n`);

  const body = new ReadableStream<Uint8Array>({
    start: (c) => { controller = c; },
    // The browser left. The work goes on, so a paid answer is not lost.
    cancel: () => { controller = null; },
  });
  // Models can think for a minute. The comments keep the connection open.
  const keepAlive = setInterval(() => send(": wait\n\n"), 10_000);
  const work = run({ db, callModel, userId: user.id, versionId, emit })
    .then((result) => { if (result === "busy") emit({ type: "busy" }); })
    // The page sees a stream without a last state and asks for it.
    .catch((error: Error) => log("ERROR", `Work failed: ${errorText(error)}`))
    .finally(() => {
      clearInterval(keepAlive);
      controller?.close();
      controller = null;
    });
  after(work);

  return new Response(body, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store, no-transform" },
  });
}
