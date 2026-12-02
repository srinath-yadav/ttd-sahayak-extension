import assert from 'node:assert/strict';
import { TEMPLES, LINKS } from '../src/lib/temples.js';
import { _strings } from '../src/lib/i18n.js';

// Every temple is sourced from tirumala.org and has a name in all five languages
for (const t of TEMPLES) {
  if (t.ttd === false) {
    // Non-TTD temples: no TTD source, and no distance or timings we couldn't verify
    assert.equal(t.src, undefined, t.key);
    assert.equal(t.km, undefined, t.key);
    assert.equal(t.hours, undefined, t.key);
    assert.equal(t.note, 'tmp_not_ttd', t.key);
  } else assert.ok(t.src.startsWith('https://www.tirumala.org/'), t.key);
  assert.ok(t.query.length > 5, t.key);
  for (const l of ['en', 'te', 'ta', 'hi', 'kn']) assert.ok(_strings[l][t.key], `${l}:${t.key}`);
  if (t.note) assert.ok(_strings.en[t.note], t.note);
  // Distance and hours only when TTD states them — never both missing AND no town/note
  assert.ok(t.km != null || t.town || t.note || t.hours, `${t.key} has nothing to show`);
  if (t.km != null) assert.ok(Number.isInteger(t.km) && t.km > 0 && t.km < 200);
}
assert.equal(new Set(TEMPLES.map((t) => t.key)).size, TEMPLES.length);
// Sorted nearest first: in-town temples, then by distance
const kms = TEMPLES.filter((t) => t.km != null).map((t) => t.km);
assert.deepEqual(
  kms,
  [...kms].sort((a, b) => a - b)
);
// Srikalahasti and Kanipakam are listed, clearly marked as not run by TTD
for (const name of [/kalahasti/i, /kanipakam/i]) {
  const t = TEMPLES.find((x) => name.test(x.query));
  assert.ok(t && t.ttd === false, String(name));
}

// Official links only
for (const [k, url] of Object.entries(LINKS)) {
  const host = new URL(url).hostname;
  assert.ok(
    ['www.tirumala.org', 'ttdevasthanams.ap.gov.in', 'tirupatibalaji.ap.gov.in'].includes(host),
    `${k}: ${host}`
  );
}

console.log('all temples / guide link tests passed');
