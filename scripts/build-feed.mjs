// Builds the data feed for the TTD Sahayak mobile web app (app/ on GitHub Pages).
// Phone browsers can't read TTD's sites directly (no CORS), so this runs every 30 minutes in
// GitHub Actions (.github/workflows/data-feed.yml) with the extension's own fetchers + parsers
// and publishes one data.json to the `feed` branch, read from raw.githubusercontent.com.
// If a source fails, its last good value from the previous feed is kept (with its own time).
//
// Run locally: node scripts/build-feed.mjs out-dir

import { mkdirSync, writeFileSync } from 'node:fs';
import { fetchBulletins } from '../src/lib/bulletin.js';
import { fetchUpdates } from '../src/lib/updates.js';
import { fetchSsd } from '../src/lib/ssd.js';
import { fetchFestivals } from '../src/lib/festivals.js';

const OUT = process.argv[2] || 'feed-out';
const PREVIOUS = 'https://raw.githubusercontent.com/srinath-yadav/ttd-sahayak-extension/feed/data.json';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function withRetry(run) {
  try {
    return await run();
  } catch {
    await sleep(8000);
    return run();
  }
}

const slim = ({
  id,
  publishedAt,
  link,
  compartments,
  compartmentsFull,
  directLine,
  darshanHours,
  pilgrims,
  tonsures,
  ladduLakh,
  hundiCrore
}) => ({
  id,
  publishedAt,
  link,
  compartments,
  compartmentsFull,
  directLine,
  darshanHours,
  pilgrims,
  tonsures,
  ladduLakh,
  hundiCrore
});

const SOURCES = {
  crowd: async () => {
    const list = await fetchBulletins(30);
    if (!list?.length) throw new Error('no bulletins');
    return { bulletin: slim(list[0]), history: list.map(slim) };
  },
  ssd: async () => {
    const ssd = await fetchSsd();
    if (!ssd) throw new Error('SSD status not found');
    return { ssd };
  },
  festivals: async () => ({ festivals: await fetchFestivals() }),
  updates: async () => ({
    updates: (await fetchUpdates()).map(({ id, title, text, link, soldOut, service, events }) => ({
      id,
      title,
      text,
      link,
      soldOut,
      service,
      events
    }))
  })
};

let previous = {};
try {
  const res = await fetch(PREVIOUS, { cache: 'no-store' });
  if (res.ok) previous = await res.json();
} catch {
  /* first run, or GitHub unreachable: start fresh */
}

const now = Date.now();
const feed = { v: 1, generatedAt: now, sources: {} };
for (const [name, run] of Object.entries(SOURCES)) {
  try {
    Object.assign(feed, await withRetry(run));
    feed.sources[name] = { ok: true, at: now };
  } catch (e) {
    const old = previous.sources?.[name];
    feed.sources[name] = { ok: false, at: old?.at ?? null, error: String(e.message || e).slice(0, 200) };
    // keep the last good data for this source
    for (const key of { crowd: ['bulletin', 'history'], ssd: ['ssd'], festivals: ['festivals'], updates: ['updates'] }[
      name
    ])
      if (previous[key] !== undefined) feed[key] = previous[key];
    console.warn(`✗ ${name}: ${feed.sources[name].error}`);
  }
}

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/data.json`, JSON.stringify(feed));
const okCount = Object.values(feed.sources).filter((s) => s.ok).length;
console.log(`feed: ${okCount}/${Object.keys(SOURCES).length} sources fresh, ${JSON.stringify(feed).length} bytes`);
for (const [n, s] of Object.entries(feed.sources))
  console.log(`${s.ok ? '✓' : '✗'} ${n}${s.ok ? '' : ' — ' + s.error}`);
// Fail the run (GitHub emails the owner) only when nothing at all could be fetched
if (!okCount) process.exit(1);
