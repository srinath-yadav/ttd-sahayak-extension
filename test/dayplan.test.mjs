import assert from 'node:assert/strict';
import { darshanDay, countdownParts, istDate, AFTER_MS } from '../src/lib/dayplan.js';

const at = Date.parse('2026-12-07T10:00:00+05:30'); // 10 am IST
const tk = { no: 'TT1', service: 'Special Entry Darshan', at, place: 'ATC circle', pilgrims: 3 };
const H = 3600_000;

assert.equal(istDate(at), '2026-12-07');
// Late night UTC is already the next day in IST
assert.equal(istDate(Date.parse('2026-12-06T20:00:00Z')), '2026-12-07');

// Day before → nothing; same day morning → counting down
assert.equal(darshanDay([tk], at - 20 * H), null);
let d = darshanDay([tk], at - 2.5 * H);
assert.equal(d.phase, 'before');
assert.equal(d.msLeft, 2.5 * H);
assert.deepEqual(countdownParts(d.msLeft), { h: 2, m: 30 });

// At / after the reporting time
assert.equal(darshanDay([tk], at + 30 * 60_000).phase, 'now');
assert.equal(darshanDay([tk], at + 3 * H).phase, 'after');
assert.equal(darshanDay([tk], at + AFTER_MS + 1), null);

// Picks today's earliest ticket that isn't over; ignores other days and junk
const early = { ...tk, no: 'TT0', at: at - 4 * H };
const other = { ...tk, no: 'TT9', at: at + 24 * H };
assert.equal(darshanDay([other, tk, early, null, { at: 'x' }], at - 5 * H).ticket.no, 'TT0');
assert.equal(darshanDay([other, tk, early], early.at + AFTER_MS + 1).ticket.no, 'TT1');
assert.equal(darshanDay([], at), null);
assert.equal(darshanDay(undefined, at), null);

assert.deepEqual(countdownParts(59_000), { h: 0, m: 0 });
assert.deepEqual(countdownParts(125 * 60_000), { h: 2, m: 5 });

console.log('dayplan tests passed');
