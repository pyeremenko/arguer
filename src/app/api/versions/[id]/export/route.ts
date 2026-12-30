import { getTranslations } from "next-intl/server";
import { getDb } from "@/db";
import { debateMarkdown } from "@/lib/debate/markdown";
import { getVersionView } from "@/lib/debate/store";
import { getUser } from "@/lib/session";

/** The debate as a Markdown file, in the language of the interface. */
export async function GET(_: Request, { params }: RouteContext<"/api/versions/[id]/export">) {
  const user = await getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const view = await getVersionView(getDb(), user.id, (await params).id);
  if (!view) return Response.json({ error: "not_found" }, { status: 404 });
  return new Response(debateMarkdown(view, await getTranslations()), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="arguer-${view.discussionId.slice(0, 8)}-v${view.versionNumber}.md"`,
      "Cache-Control": "no-store",
    },
  });
}
