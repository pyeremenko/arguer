import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { signIn } from "@/auth";
import { Button } from "@/components/ui/button";
import { getUser } from "@/lib/session";

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  if (await getUser()) redirect("/");
  const t = await getTranslations("signIn");
  const { error } = await searchParams;
  return (
    <div className="mx-auto mt-16 grid w-full max-w-sm gap-6 text-center">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {error === "AccessDenied" ? t("noAccess") : t("failed")}
        </p>
      )}
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/" });
        }}
      >
        <Button type="submit" size="lg" className="w-full">{t("google")}</Button>
      </form>
    </div>
  );
}
