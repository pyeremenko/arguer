import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";

export default async function HomePage() {
  await requireUser();
  const t = await getTranslations("home");
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-muted-foreground">{t("empty")}</p>
      <p>
        <Link href="/stream-test" className="underline underline-offset-4">{t("streamTest")}</Link>
      </p>
    </>
  );
}
