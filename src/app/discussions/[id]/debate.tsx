"use client";

import { cn } from "cn";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { limits } from "@/lib/debate/inputs";
import type { DebateView, StatusReason, StepEvent } from "@/lib/debate/view";
import { toPoints, toUsd } from "@/lib/points";
import { modelName } from "@/lib/openrouter/models";
import { readEvents } from "@/lib/sse";
import { addComment, controlDebate, editReplica, type Control } from "../actions";
import { ClaimChecks } from "./claims";
import { Outcomes } from "./outcome";
import { Replica } from "./replica";
import { Share } from "./share";
import { Versions } from "./versions";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Another tab or a lost connection: asks for the state until nobody works on it. */
async function watchVersion(
  versionId: string, isMounted: () => boolean, onView: (view: DebateView) => void,
): Promise<DebateView | null> {
  let failures = 0;
  while (isMounted()) {
    try {
      const response = await fetch(`/api/versions/${versionId}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const next = (await response.json()) as DebateView;
      if (!isMounted()) return null;
      failures = 0;
      onView(next);
      if (!next.busy) return next;
    } catch {
      if (++failures >= 5) return null;
    }
    await wait(2000);
  }
  return null;
}

/** Work that reads the debate and does not continue it. */
type Reading = "outcome" | "claims";
const isReading = (work: DebateView["working"]): work is Reading => work === "outcome" || work === "claims";
const resultsOf = (view: DebateView, work: Reading) => (work === "outcome" ? view.outcomes : view.claimChecks).length;

type Props = {
  initial: DebateView;
  /** The features of Phase 4, if the database has their tables. */
  extras: { shareToken: string | null } | null;
};

export function Debate({ initial, extras }: Props) {
  const t = useTranslations("debate");
  const format = useFormatter();
  const languageNames = new Intl.DisplayNames(useLocale(), { type: "language" });
  const [view, setView] = useState(initial);
  const [liveText, setLiveText] = useState("");
  /** Why the last outcome estimate or claim check was not made. */
  const [refused, setRefused] = useState<{ work: Reading; reason: StatusReason } | null>(null);
  /** This tab asks for replicas, or waits for one. */
  const [active, setActive] = useState<"debate" | Reading | null>(
    initial.busy ? (isReading(initial.working) ? initial.working : "debate") : null,
  );
  const [offline, setOffline] = useState(false);
  const mounted = useRef(true);
  /** The pressed button can disappear. Then the bar takes the focus, so the keyboard stays there. */
  const bar = useRef<HTMLElement>(null);
  const barWasUsed = useRef(false);

  /** Asks for one piece of work and shows it live. Gives the last state that came. */
  async function step(work: "next" | Reading = "next"): Promise<DebateView | "busy" | null> {
    let last: DebateView | null = null;
    setLiveText("");
    const response = await fetch(`/api/versions/${view.versionId}/${work}`, { method: "POST" });
    if (!response.ok || !response.body) return null;
    for await (const data of readEvents(response.body)) {
      if (!mounted.current) return null;
      const event = JSON.parse(data) as StepEvent | { type: "busy" };
      if (event.type === "busy") return "busy";
      if (event.type === "text") setLiveText((text) => text + event.text);
      else if (event.type === "refused" && work !== "next") setRefused({ work, reason: event.reason });
      else if (event.type === "refused") continue;
      else {
        last = event.view;
        setView(event.view);
      }
    }
    return last;
  }

  const watch = () => watchVersion(view.versionId, () => mounted.current, setView);

  async function run() {
    setActive("debate");
    setOffline(false);
    setRefused(null);
    while (mounted.current) {
      let next = await step().catch(() => null);
      // Another tab makes this replica. Show it, but leave the next one to that tab.
      if (next === "busy") {
        await watch();
        break;
      }
      // The connection broke or the last state is missing.
      if (!next || next.busy) next = await watch();
      if (!next) {
        setOffline(true);
        break;
      }
      if (next.status !== "running") break;
    }
    setActive(null);
  }

  useEffect(() => {
    mounted.current = true;
    // Opened while a replica is written: wait for it, but do not start a new one.
    if (initial.busy) {
      void watchVersion(initial.versionId, () => mounted.current, setView).then(() => setActive(null));
    }
    return () => { mounted.current = false; };
  }, [initial]);

  useEffect(() => {
    if (barWasUsed.current && document.activeElement === document.body) {
      barWasUsed.current = false;
      bar.current?.focus();
    }
  });

  async function control(name: Control, newLimit?: number) {
    try {
      const next = await controlDebate(view.versionId, name, newLimit);
      if (next) setView(next);
      if (next && name === "continue") await run();
    } catch {
      setOffline(true);
    }
  }

  async function read(work: Reading, newLimit?: number) {
    if (newLimit !== undefined) await control("raise", newLimit);
    setActive(work);
    setOffline(false);
    setRefused(null);
    const last = await step(work).catch(() => null);
    if (!last || last === "busy" || last.busy) {
      const next = await watch();
      if (!next) setOffline(true);
      // The connection broke, and the state says that nothing was made.
      else if (last !== "busy" && resultsOf(next, work) === resultsOf(view, work)) setRefused({ work, reason: "model_failed" });
    }
    setActive(null);
  }

  /** Shows the new state. False: it was not saved. */
  async function save(change: Promise<DebateView | null>) {
    const next = await change.catch(() => null);
    if (next) {
      setView(next);
      setRefused(null);
    }
    return next !== null;
  }

  const reading = active !== null && active !== "debate";
  const stopping = active === "debate" && view.status !== "running";
  const canChange = !active && view.status !== "ready";
  const proposed = view.statusReason?.startsWith("moderator_") && view.status === "paused";
  const lastReady = view.replicas.findLast((replica) => replica.status === "complete");
  const failed = view.statusReason?.startsWith("model_") && view.status === "paused";
  const bothSpoke = (["persona_a", "persona_b"] as const).every((author) =>
    view.replicas.some((replica) => replica.author === author && replica.status === "complete"));

  function status() {
    if (offline) return t("offline");
    if (active) {
      if (stopping) return t("stopping");
      if (reading) return t(active === "outcome" ? "estimating" : "checkingClaims");
      if (view.working === "check") return t("checking");
      return t(view.replicas.length === 0 ? "opens" : "running");
    }
    if (refused?.reason === "cost_limit") return t(refused.work === "outcome" ? "outcomeLimit" : "claimsLimit");
    if (refused) return t(`reasons.${refused.reason}`);
    if (view.status === "ready") return t("ready");
    if (view.status === "ended") return t("ended");
    return view.statusReason ? t(`reasons.${view.statusReason}`) : t("interrupted");
  }

  return (
    <article className="grid gap-5">
      <header className="grid gap-2">
        <h1 className="text-2xl font-semibold wrap-anywhere">{view.title}</h1>
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">
            {t("inputs", { language: languageNames.of(view.language) ?? view.language, words: view.maxWords, replicas: view.pauseAfter })}
          </summary>
          <div className="mt-3 grid gap-3">
            <p className="wrap-anywhere whitespace-pre-wrap">{view.topic}</p>
            {view.personas.map((persona) => (
              <p key={persona.name} className="wrap-anywhere">
                <strong>{persona.name}</strong>, {persona.role}. {persona.pointOfView}
                <span className="block text-muted-foreground">
                  {modelName(persona.model)}{persona.webSearch && `, ${t("withSearch")}`}
                </span>
              </p>
            ))}
          </div>
        </details>
        <Versions view={view} />
        {canChange && (
          <Link
            href={`/discussions/${view.discussionId}/new?from=${view.versionNumber}`}
            className={cn(buttonVariants({ variant: "outline" }), "justify-self-start")}
          >
            {t("newVersion")}
          </Link>
        )}
      </header>

      {view.openingAngle && (
        <p className="border-l-2 pl-3 text-sm text-muted-foreground">
          <strong className="font-medium text-foreground">{t("opening")}</strong> {view.openingAngle} {view.openingReason}
        </p>
      )}

      <ol className="grid gap-4">
        {view.replicas.map((replica) => (
          <Replica
            key={replica.id}
            replica={replica}
            name={replica.author === "user" ? t("you") : view.personas[replica.author === "persona_a" ? 0 : 1].name}
            text={replica.status === "streaming" ? liveText : replica.text}
            laterCount={view.replicas.filter((other) => other.number > replica.number).length}
            onEdit={canChange && replica.author !== "user" && replica.status === "complete"
              ? (text, later) => save(editReplica(view.versionId, replica.id, text, later))
              : undefined}
          />
        ))}
      </ol>

      <ClaimChecks view={view} />
      <Outcomes view={view} />

      {canChange && bothSpoke && <Share view={view} token={extras && extras.shareToken} canShare={extras !== null} />}

      {canChange && <CommentForm onSend={(text) => save(addComment(view.versionId, text))} />}

      <section aria-label={t("controls")} ref={bar} tabIndex={-1} onClick={() => { barWasUsed.current = true; }} className="sticky bottom-0 outline-none grid gap-3 border-t bg-background py-4">
        {/* Live text is not read word by word. A finished replica is announced. */}
        <p aria-live="polite" className="sr-only">
          {lastReady && t("replicaReady", { number: lastReady.number })}
        </p>
        <p role="status" className="text-sm">
          {status()}
        </p>
        {proposed && !active && !refused && view.proposal && <p className="text-sm text-muted-foreground wrap-anywhere">{view.proposal}</p>}
        <div className="flex flex-wrap items-end gap-2">
          {active ? (
            !reading && <Button size="lg" variant="outline" disabled={stopping} onClick={() => control("pause")}>{t("pause")}</Button>
          ) : refused?.reason === "cost_limit" ? (
            <>
              <RaiseLimit view={view} label={t(refused.work === "outcome" ? "raiseAndEstimate" : "raiseAndCheck")} onRaise={(limit) => read(refused.work, limit)} />
              <Button size="lg" variant="ghost" onClick={() => setRefused(null)}>{t("cancel")}</Button>
            </>
          ) : (
            <>
              {view.statusReason === "cost_limit" && view.status === "paused" ? (
                <RaiseLimit view={view} label={t("raise")} onRaise={(limit) => control("continue", limit)} />
              ) : (
                <Button size="lg" onClick={() => control("continue")}>
                  {t(view.status === "ready" ? "start" : proposed ? "continueAnyway" : failed ? "retry" : "continue")}
                </Button>
              )}
              {(view.status === "paused" || view.status === "running") && (
                <Button size="lg" variant="outline" onClick={() => control("end")}>{t(proposed ? "endDebate" : "stop")}</Button>
              )}
              {canChange && bothSpoke && (
                <Button size="lg" variant="outline" onClick={() => read("outcome")}>{t("estimate")}</Button>
              )}
              {extras && canChange && bothSpoke && (
                <Button size="lg" variant="outline" onClick={() => read("claims")}>{t("checkClaims")}</Button>
              )}
            </>
          )}
          <span className="ml-auto text-sm text-muted-foreground tabular-nums">
            {t("cost", { spent: format.number(toPoints(view.spentUsd)), limit: toPoints(view.costLimitUsd) })}
          </span>
        </div>
      </section>
    </article>
  );
}

function RaiseLimit({ view, label, onRaise }: { view: DebateView; label: string; onRaise: (limit: number) => void }) {
  const t = useTranslations("debate");
  const { max } = limits.costLimitUsd;
  const [value, setValue] = useState(() => String(toPoints(Math.min(max, view.costLimitUsd * 2))));
  const limit = toUsd(Number(value.replace(",", ".")));
  if (view.costLimitUsd >= max) return <p className="text-sm">{t("highestLimit")}</p>;
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => { event.preventDefault(); onRaise(limit); }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="new-limit">{t("newLimit", { max: toPoints(max) })}</Label>
        <Input id="new-limit" inputMode="decimal" className="w-28" value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      <Button type="submit" size="lg" disabled={!(limit > view.costLimitUsd && limit <= max)}>{label}</Button>
    </form>
  );
}

function CommentForm({ onSend }: { onSend: (text: string) => Promise<boolean> }) {
  const t = useTranslations("debate");
  const [text, setText] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const saved = await onSend(text);
          setFailed(!saved);
          if (saved) setText("");
        });
      }}
    >
      <Label htmlFor="comment">{t("comment")}</Label>
      <Textarea
        id="comment" rows={2} maxLength={limits.comment} aria-describedby="comment-hint"
        value={text} onChange={(event) => setText(event.target.value)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending || !text.trim()}>{t("addComment")}</Button>
        <span id="comment-hint" className="text-sm text-muted-foreground">{t("commentHint")}</span>
      </div>
      {failed && <p role="alert" className="text-sm text-destructive">{t("notSaved")}</p>}
    </form>
  );
}
