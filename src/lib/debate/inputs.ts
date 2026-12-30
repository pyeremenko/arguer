import { z } from "zod";
import { defaultPersonaModels, personaModels } from "../openrouter/models";

/** Languages of a debate, with the English name for the models. */
export const debateLanguages = {
  en: "English", ru: "Russian", uk: "Ukrainian", de: "German", fr: "French", es: "Spanish",
  it: "Italian", pt: "Portuguese", pl: "Polish", nl: "Dutch", tr: "Turkish", he: "Hebrew",
  ar: "Arabic", hi: "Hindi", zh: "Chinese", ja: "Japanese", ko: "Korean",
} as const;
export type DebateLanguage = keyof typeof debateLanguages;
export const languageCodes = Object.keys(debateLanguages) as DebateLanguage[];

export const limits = {
  topic: 1000, name: 40, role: 200, pointOfView: 1000, comment: 1000, replica: 6000,
  maxWords: { min: 30, max: 400 },
  pauseAfter: { min: 1, max: 20 },
  costLimitUsd: { min: 0.05, max: 5 },
};

// The messages are keys in messages/*.json, under "form.errors".
const text = (max: number) => z.string().trim().min(1, "required").max(max, "tooLong");
const range = ({ min, max }: { min: number; max: number }) =>
  z.number("number").min(min, "range").max(max, "range");

export const personaInputs = z.object({
  name: text(limits.name),
  role: text(limits.role),
  pointOfView: text(limits.pointOfView),
  model: z.string().refine((id) => personaModels.some((model) => model.id === id), "model"),
  webSearch: z.boolean(),
});

export const debateInputs = z
  .object({
    topic: text(limits.topic),
    language: z.enum(languageCodes, "required"),
    personas: z.tuple([personaInputs, personaInputs]),
    maxWords: range(limits.maxWords).int("whole"),
    pauseAfter: range(limits.pauseAfter).int("whole"),
    costLimitUsd: range(limits.costLimitUsd),
  })
  .refine(({ personas: [a, b] }) => a.name.toLowerCase() !== b.name.toLowerCase(), {
    path: ["personas", 1, "name"],
    message: "sameName",
    when: ({ value }) => debateNames.safeParse(value).success,
  });
const debateNames = z.object({ personas: z.tuple([z.object({ name: z.string() }), z.object({ name: z.string() })]) });

export type DebateInputs = z.infer<typeof debateInputs>;
export const errorKeys = ["required", "tooLong", "number", "whole", "range", "model", "sameName"] as const;
export type ErrorKey = (typeof errorKeys)[number];
/** The key is the path of the field, for example "personas.1.name". */
export type FieldErrors = Record<string, ErrorKey>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const { path, message } of error.issues) {
    errors[path.join(".")] ??= errorKeys.find((key) => key === message) ?? "required";
  }
  return errors;
}

export const defaults = {
  maxWords: 150, pauseAfter: 6, costLimitUsd: 0.33, models: defaultPersonaModels,
};

export type InputField =
  | "topic" | "language" | "maxWords" | "pauseAfter" | "costLimitUsd"
  | "name" | "role" | "pointOfView" | "model" | "webSearch";
/** persona: 0 or 1, or null for a value of the whole debate. */
export type InputChange = {
  field: InputField; persona: 0 | 1 | null; before: string | number | boolean; after: string | number | boolean;
};

type StoredInputs = Omit<DebateInputs, "language"> & { language: string };

export function inputChanges(before: StoredInputs, after: StoredInputs): InputChange[] {
  const changes: InputChange[] = [];
  const compare = <T extends object>(a: T, b: T, fields: (keyof T & InputField)[], persona: InputChange["persona"]) => {
    for (const field of fields) {
      if (a[field] !== b[field]) {
        changes.push({ field, persona, before: a[field] as string, after: b[field] as string });
      }
    }
  };
  compare(before, after, ["topic", "language"], null);
  for (const i of [0, 1] as const) {
    compare(before.personas[i], after.personas[i], ["name", "role", "pointOfView", "model", "webSearch"], i);
  }
  compare(before, after, ["maxWords", "pauseAfter", "costLimitUsd"], null);
  return changes;
}
