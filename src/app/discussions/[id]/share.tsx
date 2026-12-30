"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { DebateView } from "@/lib/debate/view";
import { setSharing } from "../actions";

const never = () => () => {};

export function Share({ view, token: initial, canShare }: { view: DebateView; token: string | null; canShare: boolean }) {
  const t = useTranslations("share");
  const [token, setToken] = useState(initial);
  const [note, setNote] = useState<"copied" | "failed" | null>(null);
  const [pending, startTransition] = useTransition();
  const origin = useSyncExternalStore(never, () => location.origin, () => "");
  const link = `${origin}/shared/${token}`;

  const change = (on: boolean) => startTransition(async () => {
    try {
      setToken(await setSharing(view.versionId, on));
      setNote(null);
    } catch {
      setNote("failed");
    }
  });
  const button = cn(buttonVariants({ variant: "outline" }));
  return (
    <details className="rounded-xl border p-4">
      <summary className="cursor-pointer font-semibold">{t("title")}</summary>
      <div className="mt-3 grid gap-4">
        {canShare && (
          <div className="grid justify-items-start gap-2">
            {token && (
              <div className="grid w-full gap-1.5">
                <Label htmlFor="share-link">{t("link")}</Label>
                <div className="flex flex-wrap gap-2">
                  <Input id="share-link" readOnly value={link} onFocus={(event) => event.target.select()} className="min-w-0 flex-1 basis-48" />
                  <Button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(link).then(() => setNote("copied"), () => setNote("failed"))}
                  >
                    {t("copy")}
                  </Button>
                </div>
              </div>
            )}
            <Button type="button" variant="outline" disabled={pending} onClick={() => change(!token)}>{t(token ? "off" : "on")}</Button>
            <p className="text-sm text-muted-foreground">{t("onHint")}</p>
            <p role="status" className={cn("text-sm", note === "failed" && "text-destructive")}>{note && t(note)}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <a href={`/api/versions/${view.versionId}/export`} download className={button}>{t("markdown")}</a>
          <a href={`/discussions/${view.discussionId}/print?version=${view.versionNumber}`} className={button}>{t("pdf")}</a>
        </div>
      </div>
    </details>
  );
}
