import type { Metadata } from "next";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { getDb } from "@/db";
import { listDiscussions } from "@/lib/debate/store";
import { requireReadablePerson } from "./person";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("usage"))("read") };
}

/** The debates of one person, for the admin. Only links to read them. */
export default async function PersonPage({ params }: PageProps<"/usage/[userId]">) {
  const person = await requireReadablePerson((await params).userId);
  const [t, home, format, discussions] = await Promise.all([
    getTranslations("usage"), getTranslations("home"), getFormatter(), listDiscussions(getDb(), person.id),
  ]);
  return (
    <>
      <p><Link href="/usage" className="underline underline-offset-4">{t("title")}</Link></p>
      <h1 className="text-2xl font-semibold wrap-anywhere">{t("readTitle", { email: person.email })}</h1>
      {discussions.length === 0 ? <p>{t("readNone")}</p> : (
        <ul className="divide-y rounded-xl border">
          {discussions.map(({ id, title, createdAt, status }) => (
            <li key={id} className="grid gap-1 p-4">
              <Link href={`/usage/${person.id}/${id}`} className="font-medium wrap-anywhere hover:underline">{title}</Link>
              <span className="text-sm text-muted-foreground">
                {home(`status.${status}`)} · {format.dateTime(createdAt, { dateStyle: "medium" })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
