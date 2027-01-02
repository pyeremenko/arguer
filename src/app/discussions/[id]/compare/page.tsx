import type { Metadata } from "next";
import { cn } from "cn";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Fragment, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { getDb } from "@/db";
import { inputChanges } from "@/lib/debate/inputs";
import type { OutcomePoint } from "@/lib/debate/moderator";
import { getDiscussionView } from "@/lib/debate/store";
import type { DebateView } from "@/lib/debate/view";
import { toPoints } from "@/lib/points";
import { modelName } from "@/lib/openrouter/models";
import { requireUser } from "@/lib/session";
import { readVersionNumber } from "../version-number";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("compare"))("title") };
}

/** Two versions side by side: inputs, outcome and cost. */
export default async function ComparePage({ params, searchParams }: PageProps<"/discussions/[id]/compare">) {
  const user = await requireUser();
  const [{ id }, { a, b }] = await Promise.all([params, searchParams]);
  const load = (value: typeof a, fallback: number) =>
    getDiscussionView(getDb(), user.id, id, readVersionNumber(value) ?? fallback);
  const [left, right] = await Promise.all([load(a, 1), load(b, 2)]);
  if (!left || !right) notFound();
  const [t, form, debate, outcome, home, amount, locale] = await Promise.all([
    getTranslations("compare"), getTranslations("form"), getTranslations("debate"), getTranslations("outcome"),
    getTranslations("home"), getTranslations("points"), getLocale(),
  ]);
  const languageNames = new Intl.DisplayNames(locale, { type: "language" });
  const changed = new Set(inputChanges(left, right).map((change) => `${change.persona}.${change.field}`));
  const money = (value: number) => amount("amount", { number: toPoints(value) });
  const points = (list?: OutcomePoint[]) =>
    list?.length ? <ul className="list-disc pl-4">{list.map((p, i) => <li key={i}>{p.text}</li>)}</ul> : outcome("none");
  const winner = (view: DebateView) => {
    const result = view.outcomes[0]?.result.moreConvincing;
    if (!result) return t("noOutcome");
    return result.persona === "equal" ? outcome("equal") : view.personas[result.persona === "A" ? 0 : 1].name;
  };
  const likely = (view: DebateView) => {
    const result = view.outcomes[0]?.result;
    return result ? <>{result.likelyOutcome.text} <span className="text-muted-foreground">{outcome(`confidence.${result.confidence}`)}</span></> : t("noOutcome");
  };

  const row = (label: string, value: (view: DebateView) => ReactNode, different = false) => (
    <div className="grid grid-cols-2 gap-x-4 gap-y-1 border-t p-3">
      <dt className="col-span-2 text-sm text-muted-foreground">
        {label}{different && <strong className="ml-2 font-medium text-foreground">{t("different")}</strong>}
      </dt>
      {[left, right].map((view, i) => (
        <dd key={i} className={cn("wrap-anywhere", different && "font-medium")}>{value(view)}</dd>
      ))}
    </div>
  );
  const persona = (i: 0 | 1) => (["name", "role", "pointOfView", "model", "webSearch"] as const).map((field) => (
    <Fragment key={`${i}.${field}`}>
      {row(`${form(i === 0 ? "personaA" : "personaB")}: ${form(field)}`, ({ personas }) => {
        const value = personas[i][field];
        if (typeof value === "boolean") return debate(value ? "on" : "off");
        return field === "model" ? modelName(value) : value;
      }, changed.has(`${i}.${field}`))}
    </Fragment>
  ));
  const pick = (name: "a" | "b", label: string, view: DebateView) => (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <NativeSelect id={name} name={name} defaultValue={view.versionNumber}>
        {view.versionNumbers.map((number) => <option key={number} value={number}>{number}</option>)}
      </NativeSelect>
    </div>
  );
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="wrap-anywhere">
        {left.title}.{" "}
        <Link href={`/discussions/${id}`} className="underline underline-offset-4">{t("back")}</Link>
      </p>
      <form key={`${left.versionNumber}-${right.versionNumber}`} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        {pick("a", t("left"), left)}
        {pick("b", t("right"), right)}
        <Button type="submit" variant="outline" size="lg" className="justify-self-start">{t("show")}</Button>
      </form>
      <section aria-label={t("result")} className="rounded-xl border">
        <div className="grid grid-cols-2 gap-x-4 p-3 font-semibold">
          {[left, right].map((view, i) => (
            <Link key={i} href={`/discussions/${id}?version=${view.versionNumber}`} className="underline underline-offset-4">
              {t("version", { number: view.versionNumber })}
            </Link>
          ))}
        </div>
        <h2 className="border-t bg-muted p-3 font-semibold">{t("result")}</h2>
        <dl>
          {row(outcome("moreConvincing"), winner)}
          {row(outcome("likely"), likely)}
          {row(outcome("agreements"), (view) => points(view.outcomes[0]?.result.agreements))}
          {row(outcome("openPoints"), (view) => points(view.outcomes[0]?.result.openPoints))}
          {row(t("replicas"), (view) => `${view.replicas.filter((r) => r.status === "complete").length}, ${home(`status.${view.status}`)}`)}
          {row(t("cost"), (view) => money(view.spentUsd))}
        </dl>
        <h2 className="border-t bg-muted p-3 font-semibold">{t("inputs")}</h2>
        <dl>
          {row(form("topic"), (view) => view.topic, changed.has("null.topic"))}
          {row(form("language"), (view) => languageNames.of(view.language) ?? view.language, changed.has("null.language"))}
          {persona(0)}
          {persona(1)}
          {row(form("maxWords"), (view) => view.maxWords, changed.has("null.maxWords"))}
          {row(form("pauseAfter"), (view) => view.pauseAfter, changed.has("null.pauseAfter"))}
          {row(form("costLimit"), (view) => money(view.costLimitUsd), changed.has("null.costLimitUsd"))}
        </dl>
      </section>
    </>
  );
}
