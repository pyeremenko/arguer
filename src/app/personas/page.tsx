import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/db";
import { listPersonas } from "@/lib/debate/extras";
import { modelName } from "@/lib/openrouter/models";
import { requireUser } from "@/lib/session";
import { DeletePersona } from "./delete-persona";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("personas"))("title") };
}

export default async function PersonasPage() {
  const user = await requireUser();
  const [t, saved] = await Promise.all([getTranslations("personas"), listPersonas(getDb(), user.id)]);
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t(saved.length ? "hint" : "empty")}</p>
      {saved.length > 0 && (
        <ul className="divide-y rounded-xl border">
          {saved.map(({ id, persona }) => (
            <li key={id} className="grid gap-1 p-4 wrap-anywhere">
              <h2 className="font-medium">{persona.name}</h2>
              <p>{persona.role}. {persona.pointOfView}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                {modelName(persona.model)}
                <DeletePersona id={id} name={persona.name} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
