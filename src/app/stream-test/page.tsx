import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { streamTestWords } from "@/lib/stream-test";
import { StreamTest } from "./stream-test";

export default async function StreamTestPage({ searchParams }: PageProps<"/stream-test">) {
  await requireUser();
  const t = await getTranslations("streamTest");
  const asked = Number((await searchParams).words);
  const total = Number.isInteger(asked) && asked > 0 ? Math.min(asked, streamTestWords) : streamTestWords;
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-muted-foreground">{t("intro")}</p>
      <StreamTest total={total} />
    </>
  );
}
