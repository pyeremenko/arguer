"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { InputChange } from "@/lib/debate/inputs";
import type { DebateView } from "@/lib/debate/view";
import { toPoints } from "@/lib/points";
import { modelName } from "@/lib/openrouter/models";

const labels = {
  topic: "topic", language: "language", maxWords: "maxWords", pauseAfter: "pauseAfter", costLimitUsd: "costLimit",
  name: "name", role: "role", pointOfView: "pointOfView", model: "model", webSearch: "webSearch",
} as const;

/** The switch between versions, and what changed since the version before. */
export function Versions({ view }: { view: DebateView }) {
  const t = useTranslations("debate");
  const form = useTranslations("form");
  const points = useTranslations("points");
  const languageNames = new Intl.DisplayNames(useLocale(), { type: "language" });
  if (view.versionNumbers.length < 2) return null;

  const show = ({ field }: InputChange, value: InputChange["before"]) => {
    if (typeof value === "boolean") return t(value ? "on" : "off");
    if (field === "language") return languageNames.of(String(value)) ?? value;
    if (field === "model") return modelName(String(value));
    return field === "costLimitUsd" ? points("amount", { number: toPoints(Number(value)) }) : value;
  };
  return (
    <div className="grid gap-2 text-sm">
      <nav aria-label={t("versions")} className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1">{t("version")}</span>
        {view.versionNumbers.map((number) => (
          <Link
            key={number}
            href={`/discussions/${view.discussionId}?version=${number}`}
            aria-current={number === view.versionNumber ? "page" : undefined}
            className="min-w-8 rounded-lg border px-2 py-1 text-center tabular-nums aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {number}
          </Link>
        ))}
        <Link
          href={`/discussions/${view.discussionId}/compare?a=${view.versionNumber > 1 ? view.versionNumber - 1 : 1}&b=${view.versionNumber > 1 ? view.versionNumber : 2}`}
          className="ml-1 underline underline-offset-4"
        >
          {t("compare")}
        </Link>
        <span className="ml-auto text-muted-foreground tabular-nums">
          {t("allVersions", { cost: points("amount", { number: toPoints(view.discussionSpentUsd) }) })}
        </span>
      </nav>
      {view.versionNumber > 1 && (view.changes.length === 0 ? (
        <p className="text-muted-foreground">{t("noChanges")}</p>
      ) : (
        <details open>
          <summary className="cursor-pointer text-muted-foreground">{t("changes", { count: view.changes.length })}</summary>
          <ul className="mt-2 grid list-disc gap-1 pl-6">
            {view.changes.map((change) => (
              <li key={`${change.persona}.${change.field}`} className="wrap-anywhere">
                <span className="font-medium">
                  {change.persona !== null && `${form(change.persona === 0 ? "personaA" : "personaB")}, `}
                  {form(labels[change.field])}:
                </span>{" "}
                <del className="text-muted-foreground">{show(change, change.before)}</del>{" "}
                <ins className="no-underline">{show(change, change.after)}</ins>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
