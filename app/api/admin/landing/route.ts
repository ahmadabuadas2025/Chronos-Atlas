import { ADMIN_HINT_COOKIE, safeReturnPath } from '@/lib/auth/admin';
import { adminLogin } from '@/lib/auth/options';

export const dynamic = 'force-dynamic';

/** After signing in or out: set or clear the admin hint cookie, then go back. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const to = new URL(safeReturnPath(u.searchParams.get('to')), u);
  const admin = await adminLogin();
  const secure = u.protocol === 'https:' ? '; Secure' : '';
  const cookie = admin
    ? `${ADMIN_HINT_COOKIE}=1; Path=/; Max-Age=${7 * 24 * 3600}; SameSite=Lax${secure}`
    : `${ADMIN_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  return new Response(null, {
    status: 302,
    headers: { location: to.toString(), 'set-cookie': cookie, 'cache-control': 'no-store' },
  });
}
