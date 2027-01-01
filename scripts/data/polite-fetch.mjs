// @ts-check
/**
 * One polite HTTP client for the data scripts: one request at a time, at most one a second,
 * the project user-agent, Retry-After obeyed on 429/503 (and on the MediaWiki API's
 * "ratelimited"/"maxlag" bodies), a stop after 3 refusals in a row (exit 2) and below
 * 1.0 GB of free memory (exit 3). 401/403 and other errors return null: a page that refuses
 * is never retried or worked around (the caller records the gap).
 */
import { freemem } from 'node:os';

export const UA = 'chronos-atlas-data-script/0.1 (open-source history atlas)';
const MIN_GAP_MS = 1000;
const MAX_REFUSALS = 3;
const MIN_FREE_BYTES = 1.0 * 1024 ** 3;

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
let refusals = 0;
export const stats = { requests: 0, refused: 0, failed: /** @type {string[]} */ ([]) };

/**
 * @param {string} url
 * @param {{ json?: boolean, onStop?: () => void, userAgent?: string }} [opts]
 * @returns {Promise<any>} parsed JSON (json: true, the default) or text; null on an error status
 */
export async function politeGet(url, opts = {}) {
  const { json = true, onStop = () => {}, userAgent = UA } = opts;
  for (;;) {
    if (freemem() < MIN_FREE_BYTES) {
      onStop();
      console.error(`paused: ${(freemem() / 1024 ** 3).toFixed(2)} GB free (< 1.0 GB)`);
      process.exit(3);
    }
    const wait = last + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    stats.requests++;
    let res;
    try {
      res = await fetch(url, { headers: { 'User-Agent': userAgent } });
    } catch (e) {
      console.error(`network error (${String(e)}), retrying in 5 s`);
      await sleep(5000);
      continue;
    }
    let refusedFor = null;
    if (res.status === 429 || res.status === 503) {
      refusedFor = Number(res.headers.get('retry-after')) || 2 ** (refusals + 1);
    } else if (res.ok) {
      const body = json ? await res.json() : await res.text();
      const code = json ? body?.error?.code : null;
      if (code !== 'ratelimited' && code !== 'maxlag') {
        refusals = 0;
        return body;
      }
      refusedFor = Number(res.headers.get('retry-after')) || 2 ** (refusals + 1);
    } else {
      console.error(`HTTP ${res.status} for ${url}: skipped, not retried`);
      stats.failed.push(`${res.status} ${url}`);
      refusals = 0;
      return null;
    }
    refusals++;
    stats.refused++;
    console.error(`refused (${refusals} in a row), Retry-After ${refusedFor} s`);
    if (refusals >= MAX_REFUSALS) {
      onStop();
      console.error(`stopping after ${MAX_REFUSALS} refusals in a row`);
      process.exit(2);
    }
    await sleep(refusedFor * 1000);
  }
}
