import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { getDiscussionView } from "@/lib/debate/store";
import { requireUser } from "@/lib/session";
import { Debate } from "./debate";

const load = cache(async (id: string) => getDiscussionView(getDb(), (await requireUser()).id, id));

export async function generateMetadata({ params }: PageProps<"/discussions/[id]">): Promise<Metadata> {
  return { title: (await load((await params).id))?.title };
}

export default async function DiscussionPage({ params }: PageProps<"/discussions/[id]">) {
  const view = await load((await params).id);
  if (!view) notFound();
  return <Debate key={view.versionId} initial={view} />;
}
