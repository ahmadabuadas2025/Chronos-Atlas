import { getDataSource } from '@/lib/data/static';
import { allCenturies } from '@/lib/events/century';

/**
 * One century's ranked events (built at build time, one JSON file per century; the CDN
 * caches them). Loaded on demand for the moment shown and its neighbours.
 */
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return allCenturies().map((c) => ({ century: String(c) }));
}

export async function GET(_: Request, { params }: { params: Promise<{ century: string }> }) {
  const c = Number((await params).century);
  return Response.json(await getDataSource().getCenturyEvents(c));
}
