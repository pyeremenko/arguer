import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { getShare, hasExtras } from "@/lib/debate/extras";
import { getDiscussionView } from "@/lib/debate/store";
import { requireUser } from "@/lib/session";
import { Debate } from "./debate";
import { readVersionNumber } from "./version-number";

type Props = PageProps<"/discussions/[id]">;

const load = cache(async (id: string, version?: number) =>
  getDiscussionView(getDb(), (await requireUser()).id, id, version));
const loadFor = async ({ params, searchParams }: Props) =>
  load((await params).id, readVersionNumber((await searchParams).version));

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await loadFor(props))?.title };
}

export default async function DiscussionPage(props: Props) {
  const view = await loadFor(props);
  if (!view) notFound();
  const db = getDb();
  const extras = (await hasExtras(db))
    ? { shareToken: await getShare(db, (await requireUser()).id, view.versionId) }
    : null;
  return <Debate key={view.versionId} initial={view} extras={extras} />;
}
