import { getTranslations } from "next-intl/server";
import { signIn } from "@/auth";
import { Button } from "./ui/button";

export async function GoogleButton({ className }: { className?: string }) {
  const t = await getTranslations("signIn");
  return (
    <form
      action={async () => {
        "use server";
        await signIn("google", { redirectTo: "/" });
      }}
    >
      <Button type="submit" size="lg" className={className}>{t("google")}</Button>
    </form>
  );
}
