// @ts-check
/**
 * World population estimates from Our World in Data (CC BY 4.0), which combines HYDE 3.3
 * (to 1799), Gapminder v7 (1800–1949) and UN WPP 2024 (1950–2023), into data/stats.json.
 * Also registers the map's other open sources (OWID, Natural Earth) in data/sources.json.
 *
 *   npm run data:import:population
 *
 * - Only the timeline's range (5000 BCE … 2023, no projections).
 * - The source's "year 0" (HYDE) is stored as 1 CE: our calendar has no year 0.
 * - Certainty: HYDE estimates low, Gapminder medium, UN WPP high.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './cliopatria.mjs';

const RAW = join(ROOT, 'data', 'raw', 'owid', 'population.csv');
const URL_CSV =
  'https://ourworldindata.org/grapher/population.csv?country=~OWID_WRL&v=1&csvType=full&useColumnShortNames=true';
const TODAY = new Date().toISOString().slice(0, 10);
const AGENT = {
  created_by: 'agent',
  agent_model: 'claude-opus-5-5',
  verified_by: null,
  review_status: 'draft',
  updated_at: TODAY,
};

const SOURCES = [
  {
    id: 'owid-population',
    kind: 'dataset',
    title:
      'Population (historical estimates), Our World in Data, based on HYDE 3.3, Gapminder and UN World Population Prospects',
    authors: [
      'Our World in Data',
      'Klein Goldewijk, K. (HYDE)',
      'Gapminder',
      'United Nations, DESA, Population Division',
    ],
    year: 2024,
    publisher: 'Our World in Data',
    url: 'https://ourworldindata.org/grapher/population',
    doi: null,
    license: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    version: 'HYDE 3.3 (2023); Gapminder v7 (2022); UN WPP 2024',
    accessed: 2026,
    ...AGENT,
  },
  {
    id: 'natural-earth',
    kind: 'dataset',
    title: 'Natural Earth: land polygons (1:110m and 1:50m)',
    authors: ['Natural Earth'],
    year: null,
    publisher: 'Natural Earth',
    url: 'https://www.naturalearthdata.com/',
    doi: null,
    license: { name: 'Public domain', url: 'https://www.naturalearthdata.com/about/terms-of-use/' },
    version: '5.1',
    accessed: 2026,
    ...AGENT,
  },
];

async function main() {
  if (!existsSync(RAW)) {
    mkdirSync(join(ROOT, 'data', 'raw', 'owid'), { recursive: true });
    const res = await fetch(URL_CSV, { headers: { 'User-Agent': 'chronos-atlas-data-script' } });
    if (!res.ok) throw new Error(`OWID download failed: ${res.status}`);
    writeFileSync(RAW, await res.text());
  }
  const lines = readFileSync(RAW, 'utf8').trim().split(/\r?\n/).slice(1);
  const world = lines
    .map((l) => l.split(','))
    .filter((c) => c[0] === 'World')
    .map((c) => ({ year: Number(c[2]), value: Number(c[3]) }))
    .filter((r) => r.year >= -5000 && r.year <= 2023 && Number.isFinite(r.value));

  const stats = world.map(({ year, value }) => {
    const y = year === 0 ? 1 : year;
    return {
      id: `population-world-${y < 0 ? `${-y}bce` : y}`,
      metric: 'population',
      scope: { kind: 'world', id: null },
      at: { kind: 'point', at: { year: y } },
      value,
      range: null,
      unit: 'people',
      method: 'estimated',
      ...AGENT,
      certainty: year < 1800 ? 'low' : year < 1950 ? 'medium' : 'high',
      source_ids: ['owid-population'],
    };
  });

  const statsPath = join(ROOT, 'data', 'stats.json');
  const others = JSON.parse(readFileSync(statsPath, 'utf8')).filter(
    (/** @type {any} */ s) => !s.id.startsWith('population-world-'),
  );
  writeFileSync(statsPath, JSON.stringify([...stats, ...others], null, 2) + '\n');

  const sourcesPath = join(ROOT, 'data', 'sources.json');
  const sources = JSON.parse(readFileSync(sourcesPath, 'utf8')).filter(
    (/** @type {any} */ s) => !SOURCES.some((n) => n.id === s.id),
  );
  writeFileSync(sourcesPath, JSON.stringify([...sources, ...SOURCES], null, 2) + '\n');
  console.log(
    `world population: ${stats.length} estimates (${world[0]?.year} … ${world.at(-1)?.year})`,
  );
}

await main();
