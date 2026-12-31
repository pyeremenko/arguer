import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { DiscussionItem } from "@/components/discussion-item";
import { Band } from "@/components/start/band";
import { Lesson } from "@/components/start/lesson";
import { NoAccess } from "@/components/start/no-access";
import { Visitor } from "@/components/start/visitor";
import { buttonVariants } from "@/components/ui/button";
import { getDb } from "@/db";
import { isAdminEmail } from "@/lib/access";
import { getMonthlyLimit, hasExtras } from "@/lib/debate/extras";
import { listDiscussions, monthSpentUsd } from "@/lib/debate/store";
import { usd } from "@/lib/format";
import { getPerson, getUser, type CurrentUser } from "@/lib/session";

/** One address, four looks: a visitor, a person without access, a user without debates, and a user with debates. */
export default async function StartPage() {
  const user = await getUser();
  if (!user) {
    const person = await getPerson();
    return person ? <NoAccess email={person.email} /> : <Visitor />;
  }
  const discussions = await listDiscussions(getDb(), user.id);
  return (
    <>
      {discussions.length === 0 ? <Lesson /> : <Discussions discussions={discussions} />}
      <Footer user={user} />
    </>
  );
}

async function Discussions({ discussions }: { discussions: Awaited<ReturnType<typeof listDiscussions>> }) {
  const [t, extras] = await Promise.all([getTranslations("home"), hasExtras(getDb())]);
  const tips = ["comment", "edit", "version", ...(extras ? (["claims", "suggest", "share"] as const) : [])] as const;
  return (
    <>
      <Band look="dawn" className="py-8 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">{t("title")}</h1>
          <Link href="/discussions/new" className={buttonVariants({ size: "lg" })}>{t("new")}</Link>
        </div>
      </Band>
      <ul className="divide-y rounded-xl border">
        {discussions.map((discussion) => <DiscussionItem key={discussion.id} {...discussion} />)}
      </ul>
      {/* The next debate brings the next tip. */}
      <p className="border-l-2 pl-3 text-sm"><strong className="font-medium">{t("tips.title")}:</strong> {t(`tips.${tips[(discussions.length - 1) % tips.length]}`)}</p>
    </>
  );
}

async function Footer({ user }: { user: CurrentUser }) {
  const db = getDb();
  const [t, format, extras, limit] = await Promise.all([
    getTranslations("home"), getFormatter(), hasExtras(db), getMonthlyLimit(db, user),
  ]);
  const link = "text-muted-foreground underline underline-offset-4";
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
      {extras && <Link href="/personas" className={link}>{t("personas")}</Link>}
      {isAdminEmail(user.email) && <Link href="/usage" className={link}>{t("usage")}</Link>}
      <Link href="/stream-test" className={link}>{t("streamTest")}</Link>
      {limit !== null && (
        <span className="text-muted-foreground tabular-nums">
          {t("month", { spent: format.number(await monthSpentUsd(db, user.id), usd), limit: format.number(limit, usd) })}
        </span>
      )}
    </p>
  );
}
