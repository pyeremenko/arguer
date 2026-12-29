"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  debateInputs, defaults, fieldErrors, languageCodes, limits, type FieldErrors,
} from "@/lib/debate/inputs";
import { personaModels } from "@/lib/openrouter/models";
import { createDiscussion } from "../actions";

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
    costLimitUsd: number("costLimitUsd"),
  };
}

export function DiscussionForm() {
  const t = useTranslations("form");
  const locale = useLocale();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const languageNames = new Intl.DisplayNames(locale, { type: "language" });

  function show(form: HTMLFormElement, found: FieldErrors) {
    setErrors(found);
    const first = [...form.elements].find((e) => e instanceof HTMLElement && (e as HTMLInputElement).name in found);
    (first as HTMLElement | undefined)?.focus();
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
        show(form, await createDiscussion(raw));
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
    <form onSubmit={submit} noValidate className="grid gap-6">
      {field("topic", t("topic"), (p) => (
        <Textarea {...p} maxLength={limits.topic} rows={2} placeholder={t("topicExample")} />
      ))}
      <div className="max-w-xs">
        {field("language", t("language"), (p) => (
          <NativeSelect {...p} defaultValue={locale}>
            {languageCodes.map((code) => <option key={code} value={code}>{languageNames.of(code)}</option>)}
          </NativeSelect>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <fieldset key={i} className="grid content-start gap-4 rounded-xl border p-4">
            <legend className="px-1 font-medium">{t(i === 0 ? "personaA" : "personaB")}</legend>
            {field(`personas.${i}.name`, t("name"), (p) => <Input {...p} maxLength={limits.name} autoComplete="off" />)}
            {field(`personas.${i}.role`, t("role"), (p) => (
              <Input {...p} maxLength={limits.role} placeholder={t("roleExample")} autoComplete="off" />
            ))}
            {field(`personas.${i}.pointOfView`, t("pointOfView"), (p) => (
              <Textarea {...p} maxLength={limits.pointOfView} rows={3} />
            ))}
            {field(`personas.${i}.model`, t("model"), (p) => (
              <NativeSelect {...p} defaultValue={defaults.models[i]}>
                {personaModels.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
              </NativeSelect>
            ))}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name={`personas.${i}.webSearch`} className="mt-0.5 size-4 accent-primary" />
              <span>{t("webSearch")}<span className="block text-muted-foreground">{t("webSearchHint")}</span></span>
            </label>
          </fieldset>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {field("maxWords", t("maxWords"), (p) => (
          <Input {...p} type="number" inputMode="numeric" step={10} {...limits.maxWords} defaultValue={defaults.maxWords} />
        ), limits.maxWords)}
        {field("pauseAfter", t("pauseAfter"), (p) => (
          <Input {...p} type="number" inputMode="numeric" {...limits.pauseAfter} defaultValue={defaults.pauseAfter} />
        ), limits.pauseAfter)}
        {field("costLimitUsd", t("costLimit"), (p) => (
          <Input {...p} type="number" inputMode="decimal" step={0.01} {...limits.costLimitUsd} defaultValue={defaults.costLimitUsd} />
        ), limits.costLimitUsd)}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={pending}>{t(pending ? "creating" : "create")}</Button>
        <span className="text-sm text-muted-foreground">{t("createHint")}</span>
      </div>
      {failed && <p role="alert" className="text-sm text-destructive">{t("failed")}</p>}
    </form>
  );
}
