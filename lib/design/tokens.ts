/**
 * Design tokens, mirrored in app/globals.css (@theme). Keep the two in sync;
 * tokens.test.ts checks every documented text pairing meets its contrast target.
 */
export const colors = {
  obsidian: '#14110d',
  panel: '#1a1611',
  bronze: '#4a3d28',
  gold: '#c9a24a',
  goldBright: '#f0d48a',
  parchment: '#e9dcc0',
  parchmentMuted: '#b5a88c',
  ink: '#2b2116',
  inkMuted: '#5a4a36',
  terracotta: '#9c3d26',
  lapis: '#2f5d8a',
  jade: '#4f7a5c',
  porphyry: '#6b4a7a',
  islamicGreen: '#2f7a4f',
  /** Darker Islamic green for body text on parchment (the brand green is 3.85:1). */
  islamicGreenInk: '#245f3d',
  ocean: '#18232a',
  land: '#3a3125',
} as const;

export type ColorToken = keyof typeof colors;

export type Surface = 'dark' | 'parchment';

/** The colour roles each surface class sets in globals.css. */
export const surfaces: Record<
  Surface,
  { className: string; bg: ColorToken; fg: ColorToken; muted: ColorToken; accent: ColorToken }
> = {
  dark: {
    className: 'surface-dark',
    bg: 'panel',
    fg: 'parchment',
    muted: 'parchmentMuted',
    accent: 'gold',
  },
  parchment: {
    className: 'surface-parchment',
    bg: 'parchment',
    fg: 'ink',
    muted: 'inkMuted',
    accent: 'terracotta',
  },
};

export interface ContrastPair {
  fg: ColorToken;
  bg: ColorToken;
  /** What the pairing is used for; decides the target ratio. */
  use: 'text' | 'large-text' | 'non-text';
}

/** Minimum ratio per use (WCAG 2.1 AA: 1.4.3 text, 1.4.11 non-text). */
export const contrastTarget: Record<ContrastPair['use'], number> = {
  text: 4.5,
  'large-text': 3,
  'non-text': 3,
};

/** Every colour pairing the UI is allowed to use. */
export const contrastPairs: ContrastPair[] = [
  // Light on dark
  { fg: 'parchment', bg: 'obsidian', use: 'text' },
  { fg: 'parchment', bg: 'panel', use: 'text' },
  { fg: 'parchmentMuted', bg: 'obsidian', use: 'text' },
  { fg: 'parchmentMuted', bg: 'panel', use: 'text' },
  { fg: 'gold', bg: 'obsidian', use: 'text' },
  { fg: 'gold', bg: 'panel', use: 'text' },
  { fg: 'goldBright', bg: 'panel', use: 'text' },
  { fg: 'parchment', bg: 'ocean', use: 'text' },
  { fg: 'ink', bg: 'gold', use: 'text' },
  { fg: 'parchmentMuted', bg: 'panel', use: 'non-text' },
  // Dark on parchment
  { fg: 'ink', bg: 'parchment', use: 'text' },
  { fg: 'inkMuted', bg: 'parchment', use: 'text' },
  { fg: 'terracotta', bg: 'parchment', use: 'text' },
  { fg: 'lapis', bg: 'parchment', use: 'text' },
  { fg: 'islamicGreen', bg: 'parchment', use: 'large-text' },
  { fg: 'parchment', bg: 'islamicGreen', use: 'large-text' },
  { fg: 'islamicGreenInk', bg: 'parchment', use: 'text' },
  { fg: 'porphyry', bg: 'parchment', use: 'text' },
  { fg: 'inkMuted', bg: 'parchment', use: 'non-text' },
];

/**
 * One colour per continent row of the civilizations overview lane (timeline only; the map keeps
 * its colours). Bands are graphics: each is at least 3:1 against the dark panel, obsidian and
 * parchment (WCAG 1.4.11), tested in tokens.test.ts.
 */
export const CONTINENT_COLORS = {
  asia: '#b0603f',
  'west-asia': '#3a8257',
  africa: '#9a6b22',
  europe: '#5a76b0',
  americas: '#9a5a9e',
  oceania: '#2a7f84',
} as const;

/** Event topics (Events lane dots, events panel chips): each ≥ 3:1 on panel, obsidian and parchment. */
export const EVENT_TOPIC_COLORS = {
  'politics-war': '#b8563a',
  religion: '#3f8a5a',
  'science-technology': '#4f7fb8',
  'culture-art': '#a2579e',
  'economy-trade': '#9a7420',
  exploration: '#2a8288',
  disaster: '#8a7a6a',
} as const;
