// Weekly check against TTD's LIVE sites: runs the extension's own fetchers + parsers and fails
// if a source stops parsing (TTD changed a page) — so we find out before pilgrims do.
// Run: node scripts/live-check.mjs   (also runs weekly in .github/workflows/live-check.yml)

import { fetchBulletins } from '../src/lib/bulletin.js';
import { fetchUpdates } from '../src/lib/updates.js';
import { fetchSsd } from '../src/lib/ssd.js';
import { fetchFestivals } from '../src/lib/festivals.js';

const results = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// TTD's sites are sometimes slow: retry a NETWORK failure once (a parse failure is never retried)
async function withRetry(run) {
  try {
    return await run();
  } catch {
    await sleep(8000);
    return run();
  }
}
async function check(name, run, verify) {
  try {
    const data = await withRetry(run);
    const problem = verify(data);
    results.push({ name, ok: !problem, detail: problem || 'ok' });
  } catch (e) {
    results.push({ name, ok: false, detail: String(e.message || e) });
  }
}

await check(
  'Crowd bulletin (news.tirumala.org)',
  () => fetchBulletins(3),
  (list) => {
    if (!list?.length) return 'no bulletins returned';
    const b = list[0];
    if (!b.darshanHours && b.compartments == null && !b.compartmentsFull && !b.directLine)
      return `latest post "${b.id}" parsed with no darshan time and no compartments — format changed?`;
    if (b.pilgrims == null) return `latest post "${b.id}" has no pilgrim count — format changed?`;
    return null;
  }
);

await check(
  'Booking updates (ttdevasthanams.ap.gov.in)',
  () => fetchUpdates(),
  (list) => {
    if (!list?.length) return 'no announcements returned';
    if (list.some((u) => !u.title || !u.text)) return 'announcement without title/text — feed shape changed?';
    return null;
  }
);

await check(
  'Free SSD tokens (www.tirumala.org)',
  () => fetchSsd(),
  (ssd) => (!ssd ? 'running slot / balance not found on the home page — format changed?' : null)
);

await check(
  'Festival list (news.tirumala.org)',
  () => fetchFestivals(),
  (list) => (Array.isArray(list) ? null : 'festival fetch did not return a list')
);

for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}: ${r.detail}`);
const failed = results.filter((r) => !r.ok);
if (failed.length) {
  console.error(`\n${failed.length} source(s) need attention.`);
  process.exit(1);
}
console.log('\nAll live sources parse correctly.');
