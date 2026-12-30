import type { createTranslator, Messages } from "next-intl";
import { modelName } from "../openrouter/models";
import type { OutcomePoint } from "./moderator";
import type { DebateView } from "./view";

type Translate = ReturnType<typeof createTranslator<Messages>>;

/** A text on one line, so that it cannot break a heading or a list. */
const line = (text: string) => text.replace(/\s+/g, " ").trim();
const link = ({ title, url }: { title: string; url: string }) =>
  `- [${line(title).replace(/[[\]\\]/g, "\\$&")}](<${url.replace(/[<>]/g, encodeURIComponent)}>)`;

/** The whole version, without costs and without texts that the user replaced. */
export function debateMarkdown(view: DebateView, t: Translate): string {
  const names = view.personas.map((persona) => line(persona.name));
  const point = ({ text, replicas }: OutcomePoint) =>
    line(text) + (replicas.length ? ` (${t("outcome.replicas")} ${replicas.join(", ")})` : "");
  const list = (title: string, points: OutcomePoint[]) =>
    [`### ${title}`, "", ...(points.length ? points.map((p) => `- ${point(p)}`) : [t("outcome.none")]), ""];
  const outcome = view.outcomes[0];
  const claims = view.claimChecks[0];
  return [
    `# ${line(view.topic)}`, "",
    `*${t("share.shared")}*`, "",
    ...view.personas.map((p) =>
      `- **${line(p.name)}**, ${line(p.role)}. ${line(p.pointOfView)} (${modelName(p.model)}${p.webSearch ? `, ${t("debate.withSearch")}` : ""})`), "",
    ...(view.openingAngle ? [`> **${t("debate.opening")}** ${line(view.openingAngle)}`, ""] : []),
    ...view.replicas.filter((replica) => replica.status === "complete").flatMap((replica) => [
      `## ${replica.number}. ${replica.author === "user" ? t("share.listener") : names[replica.author === "persona_a" ? 0 : 1]}`, "",
      ...(replica.originalText !== null ? [`*${t("share.edited")}*`, ""] : []),
      replica.text, "",
      ...(replica.sources.length ? [`**${t("debate.sources")}**`, "", ...replica.sources.map(link), ""] : []),
    ]),
    ...(claims ? [
      `## ${t("claims.after", { number: claims.lastReplicaNumber })}`, "",
      `*${t("claims.opinion", { model: modelName(claims.model) })}*`, "",
      ...(claims.result.claims.length ? [] : [t("claims.nothing"), ""]),
      ...claims.result.claims.flatMap((claim) => [
        `### ${line(claim.text)}`, "", `**${t(`claims.verdict.${claim.verdict}`)}.** ${claim.explanation}`, "",
        ...(claim.sources.length ? [...claim.sources.map(link), ""] : []),
      ]),
    ] : []),
    ...(outcome ? [
      `## ${t("outcome.after", { number: outcome.lastReplicaNumber })}`, "",
      `*${t("outcome.opinion", { model: modelName(outcome.model) })}*`, "",
      ...(outcome.result.moreConvincing ? [
        `### ${t("outcome.moreConvincing")}`, "",
        `**${{ A: names[0], B: names[1], equal: t("outcome.equal") }[outcome.result.moreConvincing.persona]}.** ${point(outcome.result.moreConvincing)}`, "",
      ] : []),
      `### ${t("outcome.likely")}`, "", point(outcome.result.likelyOutcome), "",
      `${t(`outcome.confidence.${outcome.result.confidence}`)} ${line(outcome.result.confidenceReason)}`, "",
      ...list(t("outcome.agreements"), outcome.result.agreements),
      ...list(t("outcome.openPoints"), outcome.result.openPoints),
      `### ${t("outcome.strongest")}`, "",
      `- **${names[0]}:** ${point(outcome.result.strongestA)}`, `- **${names[1]}:** ${point(outcome.result.strongestB)}`, "",
      ...list(t("outcome.weakClaims"), outcome.result.weakClaims),
    ] : []),
  ].join("\n");
}
