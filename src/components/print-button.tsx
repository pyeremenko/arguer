"use client";

import { useTranslations } from "next-intl";
import { Button } from "./ui/button";

/** Every browser can save a page as PDF, with any alphabet. */
export function PrintButton() {
  const t = useTranslations("share");
  return (
    <div className="flex flex-wrap items-center gap-3 print:hidden">
      <Button variant="outline" onClick={() => window.print()}>{t("print")}</Button>
      <span className="text-sm text-muted-foreground">{t("printHint")}</span>
    </div>
  );
}
