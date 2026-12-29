import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { DiscussionForm } from "./discussion-form";

export default async function NewDiscussionPage() {
  await requireUser();
  const t = await getTranslations("form");
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <DiscussionForm />
    </>
  );
}
