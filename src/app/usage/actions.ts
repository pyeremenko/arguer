"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import { isAdminEmail } from "@/lib/access";
import { addCredit, hasGrants } from "@/lib/debate/balance";
import { toUsd } from "@/lib/points";
import { requireUser } from "@/lib/session";
import { setAccess } from "@/lib/users";

/** Only for the admin. An empty or wrong number changes nothing. */
export async function addPoints(form: FormData) {
  if (!isAdminEmail((await requireUser()).email) || !(await hasGrants(getDb()))) return;
  const points = Number(String(form.get("points") ?? "").trim().replace(",", "."));
  await addCredit(getDb(), String(form.get("userId")), toUsd(points));
  refresh();
}

/** Only for the admin. Works at the next request of the person. */
export async function changeAccess(form: FormData) {
  if (!isAdminEmail((await requireUser()).email)) return;
  await setAccess(getDb(), String(form.get("userId")), form.get("allow") === "yes");
  refresh();
}
