import { after } from "next/server";
import { getDb } from "@/db";
import { runStep } from "@/lib/debate/engine";
import { getVersionView } from "@/lib/debate/store";
import type { StepEvent } from "@/lib/debate/view";
import { callModel } from "@/lib/openrouter";
import { getUser } from "@/lib/session";

/** Makes the next replica and sends it live. "busy" means that another request does it now. */
export async function POST(_: Request, { params }: RouteContext<"/api/versions/[id]/next">) {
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
    // The browser left. The work goes on, so a paid replica is not lost.
    cancel: () => { controller = null; },
  });
  // Models can think for a minute. The comments keep the connection open.
  const keepAlive = setInterval(() => send(": wait\n\n"), 10_000);
  const work = runStep({ db, callModel, userId: user.id, versionId, emit })
    .then((result) => { if (result === "busy") emit({ type: "busy" }); })
    // The page sees a stream without a last state and asks for it.
    .catch((error: Error) => console.error("Step failed:", error.message))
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
