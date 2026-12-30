export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/** An empty or missing list allows nobody. */
export function isAllowedEmail(
  email: string | null | undefined,
  list = process.env.ALLOWED_EMAILS,
): boolean {
  if (!email) return false;
  const allowed = (list ?? "").split(",").map(normalizeEmail).filter(Boolean);
  return allowed.includes(normalizeEmail(email));
}

/** The first email on the list is the owner, who pays and sees the costs. */
export function isOwnerEmail(email: string, list = process.env.ALLOWED_EMAILS): boolean {
  const owner = normalizeEmail((list ?? "").split(",")[0]);
  return owner !== "" && normalizeEmail(email) === owner;
}

export function maySignIn(
  profile: { email?: string | null; email_verified?: boolean | null } | undefined,
  list = process.env.ALLOWED_EMAILS,
): boolean {
  return profile?.email_verified === true && isAllowedEmail(profile.email, list);
}
