import { getDb } from "@/db";
import { getVersionView } from "@/lib/debate/store";
import { getUser } from "@/lib/session";

export async function GET(_: Request, { params }: RouteContext<"/api/versions/[id]">) {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const view = await getVersionView(getDb(), user.id, (await params).id);
  if (!view) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json(view, { headers: { "Cache-Control": "no-store" } });
}
