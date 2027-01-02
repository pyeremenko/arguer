import { z } from "zod";
import { getDb } from "@/db";
import { runSuggestion } from "@/lib/debate/engine";
import { getCreditUsd } from "@/lib/debate/balance";
import { hasExtras } from "@/lib/debate/extras";
import { debateInputs } from "@/lib/debate/inputs";
import { callModel } from "@/lib/openrouter";
import { paidUser } from "@/lib/paid-request";

const inputs = z.object({ topic: debateInputs.shape.topic, language: debateInputs.shape.language });

/** Two personas for a topic, or the reason why there are none. */
export async function POST(request: Request) {
  const user = await paidUser(request);
  if (user instanceof Response) return user;
  const checked = inputs.safeParse(await request.json().catch(() => null));
  if (!checked.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const db = getDb();
  if (!(await hasExtras(db))) return Response.json({ error: "not_found" }, { status: 404 });
  const { topic, language } = checked.data;
  const creditUsd = await getCreditUsd(db, user.id);
  return Response.json(await runSuggestion({ db, callModel, userId: user.id, creditUsd }, topic, language));
}
