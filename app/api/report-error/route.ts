import { getDataSource } from '@/lib/data/static';
import { handleReport } from '@/lib/report/handler';
import { siteUrl } from '@/lib/seo/site';

/** "Report an error" → a GitHub issue (lib/report/handler.ts). Never cached. */
export const dynamic = 'force-dynamic';

let known: Promise<Set<string>> | null = null;
const records = () =>
  (known ??= getDataSource()
    .getChronicle()
    .then(
      (c) =>
        new Set([
          ...c.events.map((e) => `events/${e.id}`),
          ...c.figures.map((f) => `figures/${f.id}`),
          ...c.documents.map((d) => `documents/${d.id}`),
        ]),
    ));

export async function POST(req: Request) {
  return handleReport(req, {
    env: process.env,
    fetch,
    recordExists: async (ref) => (await records()).has(ref),
    siteUrl: siteUrl(),
  });
}
