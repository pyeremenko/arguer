import { getTranslations } from "next-intl/server";
import { GoogleButton } from "@/components/google-button";
import { Band } from "./band";

/** For a person who signed in with Google but is not on the list. */
export async function NoAccess({ email }: { email: string }) {
  const t = await getTranslations("signIn");
  return (
    <Band look="dawn" className="gap-6 py-16 sm:py-28">
      <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">{t("invitation")}</h1>
      <p className="max-w-xl text-lg leading-8 wrap-anywhere">{t("noAccess", { email })}</p>
      <div><GoogleButton className="h-11 px-5 text-base" label={t("another")} /></div>
    </Band>
  );
}
