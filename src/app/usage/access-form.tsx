import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { changeAccess } from "./actions";

export function AccessForm({ userId, email, allowed }: { userId: string; email: string; allowed: boolean }) {
  const t = useTranslations("usage");
  return (
    <form action={changeAccess} className="my-2">
      <input type="hidden" name="userId" value={userId} />
      <Button type="submit" name="allow" value={allowed ? "no" : "yes"} size="sm" variant={allowed ? "outline" : "default"} className="h-8"
        aria-label={t(allowed ? "removeFor" : "allowFor", { email })}>
        {t(allowed ? "remove" : "allow")}
      </Button>
    </form>
  );
}
