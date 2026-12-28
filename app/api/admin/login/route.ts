import { authConfigured, safeReturnPath } from '@/lib/auth/admin';

export const dynamic = 'force-dynamic';

/** Bookmark for admins: GitHub sign-in, then back to `to` (default: the English world map). */
export function GET(req: Request) {
  if (!authConfigured()) return new Response('Admin sign-in is not configured.', { status: 404 });
  const u = new URL(req.url);
  const to = safeReturnPath(u.searchParams.get('to') ?? '/en');
  const landing = `/api/admin/landing?to=${encodeURIComponent(to)}`;
  return Response.redirect(
    new URL(`/api/auth/signin/github?callbackUrl=${encodeURIComponent(landing)}`, u),
    302,
  );
}
