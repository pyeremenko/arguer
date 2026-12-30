import { getDb } from "@/db";
import { runClaims } from "@/lib/debate/engine";
import { hasExtras } from "@/lib/debate/extras";
import { getUser } from "@/lib/session";
import { streamWork } from "../../stream-work";

/** Checks the main claims of the debate on the web. */
export async function POST(request: Request, { params }: RouteContext<"/api/versions/[id]/claims">) {
  if ((await getUser()) && !(await hasExtras(getDb()))) return Response.json({ error: "not_found" }, { status: 404 });
  return streamWork(request, params, runClaims);
}
