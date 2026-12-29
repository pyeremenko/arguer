import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p><Link href="/" className="underline underline-offset-4">{t("home")}</Link></p>
    </>
  );
}
