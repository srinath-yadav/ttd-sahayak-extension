import assert from 'node:assert/strict';
import { tripMessage } from '../src/lib/trip.js';

const S = {
  trip_title: '🙏 Our Tirumala trip',
  trip_carry: 'Carry',
  trip_via: 'Planned with TTD Sahayak: {link}',
  dd_people: '{n} pilgrim(s)',
  tk_report_at: 'Report at {p}',
  pk_id: 'Original ID',
  pk_booking: 'Booking printout',
  pk_dress: 'Traditional dress'
};
const tr = (k, v = {}) => S[k].replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');
const at = Date.parse('2026-12-07T10:00:00+05:30');
const m = tripMessage(
  { no: 'TT123', service: 'Special Entry Darshan', at, place: 'ATC circle', pilgrims: 3 },
  { tr, link: 'https://x.test' }
);

assert.ok(m.plain.startsWith('🙏 Our Tirumala trip\n📅 '));
assert.match(m.plain, /7 Dec/);
assert.match(m.plain, /10:00/);
assert.match(m.plain, /🎟 Special Entry Darshan · 3 pilgrim\(s\)/);
assert.match(m.plain, /📍 Report at ATC circle/);
assert.match(m.plain, /✅ Carry: Original ID; Booking printout; Traditional dress/);
assert.ok(!m.plain.includes('TT123')); // never shares the ticket number
assert.ok(m.text.endsWith('Planned with TTD Sahayak: https://x.test'));
assert.equal(m.subject, '🙏 Our Tirumala trip');

// No place, no pilgrims, no link
const n = tripMessage({ service: 'Sarva Darshan', at }, { tr });
assert.ok(!n.plain.includes('📍'));
assert.match(n.plain, /🎟 Sarva Darshan$/m);
assert.equal(n.text, n.plain);
assert.equal(tripMessage(null, { tr }), null);

console.log('trip tests passed');
