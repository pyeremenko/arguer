import { useTranslations } from "next-intl";
import type { OutcomePoint } from "@/lib/debate/moderator";
import type { DebateView, OutcomeView, ReplicaView } from "@/lib/debate/view";
import { modelName } from "@/lib/openrouter/models";

/** Links to the replicas that a text relies on. A removed replica is only a number. */
export function ReplicaLinks({ numbers, known }: { numbers: number[]; known: number[] }) {
  const t = useTranslations("outcome");
  if (numbers.length === 0) return null;
  return (
    <span className="text-sm text-muted-foreground">
      {" ("}{t("replicas")}{" "}
      {numbers.map((number, i) => (
        <span key={number}>
          {i > 0 && ", "}
          {known.includes(number)
            ? <a href={`#replica-${number}`} className="underline underline-offset-4">{number}</a>
            : number}
        </span>
      ))}
      {")"}
    </span>
  );
}

export type AssessedView = Pick<DebateView, "outcomes" | "claimChecks" | "personas"> & {
  replicas: Pick<ReplicaView, "number">[];
};

/** The newest estimate is open, the older ones are folded. */
export function Outcomes({ view }: { view: AssessedView }) {
  const t = useTranslations("outcome");
  if (view.outcomes.length === 0) return null;
  return (
    <section aria-label={t("title")} className="grid gap-3">
      {view.outcomes.map((outcome, i) => (
        <details key={outcome.id} open={i === 0} className="rounded-xl border p-4">
          <summary className="cursor-pointer font-semibold">
            {t("after", { number: outcome.lastReplicaNumber })}
            {outcome.outdated && <span className="ml-2 text-sm font-normal text-destructive">{t("outdated")}</span>}
          </summary>
          <Outcome outcome={outcome} names={view.personas.map((persona) => persona.name)} known={view.replicas.map((r) => r.number)} />
        </details>
      ))}
    </section>
  );
}

function Outcome({ outcome, names, known }: { outcome: OutcomeView; names: string[]; known: number[] }) {
  const t = useTranslations("outcome");
  const { result } = outcome;
  const point = ({ text, replicas }: OutcomePoint) => (
    <>
      {text}
      <ReplicaLinks numbers={replicas} known={known} />
    </>
  );
  const list = (title: string, points: OutcomePoint[]) => (
    <div>
      <h3 className="font-medium">{title}</h3>
      {points.length === 0 ? <p className="text-muted-foreground">{t("none")}</p> : (
        <ul className="list-disc pl-6">{points.map((p, i) => <li key={i}>{point(p)}</li>)}</ul>
      )}
    </div>
  );
  return (
    <div className="mt-3 grid gap-4 leading-7 wrap-anywhere">
      <p className="text-sm leading-6 text-muted-foreground">{t("opinion", { model: modelName(outcome.model) })}</p>
      {result.moreConvincing && (
        <div>
          <h3 className="font-medium">{t("moreConvincing")}</h3>
          <p>
            <strong>
              {result.moreConvincing.persona === "equal" ? t("equal") : names[result.moreConvincing.persona === "A" ? 0 : 1]}.
            </strong>{" "}
            {point(result.moreConvincing)}
          </p>
        </div>
      )}
      <div>
        <h3 className="font-medium">{t("likely")}</h3>
        <p>{point(result.likelyOutcome)}</p>
        <p className="text-sm"><strong className="font-medium">{t(`confidence.${result.confidence}`)}</strong> {result.confidenceReason}</p>
      </div>
      {list(t("agreements"), result.agreements)}
      {list(t("openPoints"), result.openPoints)}
      <div>
        <h3 className="font-medium">{t("strongest")}</h3>
        <ul className="list-disc pl-6">
          <li><strong className="font-medium">{names[0]}:</strong> {point(result.strongestA)}</li>
          <li><strong className="font-medium">{names[1]}:</strong> {point(result.strongestB)}</li>
        </ul>
      </div>
      {list(t("weakClaims"), result.weakClaims)}
    </div>
  );
}
