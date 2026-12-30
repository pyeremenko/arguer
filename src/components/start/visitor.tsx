import { getTranslations } from "next-intl/server";
import { GoogleButton } from "@/components/google-button";
import { ExampleDebate } from "./example-debate";

/** For a person who does not know Arguer yet. */
export async function Visitor() {
  const [t, signIn] = await Promise.all([getTranslations("landing"), getTranslations("signIn")]);
  const enter = (
    <div className="grid justify-items-start gap-2">
      <GoogleButton className="h-11 px-5 text-base" />
      <p className="text-sm text-muted-foreground">{signIn("invitation")}</p>
    </div>
  );
  return (
    <div className="grid gap-16 py-4 sm:gap-20 sm:py-10">
      <section className="grid gap-6">
        <h1 className="text-4xl leading-[1.15] font-semibold tracking-tight text-balance sm:text-6xl">
          {t("titleStart")}{" "}
          {/* The two colours of the personas run into each other: this is what the product is about. */}
          <span className="box-decoration-clone bg-linear-to-r from-sky-200 to-amber-200 bg-[length:100%_70%] bg-[position:0_65%] bg-no-repeat px-1.5 dark:from-sky-800 dark:to-amber-800">{t("titleMark")}</span>
        </h1>
        <p className="max-w-xl text-lg leading-8 text-pretty text-muted-foreground">{t("intro")}</p>
        {enter}
      </section>

      <ExampleDebate />

      <section className="grid gap-6">
        <h2 className="text-2xl font-semibold tracking-tight">{t("how")}</h2>
        <ol className="grid gap-6 sm:grid-cols-3">
          {([1, 2, 3] as const).map((n) => (
            <li key={n} className="grid content-start gap-1 border-t-2 border-foreground pt-3">
              <h3 className="text-lg font-semibold"><span className="mr-2 text-muted-foreground tabular-nums">{n}</span>{t(`step${n}`)}</h3>
              <p className="leading-7">{t(`step${n}Text`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-5">
        <h2 className="text-2xl font-semibold tracking-tight">{t("promise")}</h2>
        {(["concede", "check", "decide"] as const).map((key) => (
          <p key={key} className="max-w-xl text-lg leading-8"><strong className="font-semibold">{t(key)}</strong> {t(`${key}Text`)}</p>
        ))}
        <div className="mt-3">{enter}</div>
      </section>
    </div>
  );
}
