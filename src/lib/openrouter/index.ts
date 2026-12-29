import "server-only";
import { createClient } from "./client";
import type { CallModel } from "./types";

export const callModel: CallModel = (request, options) => {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");
  // The base address changes only in tests.
  return createClient(key, process.env.OPENROUTER_BASE_URL || undefined)(request, options);
};
