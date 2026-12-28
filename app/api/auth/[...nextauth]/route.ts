import NextAuth from 'next-auth';
import { authConfigured } from '@/lib/auth/admin';
import { authOptions } from '@/lib/auth/options';

export const dynamic = 'force-dynamic';

const handler = NextAuth(authOptions);
const off = () => new Response('Not found', { status: 404 });

/** Admin sign-in only; 404 when GitHub OAuth is not configured. */
export const GET = (req: Request, ctx: unknown) => (authConfigured() ? handler(req, ctx) : off());
export const POST = (req: Request, ctx: unknown) => (authConfigured() ? handler(req, ctx) : off());
