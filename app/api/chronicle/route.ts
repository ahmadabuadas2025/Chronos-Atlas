import { getDataSource } from '@/lib/data/static';

/** Built once at build time from the published data (same review gating as the pages). */
export const dynamic = 'force-static';

export async function GET() {
  return Response.json(await getDataSource().getChronicle());
}
