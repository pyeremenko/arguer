"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import { isAdminEmail } from "@/lib/access";
import { addCredit, hasGrants } from "@/lib/debate/balance";
import { toUsd } from "@/lib/points";
import { requireUser } from "@/lib/session";

/** Only for the admin. An empty or wrong number changes nothing. */
export async function addPoints(form: FormData) {
  if (!isAdminEmail((await requireUser()).email) || !(await hasGrants(getDb()))) return;
  const points = Number(String(form.get("points") ?? "").trim().replace(",", "."));
  await addCredit(getDb(), String(form.get("userId")), toUsd(points));
  refresh();
}
