/**
 * Plain word lists shared by the schema and client code. Kept apart from lib/data/schema.ts so
 * a client component can use them without pulling Zod and every schema into the browser.
 */

/** The continent rows of the civilizations lane and the events' regions (the owner's grouping). */
export const continents = ['asia', 'west-asia', 'africa', 'europe', 'americas', 'oceania'] as const;
export type Continent = (typeof continents)[number];

/** What kind of change an event is (the events panel's category filter and colours). */
export const eventTopics = [
  'politics-war',
  'religion',
  'science-technology',
  'culture-art',
  'economy-trade',
  'exploration',
  'disaster',
] as const;
export type EventTopic = (typeof eventTopics)[number];

/** Where an event belongs on the continent rows; `world` for global ones. */
export const eventRegions = [...continents, 'world'] as const;
