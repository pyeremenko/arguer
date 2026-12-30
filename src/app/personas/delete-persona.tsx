"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useReturnFocus } from "@/lib/use-return-focus";
import { deletePersona } from "../discussions/actions";

export function DeletePersona({ id, name }: { id: string; name: string }) {
  const t = useTranslations("home");
  const item = useTranslations("personas");
  const [asking, setAsking] = useState(false);
  const button = useReturnFocus<HTMLButtonElement>(asking);
  const [pending, startTransition] = useTransition();
  if (!asking) {
    return <Button ref={button} size="sm" variant="ghost" aria-label={item("deleteItem", { name })} onClick={() => setAsking(true)}>{t("delete")}</Button>;
  }
  return (
    <span className="flex flex-wrap items-center gap-1">
      <span className="text-foreground">{t("deleteQuestion")}</span>
      <Button autoFocus size="sm" variant="destructive" disabled={pending} onClick={() => startTransition(() => deletePersona(id))}>{t("deleteYes")}</Button>
      <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>{t("cancel")}</Button>
    </span>
  );
}
