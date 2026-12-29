import { existsSync } from "node:fs";

/** Reads .env.local. Values that are already set in the shell win. */
export function loadLocalEnv() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
}
