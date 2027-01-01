import { getDataSource } from '@/lib/data/static';

/** Every ranked event, light (the Events lane): built once at build time. */
export const dynamic = 'force-static';

export async function GET() {
  return Response.json(await getDataSource().getEventIndex());
}
