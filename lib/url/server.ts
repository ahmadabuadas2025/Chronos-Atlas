import { parseUrlState, toSearchParams, type UrlState } from './state';

export type SearchParamsRecord = Record<string, string | string[] | undefined>;

/** Parse a page's `searchParams` prop into the initial store state. */
export async function initialStateFrom(
  searchParams: Promise<SearchParamsRecord>,
): Promise<UrlState> {
  return parseUrlState(toSearchParams(await searchParams));
}
