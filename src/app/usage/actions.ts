"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import { isAdminEmail } from "@/lib/access";
import { hasExtras, setMonthlyLimit } from "@/lib/debate/extras";
import { requireUser } from "@/lib/session";

/** Only for the admin. An empty text brings the default back. A wrong one changes nothing. */
export async function setLimit(form: FormData) {
  if (!isAdminEmail((await requireUser()).email) || !(await hasExtras(getDb()))) return;
  const value = String(form.get("limit") ?? "").trim().replace(",", ".");
  const usd = value === "" ? null : Number(value);
  if (usd === null || Number.isFinite(usd)) await setMonthlyLimit(getDb(), String(form.get("userId")), usd);
  refresh();
}
