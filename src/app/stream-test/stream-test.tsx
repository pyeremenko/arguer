"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { readEvents } from "@/lib/sse";
import { judgeStream, type StreamVerdict } from "@/lib/stream-test";

type Result = StreamVerdict | { kind: "stopped"; count: number };

export function StreamTest({ total }: { total: number }) {
  const t = useTranslations("streamTest");
  const [words, setWords] = useState<string[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  async function start() {
    const controller = new AbortController();
    abort.current = controller;
    const arrivals: number[] = [];
    const begin = performance.now();
    setWords([]);
    setSeconds(0);
    setResult(null);
    setRunning(true);
    try {
      const response = await fetch(`/api/stream-test?words=${total}`, { signal: controller.signal });
      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
      for await (const word of readEvents(response.body)) {
        arrivals.push(performance.now());
        setWords((old) => [...old, word]);
        setSeconds(Math.round((performance.now() - begin) / 1000));
      }
    } catch {
      // The result below says how far it came.
    }
    setResult(
      controller.signal.aborted
        ? { kind: "stopped", count: arrivals.length }
        : judgeStream(arrivals, total),
    );
    setRunning(false);
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {running ? (
          <Button variant="outline" size="lg" onClick={() => abort.current?.abort()}>{t("stop")}</Button>
        ) : (
          <Button size="lg" onClick={start}>{t("start")}</Button>
        )}
        <span className="text-sm text-muted-foreground tabular-nums">
          {t("progress", { count: words.length, total, seconds })}
        </span>
      </div>
      <p role="status" className="font-medium">
        {result?.kind === "live" && t("live", { longest: result.longest })}
        {result?.kind === "buffered" && t("buffered", { together: result.together })}
        {result?.kind === "interrupted" && t("interrupted", { count: result.count, total })}
        {result?.kind === "stopped" && t("stopped", { count: result.count })}
      </p>
      <p data-testid="words" className="leading-7 wrap-anywhere tabular-nums">{words.join(" ")}</p>
    </div>
  );
}
