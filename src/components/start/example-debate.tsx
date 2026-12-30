"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { bubble } from "@/app/discussions/[id]/bubble";
import { Button } from "@/components/ui/button";

const appear = "motion-safe:transition motion-safe:duration-500 motion-safe:starting:translate-y-3 motion-safe:starting:opacity-0";

/** Fixed text, not a real debate. The visitor opens the turning point. */
export function ExampleDebate() {
  const t = useTranslations("landing");
  const example = useTranslations("example");
  const outcome = useTranslations("outcome");
  const [open, setOpen] = useState(false);
  const turn = useRef<HTMLLIElement>(null);
  // The pressed button disappears, so the focus goes to the new text.
  useEffect(() => { if (open) turn.current?.focus(); }, [open]);

  const says = (letter: "A" | "B") => (
    <h3 className="font-semibold">{example(`name${letter}`)} <span className="font-normal text-muted-foreground">{example(`role${letter}`)}</span></h3>
  );
  return (
    <section aria-label={t("example")} className="grid gap-4">
      <p className="text-sm text-muted-foreground">{t("example")}</p>
      <h2 className="text-2xl font-semibold tracking-tight text-balance">{t("topic")}</h2>
      <ol className="grid gap-4 leading-7">
        <li className={bubble.persona_a}>{says("A")}<p>{t("line1")}</p></li>
        <li className={bubble.persona_b}>{says("B")}<p>{t("line2")}</p></li>
        {open && (
          <>
            <li ref={turn} tabIndex={-1} className={cn(bubble.persona_a, appear, "outline-none")}>{says("A")}<p>{t("line3")}</p></li>
            <li className={cn(bubble.persona_b, appear, "motion-safe:delay-500")}>
              {says("B")}
              <p><mark className="rounded-sm bg-amber-200 px-1 font-semibold text-foreground dark:bg-amber-800">{t("line4Mark")}</mark> {t("line4")}</p>
            </li>
          </>
        )}
      </ol>
      {open ? (
        <dl className={cn("grid gap-1 rounded-xl border p-4 leading-7", appear, "motion-safe:delay-1000")}>
          <dt className="font-medium">{outcome("moreConvincing")}</dt><dd>{t("convincing")}</dd>
          <dt className="mt-2 font-medium">{outcome("openPoints")}</dt><dd>{t("openPoint")}</dd>
        </dl>
      ) : (
        <Button variant="outline" size="lg" className="h-11 justify-self-center px-5 text-base" onClick={() => setOpen(true)}>{t("reveal")}</Button>
      )}
    </section>
  );
}
