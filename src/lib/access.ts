/** The only person who sees all users and costs. Has access even if the list is empty. Never send it to the browser. */
export const ADMIN_EMAIL = "peter.yeremenko@gmail.com";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export const isAdminEmail = (email: string) => normalizeEmail(email) === ADMIN_EMAIL;

/** Authorization: who may use the site. An empty or missing list allows only the admin. */
export function isAllowedEmail(email: string | null | undefined, list = process.env.ALLOWED_EMAILS): boolean {
  if (!email) return false;
  const allowed = (list ?? "").split(",").map(normalizeEmail).filter(Boolean);
  return isAdminEmail(email) || allowed.includes(normalizeEmail(email));
}

/** Authentication: every Google account with a verified email may sign in. This gives no access yet. */
export const maySignIn = (profile: { email?: string | null; email_verified?: boolean | null } | undefined) =>
  profile?.email_verified === true && !!profile.email;
