/**
 * "Report an error": what a report may contain and the GitHub issue it becomes. Pure (the
 * route is app/api/report-error/route.ts). Nothing about the reporter is collected: no name,
 * no email, no IP address in the issue.
 */
import { z } from 'zod';

export const reportInput = z
  .object({
    /** "events/<id>", "figures/<id>" or "documents/<id>". */
    record: z.string().regex(/^(events|figures|documents)\/[a-z0-9]+(?:-[a-z0-9]+)*$/),
    /** The record's title as shown (for the issue title). */
    title: z.string().trim().min(1).max(200),
    message: z.string().trim().min(10).max(2000),
    /** Optional source that shows the right fact. */
    source: z.union([z.literal(''), z.url({ protocol: /^https?$/ }).max(500)]).default(''),
    /** The page the report was made on (path and query, no origin). */
    page: z
      .string()
      .max(500)
      .regex(/^\/[^\s]*$/),
    locale: z.enum(['en', 'ar']),
    /** Honeypot: people never see it, so it stays empty. */
    website: z.string().max(0).default(''),
  })
  .strict();

export type ReportInput = z.infer<typeof reportInput>;

/** No @mentions (they would notify people) and no HTML; the text stays readable. */
export function neutralize(s: string): string {
  return s.replace(/@/g, '@​').replace(/</g, '&lt;').replace(/\r\n?/g, '\n');
}

const quote = (s: string) =>
  neutralize(s)
    .split('\n')
    .map((l) => `> ${l}`)
    .join('\n');

export function buildIssue(
  r: ReportInput,
  siteUrl: string,
): { title: string; body: string; labels: string[] } {
  const page = `${siteUrl.replace(/\/$/, '')}${r.page}`;
  return {
    title: `Error report: ${r.record} — ${neutralize(r.title).slice(0, 120)}`,
    body: [
      `**Record:** \`${r.record}\` (data/${r.record.split('/')[0]}.json)`,
      `**Page:** ${page}`,
      `**Language:** ${r.locale}`,
      '',
      '**Report:**',
      quote(r.message),
      '',
      r.source
        ? `**Suggested source:** ${neutralize(r.source)}`
        : '**Suggested source:** none given',
      '',
      '---',
      'Sent with the site’s "Report an error" button. No personal data was collected. Check the record against its sources before changing anything.',
    ].join('\n'),
    labels: ['error-report'],
  };
}
