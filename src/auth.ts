import "server-only";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { maySignIn, normalizeEmail } from "@/lib/access";

async function saveUser(email: string, name: string | null) {
  const [user] = await getDb()
    .insert(users)
    .values({ email, name })
    .onConflictDoUpdate({ target: users.email, set: { name } })
    .returning({ id: users.id });
  return user.id;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Firebase App Hosting is a reverse proxy. AUTH_URL sets the public address there.
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/sign-in", error: "/sign-in" },
  providers: [Google({ authorization: { params: { prompt: "select_account" } } })],
  callbacks: {
    // Only authentication. src/lib/session.ts checks on every request who may use the site.
    signIn: ({ profile }) => maySignIn(profile),
    async jwt({ token, account, profile }) {
      if (account && profile?.email) {
        token.userId = await saveUser(normalizeEmail(profile.email), profile.name ?? null);
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.userId as string;
      return session;
    },
  },
});
