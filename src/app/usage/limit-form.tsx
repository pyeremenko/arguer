import { useTranslations } from "next-intl";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setLimit } from "./actions";

export function LimitForm({ userId, email, limit }: { userId: string; email: string; limit: number | null }) {
  const t = useTranslations("usage");
  const id = useId();
  return (
    <form action={setLimit} className="mt-2 grid gap-1">
      <input type="hidden" name="userId" value={userId} />
      <label htmlFor={id} className="text-muted-foreground"><span aria-hidden>{t("limit")}</span><span className="sr-only">{t("limitFor", { email })}</span></label>
      <span className="flex flex-wrap gap-1.5">
        <Input id={id} name="limit" inputMode="decimal" className="h-8 w-16 min-w-0" defaultValue={limit ?? ""} placeholder={t("noLimit")} />
        <Button type="submit" size="sm" variant="outline" className="h-8">{t("setLimit")}</Button>
      </span>
    </form>
  );
}
