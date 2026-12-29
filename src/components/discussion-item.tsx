"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { deleteDiscussion, renameDiscussion } from "@/app/discussions/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DebateView } from "@/lib/debate/view";
import { usd } from "@/lib/format";

type Props = { id: string; title: string; createdAt: Date; status: DebateView["status"]; costUsd: number };

export function DiscussionItem({ id, title, createdAt, status, costUsd }: Props) {
  const t = useTranslations("home");
  const format = useFormatter();
  const [mode, setMode] = useState<"show" | "rename" | "delete">("show");
  const [pending, startTransition] = useTransition();
  const save = (work: () => Promise<void>) =>
    startTransition(async () => {
      await work();
      setMode("show");
    });

  return (
    <li className="grid gap-2 p-4">
      {mode === "rename" ? (
        <form
          className="flex flex-wrap gap-2"
          action={(data) => save(() => renameDiscussion(id, String(data.get("title"))))}
        >
          <Input name="title" defaultValue={title} aria-label={t("newTitle")} maxLength={120} required autoFocus className="min-w-0 flex-1 basis-48" />
          <Button type="submit" disabled={pending}>{t("save")}</Button>
          <Button type="button" variant="ghost" onClick={() => setMode("show")}>{t("cancel")}</Button>
        </form>
      ) : (
        <Link href={`/discussions/${id}`} className="font-medium wrap-anywhere hover:underline">{title}</Link>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <span>{t(`status.${status}`)}</span>
        <time dateTime={createdAt.toISOString()} suppressHydrationWarning>{format.dateTime(createdAt, { dateStyle: "medium" })}</time>
        <span className="tabular-nums">{format.number(costUsd, usd)}</span>
        <span className="ml-auto flex flex-wrap items-center gap-1">
          {mode === "delete" ? (
            <>
              <span className="text-foreground">{t("deleteQuestion")}</span>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => save(() => deleteDiscussion(id))}>{t("deleteYes")}</Button>
              <Button size="sm" variant="ghost" onClick={() => setMode("show")}>{t("cancel")}</Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="ghost" onClick={() => setMode("rename")}>{t("rename")}</Button>
              <Button size="sm" variant="ghost" onClick={() => setMode("delete")}>{t("delete")}</Button>
            </>
          )}
        </span>
      </div>
    </li>
  );
}
