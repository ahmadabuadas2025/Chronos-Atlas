import { researchLabUrl } from '@/lib/auth/admin';
import { adminLogin } from '@/lib/auth/options';

export const dynamic = 'force-dynamic';

/** Is the visitor a signed-in admin? Asked only by browsers that carry the admin hint cookie. */
export async function GET() {
  const login = await adminLogin();
  return Response.json(
    login ? { admin: true, login, researchLab: researchLabUrl() } : { admin: false },
    { headers: { 'cache-control': 'private, no-store' } },
  );
}
