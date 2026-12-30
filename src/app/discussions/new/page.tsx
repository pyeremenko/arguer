import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/db";
import { hasExtras, listPersonas } from "@/lib/debate/extras";
import { defaults } from "@/lib/debate/inputs";
import { requireUser } from "@/lib/session";
import { DiscussionForm } from "./discussion-form";

/** A filled form for the first visit, in the language of the interface. */
async function example() {
  const [t, language] = await Promise.all([getTranslations("example"), getLocale()]);
  const persona = (letter: "A" | "B", i: 0 | 1) => ({
    name: t(`name${letter}`), role: t(`role${letter}`), pointOfView: t(`view${letter}`),
    model: defaults.models[i], webSearch: false,
  });
  return {
    ...defaults, topic: t("topic"), language,
    personas: [persona("A", 0), persona("B", 1)] as [ReturnType<typeof persona>, ReturnType<typeof persona>],
  };
}

export default async function NewDiscussionPage({ searchParams }: PageProps<"/discussions/new">) {
  const user = await requireUser();
  const db = getDb();
  const saved = (await hasExtras(db)) ? await listPersonas(db, user.id) : null;
  const t = await getTranslations("form");
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <DiscussionForm initial={(await searchParams).example ? await example() : undefined} saved={saved} />
    </>
  );
}
