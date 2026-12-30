import { cn } from "cn";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Band } from "./band";

/** For a signed-in user without debates. The pictures look like the real controls. */
export async function Lesson() {
  const [t, example, debate, outcome, home, landing] = await Promise.all([
    getTranslations("lesson"), getTranslations("example"), getTranslations("debate"), getTranslations("outcome"),
    getTranslations("home"), getTranslations("landing"),
  ]);
  const chip = "rounded-lg border bg-background px-2.5 py-1";
  const pictures: Record<1 | 2 | 3, ReactNode> = {
    1: (
      <>
        <span className={chip}>{example("topic")}</span>
        <span className="flex flex-wrap gap-2">
          <span className="rounded-lg border bg-sky-50 px-2.5 py-1 dark:bg-sky-950/40">{example("nameA")}, {example("roleA")}</span>
          <span className="rounded-lg border bg-amber-50 px-2.5 py-1 dark:bg-amber-950/30">{example("nameB")}, {example("roleB")}</span>
        </span>
      </>
    ),
    2: (
      <>
        <span className={cn(chip, "border-l-4")}><span className="font-semibold">{debate("you")}</span> {t("comment")}</span>
        <span className="flex flex-wrap gap-2">
          <span className="rounded-lg bg-primary px-2.5 py-1 text-primary-foreground">{debate("continue")}</span>
          <span className={chip}>{debate("edit")}</span>
          <span className={chip}>{debate("stop")}</span>
        </span>
      </>
    ),
    3: (
      <span className={chip}><span className="block font-semibold">{outcome("moreConvincing")}</span>{landing("convincing")}</span>
    ),
  };
  return (
    <>
      <Band look="dawn" className="gap-3 py-12 sm:py-16">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{t("title")}</h1>
        <p className="max-w-xl text-lg leading-8">{t("intro")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href="/discussions/new?example=1" className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-base")}>{home("example")}</Link>
          <Link href="/discussions/new" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-11 px-5 text-base")}>{t("own")}</Link>
        </div>
        <p className="text-sm">{t("cost")}</p>
      </Band>
      <ol className="grid gap-8 py-6 *:first:border-t-0">
        {([1, 2, 3] as const).map((n) => (
          <li key={n} className="grid gap-4 border-t pt-6 sm:grid-cols-2">
            <div className="grid content-start gap-1">
              <h2 className="text-lg font-semibold"><span className="mr-2 text-muted-foreground tabular-nums">{n}</span>{t(`step${n}`)}</h2>
              <p className="leading-7">{t(`step${n}Text`)}</p>
            </div>
            <div aria-hidden className="grid content-center justify-items-start gap-2 rounded-xl bg-muted p-4 text-sm">{pictures[n]}</div>
          </li>
        ))}
      </ol>
    </>
  );
}
