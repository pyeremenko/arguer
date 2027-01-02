/** The only person who sees all users and costs. Always has access. Never send it to the browser. */
export const ADMIN_EMAIL = "peter.yeremenko@gmail.com";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export const isAdminEmail = (email: string) => normalizeEmail(email) === ADMIN_EMAIL;

/** Authentication: every Google account with a verified email may sign in. This gives no access yet: see users.ts. */
export const maySignIn = (profile: { email?: string | null; email_verified?: boolean | null } | undefined) =>
  profile?.email_verified === true && !!profile.email;
