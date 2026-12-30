import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/db";
import { hasExtras, listPersonas } from "@/lib/debate/extras";
import { getDiscussionView } from "@/lib/debate/store";
import { requireUser } from "@/lib/session";
import { DiscussionForm } from "../../new/discussion-form";
import { readVersionNumber } from "../version-number";

export default async function NewVersionPage({ params, searchParams }: PageProps<"/discussions/[id]/new">) {
  const user = await requireUser();
  const { id } = await params;
  const view = await getDiscussionView(getDb(), user.id, id, readVersionNumber((await searchParams).from));
  if (!view) notFound();
  const t = await getTranslations("form");
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("versionTitle")}</h1>
      <p className="text-sm text-muted-foreground">{t("versionHint", { number: view.versionNumber })}</p>
      <DiscussionForm initial={view} discussionId={id} saved={(await hasExtras(getDb())) ? await listPersonas(getDb(), user.id) : null} />
    </>
  );
}
