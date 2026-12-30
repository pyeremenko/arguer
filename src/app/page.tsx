import { cn } from "cn";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DiscussionItem } from "@/components/discussion-item";
import { buttonVariants } from "@/components/ui/button";
import { getDb } from "@/db";
import { isOwnerEmail } from "@/lib/access";
import { listDiscussions } from "@/lib/debate/store";
import { requireUser } from "@/lib/session";

export default async function HomePage() {
  const user = await requireUser();
  const [t, discussions] = await Promise.all([getTranslations("home"), listDiscussions(getDb(), user.id)]);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <Link href="/discussions/new" className={buttonVariants({ size: "lg" })}>{t("new")}</Link>
      </div>
      {discussions.length === 0 ? (
        <div className="grid justify-items-start gap-4 rounded-xl border p-5">
          <h2 className="font-semibold">{t("empty")}</h2>
          <p>{t("intro")}</p>
          <Link href="/discussions/new?example=1" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>{t("example")}</Link>
        </div>
      ) : (
        <ul className="divide-y rounded-xl border">
          {discussions.map((discussion) => <DiscussionItem key={discussion.id} {...discussion} />)}
        </ul>
      )}
      <p className="flex flex-wrap gap-4 text-sm">
        {isOwnerEmail(user.email) && (
          <Link href="/usage" className="text-muted-foreground underline underline-offset-4">{t("usage")}</Link>
        )}
        <Link href="/stream-test" className="text-muted-foreground underline underline-offset-4">{t("streamTest")}</Link>
      </p>
    </>
  );
}
