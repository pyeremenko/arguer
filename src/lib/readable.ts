import { createHash } from "node:crypto";
import { isAdminEmail, normalizeEmail } from "./access";

// People who agreed that the admin may read their debates. The repository is public, so it holds only
// the SHA-256 of each email. To add a person who agreed:
// printf %s person@example.com | shasum -a 256   (lower case)
const readable = new Set([
  "9232cc73dc1430df101458728b53ab28fad1d9effda69bacb94e61bb84dcbc1d",
  "6682d91d2b54c7dae65733607754d803845b3e78e74651eeb0bddb4e25b390d6",
]);

/** Only for pages of the admin. The admin can also read their own debates there. */
export const isReadableEmail = (email: string, list = readable) =>
  isAdminEmail(email) || list.has(createHash("sha256").update(normalizeEmail(email)).digest("hex"));
