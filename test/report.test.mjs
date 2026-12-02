import assert from 'node:assert/strict';
import { buildReport, healthLines, SOURCES } from '../src/lib/report.js';
import '../src/lib/form-health.js';

const NOW = Date.UTC(2026, 11, 2, 6, 0);
const health = {
  crowd: { ok: true, at: NOW - 12 * 60_000 },
  updates: { ok: false, at: NOW - 2 * 3600_000, error: 'Updates fetch failed: HTTP 500' }
};

const lines = healthLines(health, NOW);
assert.equal(lines.length, SOURCES.length);
assert.equal(lines[0], 'crowd: ok, 12 min ago');
assert.equal(lines[1], 'updates: FAILED (Updates fetch failed: HTTP 500), 2 h ago');
assert.equal(lines[2], 'ssd: not checked yet');

const r = buildReport({
  version: '1.4.0',
  lang: 'te',
  health,
  fillHealth: { ok: false, at: NOW - 5 * 60_000, path: '/pilgrim-details', inputs: 9, found: 1 },
  browser: 'Mozilla/5.0 Chrome/131',
  now: NOW
});
assert.equal(r.subject, 'TTD Sahayak 1.4.0 — problem report');
assert.match(r.body, /TTD Sahayak 1\.4\.0 · language te/);
assert.match(r.body, /form helper: COULD NOT READ FORM on \/pilgrim-details \(9 inputs, 1 recognised\), 5 min ago/);
// Never carries personal data — the function doesn't even accept pilgrims/contact
assert.doesNotMatch(r.body, /aadhaar|passport|@|\d{12}/i);
assert.doesNotThrow(() => buildReport({ version: '1', lang: 'en', now: NOW }));

// Form health heuristic
const H = globalThis.TTDSahayakFormHealth;
assert.equal(H.looksLikePilgrimForm('Step 2: Pilgrim Details — enter details of each pilgrim'), true);
assert.equal(H.looksLikePilgrimForm('Booking History'), false);
// The pilgrim form, but we recognised almost nothing → unreadable
assert.equal(H.formUnreadable({ pageText: 'Pilgrim Details', inputs: 10, contactFound: 1, rows: 0 }), true);
// Recognised fine → not flagged
assert.equal(H.formUnreadable({ pageText: 'Pilgrim Details', inputs: 10, contactFound: 5, rows: 2 }), false);
// Other pages, or the form still loading (few inputs) → never flagged
assert.equal(H.formUnreadable({ pageText: 'Slot calendar', inputs: 10, contactFound: 0, rows: 0 }), false);
assert.equal(H.formUnreadable({ pageText: 'Pilgrim Details', inputs: 2, contactFound: 0, rows: 0 }), false);

console.log('all report / form-health tests passed');
