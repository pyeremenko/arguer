import { useTranslations } from "next-intl";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addPoints } from "./actions";

export function PointsForm({ userId, email }: { userId: string; email: string }) {
  const t = useTranslations("usage");
  const id = useId();
  return (
    <form action={addPoints} className="mt-2 grid gap-1">
      <input type="hidden" name="userId" value={userId} />
      <label htmlFor={id} className="text-muted-foreground"><span aria-hidden>{t("addPoints")}</span><span className="sr-only">{t("addPointsFor", { email })}</span></label>
      <span className="flex flex-wrap gap-1.5">
        {/* Not "decimal": phones then hide the minus. */}
        <Input id={id} name="points" autoComplete="off" className="h-8 w-16 min-w-0" />
        <Button type="submit" size="sm" variant="outline" className="h-8">{t("add")}</Button>
      </span>
    </form>
  );
}
