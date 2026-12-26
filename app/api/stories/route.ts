import { getDataSource } from '@/lib/data/static';

/** Built once at build time from the published data (religious steps hidden until approved). */
export const dynamic = 'force-static';

export async function GET() {
  return Response.json(await getDataSource().getStories());
}
