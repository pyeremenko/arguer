"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { deletePersona as removePersona, hasExtras, listPersonas, savePersona as keepPersona, setSharing as share, type SavedPersona } from "@/lib/debate/extras";
import { debateInputs, fieldErrors, personaInputs, type FieldErrors } from "@/lib/debate/inputs";
import * as store from "@/lib/debate/store";
import type { DebateView } from "@/lib/debate/view";
import { requireUser } from "@/lib/session";

// Every argument comes from the browser, so nothing here trusts its type.

export async function createDiscussion(raw: unknown): Promise<FieldErrors> {
  const user = await requireUser();
  const inputs = debateInputs.safeParse(raw);
  if (!inputs.success) return fieldErrors(inputs.error);
  const id = await store.createDiscussion(getDb(), user.id, inputs.data);
  redirect(`/discussions/${id}`);
}

/** The next version of a discussion: a clean debate. */
export async function createVersion(discussionId: string, raw: unknown): Promise<FieldErrors> {
  const user = await requireUser();
  const inputs = debateInputs.safeParse(raw);
  if (!inputs.success) return fieldErrors(inputs.error);
  const id = String(discussionId);
  if (!(await store.createVersion(getDb(), user.id, id, inputs.data))) throw new Error("No such discussion");
  redirect(`/discussions/${id}`);
}

/** "raise" changes only the cost limit. */
export type Control = "continue" | "pause" | "end" | "raise";

export async function controlDebate(
  versionId: string, control: Control, newLimit?: number,
): Promise<DebateView | null> {
  const user = await requireUser();
  const db = getDb();
  const id = String(versionId);
  if (newLimit !== undefined) await store.raiseCostLimit(db, user.id, id, Number(newLimit));
  if (control === "continue") await store.continueDebate(db, user.id, id);
  if (control === "pause") await store.pauseDebate(db, user.id, id);
  if (control === "end") await store.endDebate(db, user.id, id);
  return store.getVersionView(db, user.id, id);
}

/** null: it was not saved, for example because a model works on the debate now. */
export async function addComment(versionId: string, text: string): Promise<DebateView | null> {
  const user = await requireUser();
  const saved = await store.addComment(getDb(), user.id, String(versionId), String(text));
  return saved ? store.getVersionView(getDb(), user.id, String(versionId)) : null;
}

/** null: it was not saved. */
export async function editReplica(
  versionId: string, replicaId: string, text: string, later: "keep" | "remove",
): Promise<DebateView | null> {
  const user = await requireUser();
  if (later !== "keep" && later !== "remove") return null;
  const saved = await store.editReplica(getDb(), user.id, String(versionId), String(replicaId), String(text), later);
  return saved ? store.getVersionView(getDb(), user.id, String(versionId)) : null;
}

export async function renameDiscussion(id: string, title: string) {
  const user = await requireUser();
  await store.renameDiscussion(getDb(), user.id, String(id), String(title));
  refresh();
}

export async function deleteDiscussion(id: string) {
  const user = await requireUser();
  await store.deleteDiscussion(getDb(), user.id, String(id));
  refresh();
}

/** Gives the secret of the link, or null when the version is private now. */
export async function setSharing(versionId: string, on: boolean): Promise<string | null> {
  const user = await requireUser();
  if (!(await hasExtras(getDb()))) return null;
  return share(getDb(), user.id, String(versionId), on === true);
}

export async function savePersona(raw: unknown): Promise<{ saved: SavedPersona[] } | { errors: FieldErrors } | "full"> {
  const user = await requireUser();
  const persona = personaInputs.safeParse(raw);
  if (!persona.success) return { errors: fieldErrors(persona.error) };
  if (!(await hasExtras(getDb())) || !(await keepPersona(getDb(), user.id, persona.data))) return "full";
  return { saved: await listPersonas(getDb(), user.id) };
}

export async function deletePersona(id: string) {
  const user = await requireUser();
  if (await hasExtras(getDb())) await removePersona(getDb(), user.id, String(id));
  refresh();
}
