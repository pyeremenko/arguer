import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache } from "react";
import { PrintButton } from "@/components/print-button";
import { Transcript } from "@/components/transcript";
import { getDb } from "@/db";
import { getDiscussionView } from "@/lib/debate/store";
import { requireUser } from "@/lib/session";
import { readVersionNumber } from "../version-number";

type Props = PageProps<"/discussions/[id]/print">;
const load = cache(async (id: string, version?: number) => getDiscussionView(getDb(), (await requireUser()).id, id, version));
const loadFor = async ({ params, searchParams }: Props) =>
  load((await params).id, readVersionNumber((await searchParams).version));

/** The browser uses the title as the name of the PDF. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await loadFor(props))?.title };
}

export default async function PrintPage(props: Props) {
  const view = await loadFor(props);
  if (!view) notFound();
  const t = await getTranslations("compare");
  return (
    <>
      <p className="print:hidden">
        <Link href={`/discussions/${view.discussionId}?version=${view.versionNumber}`} className="underline underline-offset-4">{t("back")}</Link>
      </p>
      <PrintButton />
      <Transcript view={view} />
    </>
  );
}
