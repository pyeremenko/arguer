import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache } from "react";
import { readVersionNumber } from "@/app/discussions/[id]/version-number";
import { PrintButton } from "@/components/print-button";
import { Transcript } from "@/components/transcript";
import { getDb } from "@/db";
import { getDiscussionView } from "@/lib/debate/store";
import { requireReadablePerson } from "../person";

type Props = PageProps<"/usage/[userId]/[id]">;
const load = cache(async (userId: string, id: string, version?: number) =>
  getDiscussionView(getDb(), (await requireReadablePerson(userId)).id, id, version));
const loadFor = async ({ params, searchParams }: Props) => {
  const { userId, id } = await params;
  return load(userId, id, readVersionNumber((await searchParams).version));
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await loadFor(props))?.title };
}

/** The print version of a debate of another person. The admin can read it and change nothing. */
export default async function ReadPage(props: Props) {
  const view = await loadFor(props);
  if (!view) notFound();
  const { userId } = await props.params;
  const [t, debate] = await Promise.all([getTranslations("usage"), getTranslations("debate")]);
  return (
    <>
      <p className="print:hidden">
        <Link href={`/usage/${userId}`} className="underline underline-offset-4">{t("readBack")}</Link>
      </p>
      {view.versionNumbers.length > 1 && (
        <nav aria-label={debate("versions")} className="flex flex-wrap items-center gap-1.5 text-sm print:hidden">
          <span className="mr-1">{debate("version")}</span>
          {view.versionNumbers.map((number) => (
            <Link
              key={number}
              href={`/usage/${userId}/${view.discussionId}?version=${number}`}
              aria-current={number === view.versionNumber ? "page" : undefined}
              className="min-w-8 rounded-lg border px-2 py-1 text-center tabular-nums aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
            >
              {number}
            </Link>
          ))}
        </nav>
      )}
      <PrintButton />
      <Transcript view={view} />
    </>
  );
}
