import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { getDb } from "@/db";
import { isAdminEmail } from "@/lib/access";
import { hasGrants, listBalancesUsd, startCreditUsd } from "@/lib/debate/balance";
import { listUsage } from "@/lib/debate/store";
import { toPoints } from "@/lib/points";
import { isReadableEmail } from "@/lib/readable";
import { requireUser } from "@/lib/session";
import { AccessForm } from "./access-form";
import { PointsForm } from "./points-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("usage"))("title") };
}

/** Everybody who ever signed in, for the admin, who pays. Shows no topics and no texts. Some people let the admin read their debates. */
export default async function UsagePage() {
  if (!isAdminEmail((await requireUser()).email)) notFound();
  const [t, points, format, rows] = await Promise.all([getTranslations("usage"), getTranslations("points"), getFormatter(), listUsage(getDb())]);
  const allowed = (row: (typeof rows)[number]) => row.hasAccess || isAdminEmail(row.email);
  const [balances, canAdd] = await Promise.all([listBalancesUsd(getDb()), hasGrants(getDb())]);
  const total = (key: "monthUsd" | "totalUsd") => rows.reduce((sum, row) => sum + row[key], 0);
  const money = (value: number) => <td className="p-3 text-right tabular-nums">{format.number(toPoints(value))}</td>;
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("hint")} {canAdd && t("addHint")}</p>
      <p className="text-sm text-muted-foreground">{t("accessHint")}</p>
      <div className="rounded-xl border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th scope="col" className="p-3 font-medium">{t("user")}</th>
              <th scope="col" className="p-3 text-right font-medium">{t("month")}</th>
              <th scope="col" className="p-3 text-right font-medium">{t("total")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b">
                <th scope="row" className="p-3 text-left font-normal wrap-anywhere">
                  {row.email}
                  <span className="block text-muted-foreground">
                    {allowed(row) ? t("access") : <strong className="font-medium text-foreground">{t("noAccess")}</strong>}
                  </span>
                  <span className="block text-muted-foreground">{t("since", { date: format.dateTime(row.createdAt, { dateStyle: "medium" }) })}</span>
                  <span className="block text-muted-foreground">{t("debates", { number: row.discussions })}</span>
                  {isReadableEmail(row.email) && (
                    <Link href={`/usage/${row.id}`} aria-label={t("readFor", { email: row.email })} className="underline underline-offset-4">{t("read")}</Link>
                  )}
                  {!isAdminEmail(row.email) && <AccessForm userId={row.id} email={row.email} allowed={row.hasAccess} />}
                  {allowed(row) && (
                    <>
                      <span className="block tabular-nums">
                        {t("balance", { points: points("amount", { number: toPoints(balances.get(row.id) ?? startCreditUsd) }) })}
                      </span>
                      {canAdd && <PointsForm userId={row.id} email={row.email} />}
                    </>
                  )}
                </th>
                {money(row.monthUsd)}{money(row.totalUsd)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-medium">
              <th scope="row" className="p-3 text-left font-medium">{t("all")}</th>
              {money(total("monthUsd"))}{money(total("totalUsd"))}
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
