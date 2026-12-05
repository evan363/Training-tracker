import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

const allowed = (process.env.ALLOWED_EMAIL ?? "").trim().toLowerCase();

// Local-only escape hatch for testing without Google. Ignored in production builds.
export const devBypass =
  process.env.NODE_ENV === "development" && process.env.DEV_AUTH_BYPASS === "1";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 90 }, // stay signed in on the phone
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    signIn({ profile }) {
      if (!allowed) return false;
      return profile?.email_verified === true && profile.email?.toLowerCase() === allowed;
    },
    authorized({ auth }) {
      if (devBypass) return true;
      return auth?.user?.email?.toLowerCase() === allowed && !!allowed;
    },
  },
});

/** Throws unless the request is from the allowed user. Use in every server action and route handler. */
export async function requireUser() {
  if (devBypass) return { email: allowed || "dev@local" };
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  if (!email || email !== allowed) throw new Error("Unauthorized");
  return { email };
}
