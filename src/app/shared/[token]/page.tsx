import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache } from "react";
import { PrintButton } from "@/components/print-button";
import { Transcript } from "@/components/transcript";
import { getDb } from "@/db";
import { getSharedView } from "@/lib/debate/extras";

const load = cache((token: string) => getSharedView(getDb(), token));

export async function generateMetadata({ params }: PageProps<"/shared/[token]">): Promise<Metadata> {
  // The title of the discussion is private. The topic is on the page.
  return { title: (await load((await params).token))?.topic.slice(0, 120) };
}

/** Open for everybody with the link, without sign-in. */
export default async function SharedPage({ params }: PageProps<"/shared/[token]">) {
  const view = await load((await params).token);
  if (!view) notFound();
  const t = await getTranslations("share");
  return (
    <>
      <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
        {t("shared")}
        <Link href="/" className="underline underline-offset-4 print:hidden">{t("tryArguer")}</Link>
      </p>
      <PrintButton />
      <Transcript view={view} />
    </>
  );
}
