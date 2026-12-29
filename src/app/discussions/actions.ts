"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { debateInputs, fieldErrors, type FieldErrors } from "@/lib/debate/inputs";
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

export type Control = "continue" | "pause" | "end";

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
