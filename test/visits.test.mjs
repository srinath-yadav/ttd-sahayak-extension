import assert from 'node:assert/strict';
import { validateVisit, visitFromTicket, pendingFromTickets, visitStats, sortVisits } from '../src/lib/visits.js';
import { PLACES, mapsUrl } from '../src/lib/places.js';

const NOW = new Date('2026-12-02T12:00:00+05:30').getTime();
const ist = (s) => new Date(s + '+05:30').getTime();

// --- Visits ---
const ok = validateVisit(
  { date: '2026-11-20', kind: '  Special  Entry Darshan ', people: '4', note: ' Smooth darshan ' },
  NOW
);
assert.equal(ok.ok, true);
assert.equal(ok.value.kind, 'Special Entry Darshan');
assert.equal(ok.value.people, 4);
assert.equal(ok.value.note, 'Smooth darshan');
assert.equal(validateVisit({ date: '2026-12-02' }, NOW).ok, true); // today is fine
assert.equal(validateVisit({ date: '2026-12-03' }, NOW).errors.date, 'vs_err_future');
assert.equal(validateVisit({ date: '' }, NOW).errors.date, 'pl_err_required');
assert.equal(validateVisit({ date: '1901-01-01' }, NOW).errors.date, 'vs_err_old');
assert.equal(validateVisit({ date: '2026-11-20', people: '0' }, NOW).errors.people, 'vs_err_people');
assert.equal(validateVisit({ date: '2026-11-20', people: '2.5' }, NOW).errors.people, 'vs_err_people');
assert.equal(validateVisit({ date: '2026-11-20', people: '' }, NOW).value.people, null);
assert.equal(validateVisit({ date: '2026-11-20', note: 'x'.repeat(500) }, NOW).value.note.length, 300);

// From a ticket: the IST calendar day, even for a late-night darshan
const tk = { no: 'TT123', at: ist('2026-11-10T23:30:00'), service: 'SED', pilgrims: 3 };
assert.deepEqual(visitFromTicket(tk), {
  id: 'tk-TT123',
  date: '2026-11-10',
  kind: 'SED',
  people: 3,
  note: '',
  fromTicket: 'TT123'
});

// Pending = past tickets not logged yet, newest first; upcoming ones are not offered
const tickets = [
  tk,
  { no: 'TT200', at: ist('2026-11-25T10:00:00'), service: 'Seva' },
  { no: 'TT300', at: ist('2026-12-10T10:00:00'), service: 'Future' }
];
assert.deepEqual(
  pendingFromTickets(tickets, [], NOW).map((t) => t.no),
  ['TT200', 'TT123']
);
assert.deepEqual(
  pendingFromTickets(tickets, [visitFromTicket(tk)], NOW).map((t) => t.no),
  ['TT200']
);

const visits = [{ date: '2025-05-01' }, { date: '2026-11-20' }, { date: '2026-01-14' }];
assert.deepEqual(visitStats(visits, NOW), { count: 3, thisYear: 2, first: '2025-05-01', last: '2026-11-20' });
assert.deepEqual(visitStats([], NOW), { count: 0, thisYear: 0, first: null, last: null });
assert.deepEqual(
  sortVisits(visits).map((v) => v.date),
  ['2026-11-20', '2026-01-14', '2025-05-01']
);

// --- Key places: map searches only ---
assert.ok(PLACES.length >= 6);
assert.ok(PLACES.every((p) => p.key.startsWith('plc_') && p.query && p.icon));
assert.equal(new Set(PLACES.map((p) => p.key)).size, PLACES.length);
const u = new URL(mapsUrl('Kalyana Katta, Tirumala'));
assert.equal(u.hostname, 'www.google.com');
assert.equal(u.searchParams.get('query'), 'Kalyana Katta, Tirumala');

console.log('all visits / places tests passed');
