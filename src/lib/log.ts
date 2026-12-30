/** A database error holds the whole query with the texts of the user. Only its cause is safe to log. */
export function errorText(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if (error.message.startsWith("Failed query")) {
    return `Database: ${error.cause instanceof Error ? error.cause.message : "query failed"}`;
  }
  return error.message;
}

/** Google Cloud reads this JSON from the output. An email alert looks for app "arguer" and severity ERROR. */
export function log(severity: "ERROR" | "WARNING", message: string) {
  if (process.env.NODE_ENV === "production") console.log(JSON.stringify({ severity, app: "arguer", message }));
  else console.error(message);
}
