/**
 * Stories as the player gets them (DataSource.getStories): each step resolved to its record's
 * text, time and place. Client-safe (no data imports).
 */
import type { TimePoint } from '@/lib/time/types';

export interface StoryText {
  en: string;
  ar: string | null;
}

export interface StoryStepView {
  id: string;
  time: TimePoint;
  /** From the referenced record: title (or name) and summary. */
  title: StoryText;
  summary: StoryText | null;
  /** Which record the caption comes from. */
  ref: { table: 'events' | 'era_bands' | 'polities' | 'deep_time_stages'; id: string };
  camera: { lon: number; lat: number; zoom: number } | null;
  /** The event's sourced place (the camera goes there when no camera is given). */
  place: { lon: number; lat: number } | null;
  focus: 'all' | 'islam' | 'prophets' | null;
  polityId: string | null;
  certainty: 'high' | 'medium' | 'low' | 'traditional';
  sourceIds: string[];
}

export interface StoryView {
  id: string;
  title: StoryText;
  zone: 'world' | 'deep';
  steps: StoryStepView[];
}

export const toTimePoint = (v: { year: number } | { ago: number }): TimePoint =>
  'year' in v ? { kind: 'year', year: v.year } : { kind: 'ago', yearsAgo: v.ago };
