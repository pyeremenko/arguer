"use client";

import { cn } from "cn";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { ModelText } from "@/components/model-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { limits } from "@/lib/debate/inputs";
import type { DebateView, ReplicaView, StepEvent } from "@/lib/debate/view";
import { usd } from "@/lib/format";
import { modelName } from "@/lib/openrouter/models";
import { readEvents } from "@/lib/sse";
import { controlDebate, type Control } from "../actions";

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

export function Debate({ initial }: { initial: DebateView }) {
  const t = useTranslations("debate");
  const format = useFormatter();
  const languageNames = new Intl.DisplayNames(useLocale(), { type: "language" });
  const [view, setView] = useState(initial);
  const [liveText, setLiveText] = useState("");
  /** This tab asks for replicas, or waits for one. */
  const [active, setActive] = useState(initial.busy);
  const [offline, setOffline] = useState(false);
  const mounted = useRef(true);

  /** Asks for the next replica and shows it live. Gives the last state that came. */
  async function step(): Promise<DebateView | "busy" | null> {
    let last: DebateView | null = null;
    setLiveText("");
    const response = await fetch(`/api/versions/${view.versionId}/next`, { method: "POST" });
    if (!response.ok || !response.body) return null;
    for await (const data of readEvents(response.body)) {
      if (!mounted.current) return null;
      const event = JSON.parse(data) as StepEvent | { type: "busy" };
      if (event.type === "busy") return "busy";
      if (event.type === "text") setLiveText((text) => text + event.text);
      else {
        last = event.view;
        setView(event.view);
      }
    }
    return last;
  }

  const watch = () => watchVersion(view.versionId, () => mounted.current, setView);

  async function run() {
    setActive(true);
    setOffline(false);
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
    setActive(false);
  }

  useEffect(() => {
    mounted.current = true;
    // Opened while a replica is written: wait for it, but do not start a new one.
    if (initial.busy) {
      void watchVersion(initial.versionId, () => mounted.current, setView).then(() => setActive(false));
    }
    return () => { mounted.current = false; };
  }, [initial]);

  async function control(name: Control, newLimit?: number) {
    try {
      const next = await controlDebate(view.versionId, name, newLimit);
      if (next) setView(next);
      if (next && name === "continue") await run();
    } catch {
      setOffline(true);
    }
  }

  const money = (value: number) => format.number(value, usd);
  const stopping = active && view.status !== "running";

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
          />
        ))}
      </ol>

      <section aria-label={t("controls")} className="sticky bottom-0 grid gap-3 border-t bg-background py-4">
        <p role="status" className="text-sm">
          {offline ? t("offline")
            : active ? t(stopping ? "stopping" : view.replicas.length === 0 ? "opens" : "running")
            : view.status === "ready" ? t("ready")
            : view.status === "ended" ? t("ended")
            : view.statusReason ? t(`reasons.${view.statusReason}`)
            : t("interrupted")}
        </p>
        <div className="flex flex-wrap items-end gap-2">
          {active ? (
            <Button size="lg" variant="outline" disabled={stopping} onClick={() => control("pause")}>{t("pause")}</Button>
          ) : view.statusReason === "cost_limit" ? (
            <RaiseLimit view={view} onRaise={(limit) => control("continue", limit)} />
          ) : (
            <Button size="lg" onClick={() => control("continue")}>{t(view.status === "ready" ? "start" : "continue")}</Button>
          )}
          {!active && (view.status === "paused" || view.status === "running") && (
            <Button size="lg" variant="outline" onClick={() => control("end")}>{t("stop")}</Button>
          )}
          <span className="ml-auto text-sm text-muted-foreground tabular-nums">
            {t("cost", { spent: money(view.spentUsd), limit: money(view.costLimitUsd) })}
          </span>
        </div>
      </section>
    </article>
  );
}

function RaiseLimit({ view, onRaise }: { view: DebateView; onRaise: (limit: number) => void }) {
  const t = useTranslations("debate");
  const { max } = limits.costLimitUsd;
  const [value, setValue] = useState(() => Math.min(max, view.costLimitUsd * 2).toFixed(2));
  const limit = Number(value.replace(",", "."));
  if (view.costLimitUsd >= max) return <p className="text-sm">{t("highestLimit")}</p>;
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => { event.preventDefault(); onRaise(limit); }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="new-limit">{t("newLimit", { max })}</Label>
        <Input id="new-limit" inputMode="decimal" className="w-28" value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      <Button type="submit" size="lg" disabled={!(limit > view.costLimitUsd && limit <= max)}>{t("raise")}</Button>
    </form>
  );
}

function Replica({ replica, name, text }: { replica: ReplicaView; name: string; text: string }) {
  const t = useTranslations("debate");
  const format = useFormatter();
  const cost = format.number(replica.costUsd, usd);
  return (
    <li
      className={cn(
        "grid gap-2 rounded-xl border p-4",
        replica.author === "persona_a" && "mr-6 bg-sky-50 sm:mr-16 dark:bg-sky-950/40",
        replica.author === "persona_b" && "ml-6 bg-amber-50 sm:ml-16 dark:bg-amber-950/30",
        replica.status === "failed" && "border-dashed opacity-70",
      )}
    >
      <h2 className="font-semibold wrap-anywhere">
        <span className="mr-2 font-normal text-muted-foreground tabular-nums">{replica.number}</span>{name}
      </h2>
      {text ? <ModelText>{text}</ModelText> : replica.status === "streaming" && <p className="text-muted-foreground">{t("thinking")}</p>}
      {replica.status === "failed" && <p className="text-sm text-destructive">{t("unfinished")}</p>}
      {replica.sources.length > 0 && (
        <div className="text-sm">
          <h3 className="font-medium">{t("sources")}</h3>
          <ul className="grid gap-1">
            {replica.sources.map((source) => (
              <li key={source.url} className="wrap-anywhere">
                <a href={source.url} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">{source.title}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-muted-foreground tabular-nums">
        {replica.model && modelName(replica.model)}
        {replica.status !== "streaming" && replica.author !== "user" &&
          ` · ${replica.costIsEstimate ? t("costAtMost", { cost }) : cost}`}
      </p>
    </li>
  );
}
