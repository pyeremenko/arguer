import { useTranslations } from "next-intl";
import { ModelText } from "@/components/model-text";
import { modelName } from "@/lib/openrouter/models";
import { ReplicaLinks, type AssessedView } from "./outcome";
import { Sources } from "./sources";

/** The newest check is open, the older ones are folded. */
export function ClaimChecks({ view }: { view: AssessedView }) {
  const t = useTranslations("claims");
  const stale = useTranslations("outcome");
  if (view.claimChecks.length === 0) return null;
  const known = view.replicas.map((replica) => replica.number);
  return (
    <section aria-label={t("title")} className="grid gap-3">
      {view.claimChecks.map((check, i) => (
        <details key={check.id} open={i === 0} className="rounded-xl border p-4">
          <summary className="cursor-pointer font-semibold">
            {t("after", { number: check.lastReplicaNumber })}
            {check.outdated && <span className="ml-2 text-sm font-normal text-destructive">{stale("outdated")}</span>}
          </summary>
          <div className="mt-3 grid gap-4 wrap-anywhere">
            <p className="text-sm text-muted-foreground">{t("opinion", { model: modelName(check.model) })}</p>
            {check.result.claims.length === 0 && <p>{t("nothing")}</p>}
            <ol className="grid gap-4">
              {check.result.claims.map((claim, n) => (
                <li key={n} className="grid gap-1.5 border-t pt-4 first:border-t-0 first:pt-0">
                  <p className="font-medium">{claim.text}<ReplicaLinks numbers={claim.replicas} known={known} /></p>
                  <p><strong className="rounded-md border px-1.5 py-0.5 text-sm font-medium">{t(`verdict.${claim.verdict}`)}</strong></p>
                  {claim.explanation && <ModelText>{claim.explanation}</ModelText>}
                  {claim.sources.length > 0 && <div className="text-sm"><Sources sources={claim.sources} /></div>}
                </li>
              ))}
            </ol>
          </div>
        </details>
      ))}
    </section>
  );
}
