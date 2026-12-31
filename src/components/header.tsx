import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { signOut } from "@/auth";
import { Button } from "@/components/ui/button";
import { setLocale } from "@/i18n/actions";
import { locales } from "@/i18n/locales";
import { getPerson } from "@/lib/session";
import { ThemeButton } from "./theme-button";

export async function Header() {
  const [t, app, current, user] = await Promise.all([
    getTranslations("header"),
    getTranslations("app"),
    getLocale(),
    getPerson(),
  ]);

  return (
    <header className="border-b print:hidden">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 px-4 py-3">
        <Link href="/" className="mr-auto text-lg font-semibold">{app("name")}</Link>
        <form action={setLocale} aria-label={t("language")} className="flex gap-1">
          {locales.map((locale) => (
            <Button
              key={locale}
              type="submit"
              name="locale"
              value={locale}
              lang={locale}
              variant={locale === current ? "secondary" : "ghost"}
              aria-pressed={locale === current}
            >
              {locale.toUpperCase()}
            </Button>
          ))}
        </form>
        <ThemeButton label={t("theme")} />
        {user && (
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/sign-in" });
            }}
          >
            <Button type="submit" variant="outline" title={user.email}>{t("signOut")}</Button>
          </form>
        )}
      </div>
    </header>
  );
}
