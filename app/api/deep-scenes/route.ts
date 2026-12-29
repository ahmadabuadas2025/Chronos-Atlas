import { getDataSource } from '@/lib/data/static';

/** The deep-time scenes' stages and their sources, built once at build time. */
export const dynamic = 'force-static';

export async function GET() {
  return Response.json(await getDataSource().getDeepTimeStages());
}
