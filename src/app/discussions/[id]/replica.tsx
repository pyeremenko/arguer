"use client";

import { cn } from "cn";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { ModelText } from "@/components/model-text";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { limits } from "@/lib/debate/inputs";
import type { ReplicaView } from "@/lib/debate/view";
import { usd } from "@/lib/format";
import { useReturnFocus } from "@/lib/use-return-focus";
import { modelName } from "@/lib/openrouter/models";

export type Later = "keep" | "remove";
type Props = {
  replica: ReplicaView;
  name: string;
  text: string;
  /** How many replicas come after this one. */
  laterCount: number;
  /** Missing: this replica cannot be edited now. False: it was not saved. */
  onEdit?: (text: string, later: Later) => Promise<boolean>;
};

export function Replica({ replica, name, text, laterCount, onEdit }: Props) {
  const t = useTranslations("debate");
  const format = useFormatter();
  const [editing, setEditing] = useState(false);
  const editButton = useReturnFocus<HTMLButtonElement>(editing);
  const cost = format.number(replica.costUsd, usd);
  return (
    <li
      id={`replica-${replica.number}`}
      aria-busy={replica.status === "streaming"}
      className={cn(
        "grid scroll-mt-4 gap-2 rounded-xl border p-4",
        replica.author === "persona_a" && "mr-6 bg-sky-50 sm:mr-16 dark:bg-sky-950/40",
        replica.author === "persona_b" && "ml-6 bg-amber-50 sm:ml-16 dark:bg-amber-950/30",
        replica.author === "user" && "mx-3 border-l-4 sm:mx-8",
        replica.status === "failed" && "border-dashed",
      )}
    >
      <h2 className="font-semibold wrap-anywhere">
        <span className="mr-2 font-normal text-muted-foreground tabular-nums">{replica.number}</span>{name}
      </h2>
      {editing && onEdit ? (
        <EditForm text={replica.text} laterCount={laterCount} onSave={onEdit} onClose={() => setEditing(false)} />
      ) : replica.author === "user" ? (
        <p className="wrap-anywhere whitespace-pre-wrap">{text}</p>
      ) : text ? (
        <ModelText>{text}</ModelText>
      ) : (
        replica.status === "streaming" && <p className="text-muted-foreground">{t("thinking")}</p>
      )}
      {replica.status === "failed" && <p className="text-sm text-destructive">{t("unfinished")}</p>}
      {replica.originalText !== null && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">{t("edited")}</summary>
          <div className="mt-2 border-l-2 pl-3"><ModelText>{replica.originalText}</ModelText></div>
        </details>
      )}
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
      {replica.author !== "user" && (
        <div className="flex min-h-7 flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
          <span>
            {replica.model && modelName(replica.model)}
            {replica.status !== "streaming" && ` · ${replica.costIsEstimate ? t("costAtMost", { cost }) : cost}`}
          </span>
          {onEdit && !editing && (
            <Button ref={editButton} size="sm" variant="ghost" aria-label={t("editReplica", { number: replica.number })} onClick={() => setEditing(true)}>
              {t("edit")}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function EditForm({ text, laterCount, onSave, onClose }: {
  text: string; laterCount: number; onSave: NonNullable<Props["onEdit"]>; onClose: () => void;
}) {
  const t = useTranslations("debate");
  const [value, setValue] = useState(text);
  // No choice is made for the user: both have a price.
  const [later, setLater] = useState<Later | null>(laterCount === 0 ? "keep" : null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const ready = value.trim() !== "" && value.trim() !== text && later !== null;
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        startTransition(async () => {
          if (await onSave(value, later)) onClose();
          else setFailed(true);
        });
      }}
    >
      <Textarea
        autoFocus aria-label={t("newText")} rows={8} maxLength={limits.replica} className="bg-background"
        value={value} onChange={(event) => setValue(event.target.value)}
      />
      {laterCount > 0 && (
        <fieldset className="grid gap-1.5 text-sm">
          <legend className="mb-1.5 font-medium">{t("laterQuestion", { count: laterCount })}</legend>
          {(["keep", "remove"] as const).map((option) => (
            <label key={option} className="flex items-start gap-2">
              <input
                type="radio" name="later" className="mt-0.5 size-4 accent-primary"
                checked={later === option} onChange={() => setLater(option)}
              />
              {t(option === "keep" ? "laterKeep" : "laterRemove")}
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!ready || pending}>{t("save")}</Button>
        <Button type="button" variant="ghost" onClick={onClose}>{t("cancel")}</Button>
      </div>
      {failed && <p role="alert" className="text-sm text-destructive">{t("notSaved")}</p>}
    </form>
  );
}
