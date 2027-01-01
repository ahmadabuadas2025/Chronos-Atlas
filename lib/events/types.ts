import type { SourceRef } from '@/lib/chronicle/select';
import type { AtlasEvent, EventTopic } from '@/lib/data/schema';
import type { Century } from './century';

/** GET /api/events/c/<century>: the century's ranked events and the sources they cite. */
export interface CenturyEvents {
  century: Century;
  events: AtlasEvent[];
  sources: (SourceRef & { tradition: 'islamic' | 'western' | null })[];
}

/** GET /api/events/index: every ranked event, light, for the Events lane. */
export interface EventIndexEntry {
  id: string;
  title: { en: string; ar: string | null };
  start: number;
  end: number;
  tier: 1 | 2 | 3;
  topic: EventTopic | null;
  regions: string[];
  type: 'event' | 'dev';
}
