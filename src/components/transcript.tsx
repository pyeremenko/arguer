import { cn } from "cn";
import { useTranslations } from "next-intl";
import { bubble } from "@/app/discussions/[id]/bubble";
import { ClaimChecks } from "@/app/discussions/[id]/claims";
import { Outcomes } from "@/app/discussions/[id]/outcome";
import { Sources } from "@/app/discussions/[id]/sources";
import type { DebateView } from "@/lib/debate/view";
import { modelName } from "@/lib/openrouter/models";
import { ModelText } from "./model-text";

/** A debate to read, for a shared link and for paper. It must not show costs or texts that the user replaced. */
export function Transcript({ view }: { view: DebateView }) {
  const t = useTranslations("share");
  const debate = useTranslations("debate");
  const replicas = view.replicas.filter((replica) => replica.status === "complete");
  const assessed = { personas: view.personas, outcomes: view.outcomes, claimChecks: view.claimChecks, replicas };
  return (
    <article className="grid gap-5" lang={view.language}>
      <header className="grid gap-3">
        <h1 className="text-2xl font-semibold wrap-anywhere whitespace-pre-wrap">{view.topic}</h1>
        <ul className="grid gap-2 text-sm">
          {view.personas.map((persona) => (
            <li key={persona.name} className="wrap-anywhere">
              <strong>{persona.name}</strong>, {persona.role}. {persona.pointOfView}{" "}
              <span className="text-muted-foreground">({modelName(persona.model)}{persona.webSearch && `, ${debate("withSearch")}`})</span>
            </li>
          ))}
        </ul>
        {view.openingAngle && (
          <p className="border-l-2 pl-3 text-sm wrap-anywhere"><strong className="font-medium">{debate("opening")}</strong> {view.openingAngle}</p>
        )}
      </header>
      <ol className="grid gap-4">
        {replicas.map((replica) => (
          <li key={replica.id} id={`replica-${replica.number}`} className={cn(bubble[replica.author], "break-inside-avoid")}>
            <h2 className="font-semibold wrap-anywhere">
              <span className="mr-2 font-normal text-muted-foreground tabular-nums">{replica.number}</span>
              {replica.author === "user" ? t("listener") : view.personas[replica.author === "persona_a" ? 0 : 1].name}
            </h2>
            {replica.author === "user"
              ? <p className="wrap-anywhere whitespace-pre-wrap">{replica.text}</p>
              : <ModelText>{replica.text}</ModelText>}
            {replica.originalText !== null && <p className="text-sm text-muted-foreground">{t("edited")}</p>}
            {replica.sources.length > 0 && (
              <div className="text-sm">
                <h3 className="font-medium">{debate("sources")}</h3>
                <Sources sources={replica.sources} />
              </div>
            )}
          </li>
        ))}
      </ol>
      <ClaimChecks view={assessed} />
      <Outcomes view={assessed} />
    </article>
  );
}
