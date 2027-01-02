"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  debateInputs, defaults, fieldErrors, languageCodes, limits, personaInputs, type DebateInputs, type FieldErrors,
} from "@/lib/debate/inputs";
import { personaModels } from "@/lib/openrouter/models";
import type { SavedPersona } from "@/lib/debate/extras";
import type { SuggestedPersona } from "@/lib/debate/suggest";
import type { StatusReason } from "@/lib/debate/view";
import { toPoints, toUsd } from "@/lib/points";
import { createDiscussion, createVersion, savePersona } from "../actions";

function readForm(form: HTMLFormElement) {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name) ?? "");
  // An empty field must be an error, not zero. Some keyboards write a comma.
  const number = (name: string) => (text(name).trim() ? Number(text(name).replace(",", ".")) : NaN);
  const persona = (i: number) => ({
    name: text(`personas.${i}.name`),
    role: text(`personas.${i}.role`),
    pointOfView: text(`personas.${i}.pointOfView`),
    model: text(`personas.${i}.model`),
    webSearch: data.has(`personas.${i}.webSearch`),
  });
  return {
    topic: text("topic"),
    language: text("language"),
    personas: [persona(0), persona(1)],
    maxWords: number("maxWords"),
    pauseAfter: number("pauseAfter"),
    costLimitUsd: toUsd(number("costLimitUsd")),
  };
}

const costLimitPoints = { min: toPoints(limits.costLimitUsd.min), max: toPoints(limits.costLimitUsd.max) };

type Props = {
  /** The inputs of an older version. */
  initial?: Omit<DebateInputs, "language"> & { language: string };
  /** Makes the next version of this discussion. */
  discussionId?: string;
  /** null: the database has no table for them yet. */
  saved: SavedPersona[] | null;
};
type FormPersona = Omit<DebateInputs["personas"][number], "model"> & { model?: string };

export function DiscussionForm({ initial, discussionId, saved: initialSaved }: Props) {
  const t = useTranslations("form");
  const locale = useLocale();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState(false);
  /** The key changes when other values must replace the text in the fields. */
  const [personas, setPersonas] = useState<{ key: number; value?: FormPersona }[]>(() =>
    [0, 1].map((i) => ({ key: 0, value: initial?.personas[i] })));
  const [saved, setSaved] = useState(initialSaved);
  const [note, setNote] = useState<{ persona: number; text: "personaSaved" | "personasFull" | "failed" } | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [refused, setRefused] = useState<StatusReason | null>(null);
  const reasons = useTranslations("debate.reasons");
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const languageNames = new Intl.DisplayNames(locale, { type: "language" });

  /** An old version can have a model that is not on the list any more. */
  const modelFor = (i: number) =>
    personaModels.find((model) => model.id === personas[i].value?.model)?.id ?? defaults.models[i];

  function show(form: HTMLFormElement, found: FieldErrors) {
    setErrors(found);
    const first = [...form.elements].find((e) => e instanceof HTMLElement && (e as HTMLInputElement).name in found);
    (first as HTMLElement | undefined)?.focus();
  }

  const replacePersona = (i: number, value: FormPersona) =>
    setPersonas((all) => all.map((old, n) => (n === i ? { key: old.key + 1, value } : old)));

  async function suggest() {
    const { topic, language, personas: current } = readForm(formRef.current!);
    if (!topic.trim()) return show(formRef.current!, { topic: "required" });
    setSuggesting(true);
    setRefused(null);
    setNote(null);
    try {
      const response = await fetch("/api/personas/suggest", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, language }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const answer = (await response.json()) as { personas: SuggestedPersona[] } | { refused: StatusReason };
      if ("refused" in answer) setRefused(answer.refused);
      else {
        setErrors({});
        // The chosen models and the web search stay.
        answer.personas.forEach((persona, i) => replacePersona(i, { ...current[i], ...persona }));
      }
    } catch {
      setRefused("model_failed");
    }
    setSuggesting(false);
  }

  async function keep(i: number) {
    const raw = readForm(formRef.current!).personas[i];
    const checked = personaInputs.safeParse(raw);
    setNote(null);
    const showErrors = (found: FieldErrors) =>
      show(formRef.current!, Object.fromEntries(Object.entries(found).map(([key, error]) => [`personas.${i}.${key}`, error])));
    if (!checked.success) return showErrors(fieldErrors(checked.error));
    setErrors({});
    const answer = await savePersona(raw).catch(() => null);
    if (answer && typeof answer === "object" && "saved" in answer) {
      setSaved(answer.saved);
      setNote({ persona: i, text: "personaSaved" });
    } else setNote({ persona: i, text: answer === "full" ? "personasFull" : "failed" });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const raw = readForm(form);
    const checked = debateInputs.safeParse(raw);
    setFailed(false);
    if (!checked.success) return show(form, fieldErrors(checked.error));
    setErrors({});
    startTransition(async () => {
      try {
        show(form, await (discussionId ? createVersion(discussionId, raw) : createDiscussion(raw)));
      } catch (error) {
        // A redirect after success also arrives as an error, and Next.js must get it.
        if (error instanceof Error && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) throw error;
        setFailed(true);
      }
    });
  }

  /** Label, field and error, joined for screen readers. */
  function field(
    name: string, label: string,
    control: (props: { id: string; name: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode,
    range?: { min: number; max: number },
  ) {
    const error = errors[name];
    return (
      <div className="grid content-start gap-1.5">
        <Label htmlFor={name}>{label}</Label>
        {control({ id: name, name, "aria-invalid": !!error, "aria-describedby": error && `${name}-error` })}
        {error && (
          <p id={`${name}-error`} className="text-sm text-destructive">
            {error === "range" && range ? t("errors.range", range) : t(`errors.${error as Exclude<typeof error, "range">}`)}
          </p>
        )}
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="grid gap-6">
      {field("topic", t("topic"), (p) => (
        <Textarea {...p} defaultValue={initial?.topic} maxLength={limits.topic} rows={2} placeholder={t("topicExample")} />
      ))}
      <div className="max-w-xs">
        {field("language", t("language"), (p) => (
          <NativeSelect {...p} defaultValue={initial?.language ?? locale}>
            {languageCodes.map((code) => <option key={code} value={code}>{languageNames.of(code)}</option>)}
          </NativeSelect>
        ))}
      </div>

      {saved && (
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" disabled={suggesting} onClick={suggest}>{t(suggesting ? "suggesting" : "suggest")}</Button>
            <span className="flex-1 basis-60 text-sm text-muted-foreground">{t("suggestHint")}</span>
          </div>
          <p role="status" className="text-sm text-destructive empty:hidden">{refused && reasons(refused)}</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {personas.map(({ key, value }, i) => (
          <fieldset key={`${i}.${key}`} className="grid content-start gap-4 rounded-xl border p-4">
            <legend className="px-1 font-medium">{t(i === 0 ? "personaA" : "personaB")}</legend>
            {saved && saved.length > 0 && (
              <div className="grid gap-1.5">
                <Label htmlFor={`saved.${i}`}>{t("saved")}</Label>
                <NativeSelect
                  id={`saved.${i}`} value=""
                  onChange={(event) => {
                    const chosen = saved.find((item) => item.id === event.target.value);
                    if (chosen) replacePersona(i, chosen.persona);
                  }}
                >
                  <option value="">{t("choose")}</option>
                  {saved.map(({ id, persona }) => <option key={id} value={id}>{persona.name}, {persona.role}</option>)}
                </NativeSelect>
              </div>
            )}
            {field(`personas.${i}.name`, t("name"), (p) => <Input {...p} defaultValue={value?.name} maxLength={limits.name} autoComplete="off" />)}
            {field(`personas.${i}.role`, t("role"), (p) => (
              <Input {...p} defaultValue={value?.role} maxLength={limits.role} placeholder={t("roleExample")} autoComplete="off" />
            ))}
            {field(`personas.${i}.pointOfView`, t("pointOfView"), (p) => (
              <Textarea {...p} defaultValue={value?.pointOfView} maxLength={limits.pointOfView} rows={3} />
            ))}
            {field(`personas.${i}.model`, t("model"), (p) => (
              <NativeSelect {...p} defaultValue={modelFor(i)}>
                {personaModels.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
              </NativeSelect>
            ))}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" defaultChecked={value?.webSearch} name={`personas.${i}.webSearch`} className="mt-0.5 size-4 accent-primary" />
              <span>{t("webSearch")}<span className="block text-muted-foreground">{t("webSearchHint")}</span></span>
            </label>
            {saved && (
              <div className="grid justify-items-start gap-1.5">
                <Button type="button" size="sm" variant="ghost" className="-ml-2" onClick={() => keep(i)}>{t("savePersona")}</Button>
                <p role="status" className="text-sm text-muted-foreground empty:hidden">{note?.persona === i && t(note.text)}</p>
              </div>
            )}
          </fieldset>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {field("maxWords", t("maxWords"), (p) => (
          <Input {...p} type="number" inputMode="numeric" {...limits.maxWords} defaultValue={initial?.maxWords ?? defaults.maxWords} />
        ), limits.maxWords)}
        {field("pauseAfter", t("pauseAfter"), (p) => (
          <Input {...p} type="number" inputMode="numeric" {...limits.pauseAfter} defaultValue={initial?.pauseAfter ?? defaults.pauseAfter} />
        ), limits.pauseAfter)}
        {field("costLimitUsd", t("costLimit"), (p) => (
          <Input {...p} type="number" inputMode="decimal" step={1} {...costLimitPoints} defaultValue={toPoints(initial?.costLimitUsd ?? defaults.costLimitUsd)} />
        ), costLimitPoints)}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={pending}>{t(pending ? "creating" : "create")}</Button>
        <span className="text-sm text-muted-foreground">{t("createHint")}</span>
      </div>
      {failed && <p role="alert" className="text-sm text-destructive">{t("failed")}</p>}
    </form>
  );
}
