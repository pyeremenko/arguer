import { getTranslations } from "next-intl/server";
import { GoogleButton } from "@/components/google-button";
import { Band } from "./band";
import { ExampleDebate } from "./example-debate";

/** For a person who does not know Arguer yet. */
export async function Visitor() {
  const [t, signIn] = await Promise.all([getTranslations("landing"), getTranslations("signIn")]);
  const enter = (
    <div className="grid justify-items-start gap-2">
      <GoogleButton className="h-11 px-5 text-base" />
      <p className="text-sm">{signIn("invitation")}</p>
    </div>
  );
  return (
    <>
      <Band look="dawn" className="gap-6 py-16 sm:py-28">
        <h1 className="text-4xl leading-[1.15] font-semibold tracking-tight text-balance sm:text-6xl">
          {t("titleStart")}{" "}
          <span className="box-decoration-clone bg-linear-to-r from-background/80 to-background/80 bg-[length:100%_70%] bg-[position:0_65%] bg-no-repeat px-1.5">{t("titleMark")}</span>
        </h1>
        <p className="max-w-xl text-lg leading-8 text-pretty">{t("intro")}</p>
        {enter}
      </Band>

      <div className="py-12 sm:py-16"><ExampleDebate /></div>

      <Band look="meadow" className="gap-6 py-14 sm:py-20">
        <h2 className="text-2xl font-semibold tracking-tight">{t("how")}</h2>
        <ol className="grid gap-6 sm:grid-cols-3">
          {([1, 2, 3] as const).map((n) => (
            <li key={n} className="grid content-start gap-1 border-t-2 border-foreground pt-3">
              <h3 className="text-lg font-semibold"><span className="mr-2 font-normal tabular-nums">{n}</span>{t(`step${n}`)}</h3>
              <p className="leading-7">{t(`step${n}Text`)}</p>
            </li>
          ))}
        </ol>
      </Band>

      <Band look="night" className="gap-5 py-14 sm:py-20">
        <h2 className="text-2xl font-semibold tracking-tight">{t("promise")}</h2>
        {(["concede", "check", "decide"] as const).map((key) => (
          <p key={key} className="max-w-xl text-lg leading-8"><strong className="font-semibold">{t(key)}</strong> {t(`${key}Text`)}</p>
        ))}
        <div className="mt-3">{enter}</div>
      </Band>
    </>
  );
}
