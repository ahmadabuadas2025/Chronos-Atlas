/**
 * Admin sign-in (next-auth 4, GitHub). Only logins in ADMIN_GITHUB_LOGINS may sign in; nobody
 * else ever needs to. JWT sessions (no database). Server only.
 */
import type { NextAuthOptions } from 'next-auth';
import { getServerSession } from 'next-auth';
import GitHubProvider from 'next-auth/providers/github';
import { authConfigured, isAdminLogin } from './admin';

export const authOptions: NextAuthOptions = {
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  session: { strategy: 'jwt', maxAge: 7 * 24 * 60 * 60 },
  providers: [
    GitHubProvider({
      clientId: process.env.AUTH_GITHUB_ID ?? '',
      clientSecret: process.env.AUTH_GITHUB_SECRET ?? '',
      // Only the public profile: the login is all we need.
      authorization: { params: { scope: 'read:user' } },
    }),
  ],
  callbacks: {
    // Refuse everyone not on the list (they never get a session).
    signIn: ({ profile }) => isAdminLogin((profile as { login?: string } | undefined)?.login),
    jwt: ({ token, profile }) => {
      const login = (profile as { login?: string } | undefined)?.login;
      if (login) token.login = login;
      return token;
    },
    session: ({ session, token }) => ({
      ...session,
      login: typeof token.login === 'string' ? token.login : null,
    }),
  },
};

/** The signed-in admin's login, or null (also when sign-in is not configured). */
export async function adminLogin(): Promise<string | null> {
  if (!authConfigured()) return null;
  const s = (await getServerSession(authOptions)) as { login?: string | null } | null;
  return s?.login && isAdminLogin(s.login) ? s.login : null;
}
