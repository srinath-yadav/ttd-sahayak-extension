import assert from 'node:assert/strict';
import { digestWeek, weeklyDigest } from '../src/lib/digest.js';
import { notesSince, cmpVersion, NOTES } from '../src/lib/whatsnew.js';
import { ticketCalendarUrl } from '../src/lib/tickets.js';

const ist = (s) => new Date(s + '+05:30').getTime();

// --- When to send: Sunday from 6 PM IST ---
assert.equal(digestWeek(ist('2026-12-06T18:30:00')), '2026-12-06'); // Sunday evening
assert.equal(digestWeek(ist('2026-12-06T17:59:00')), null); // Sunday afternoon
assert.equal(digestWeek(ist('2026-12-07T19:00:00')), null); // Monday
assert.equal(digestWeek(ist('2026-12-06T23:59:00')), '2026-12-06');

// --- Digest contents ---
const NOW = ist('2026-12-06T19:00:00');
const day = (ymd, h) => ({ id: ymd, publishedAt: `${ymd}T08:00:00`, darshanHours: { min: h, max: h } });
const history = [
  // this week (30 Nov – 6 Dec): avg 10, quietest Tue 1 Dec (6 h)
  day('2026-12-06', 14),
  day('2026-12-05', 12),
  day('2026-12-04', 10),
  day('2026-12-03', 9),
  day('2026-12-02', 9),
  day('2026-12-01', 6),
  day('2026-11-30', 10),
  // week before: avg 6 → this week is busier
  day('2026-11-29', 6),
  day('2026-11-28', 6),
  day('2026-11-25', 6)
];
const updates = [
  {
    id: 1,
    title: 'Accommodation',
    text: 'Accommodation quota',
    service: 'accommodation',
    soldOut: false,
    events: [{ kind: 'opens', at: ist('2026-12-09T15:00:00') }]
  },
  {
    id: 2,
    title: 'SED',
    text: 'Special Entry Darshan',
    service: 'sed',
    soldOut: false,
    events: [{ kind: 'opens', at: ist('2026-12-08T10:00:00') }]
  },
  {
    id: 3,
    title: 'Later',
    text: 'x',
    service: 'other',
    soldOut: false,
    events: [{ kind: 'opens', at: ist('2026-12-20T10:00:00') }]
  }, // > 7 days
  {
    id: 4,
    title: 'Done',
    text: 'x',
    service: 'sed',
    soldOut: true,
    events: [{ kind: 'opens', at: ist('2026-12-08T11:00:00') }]
  }
];
const d = weeklyDigest({ history, updates, now: NOW });
assert.equal(d.crowd.avg, 10);
assert.equal(d.crowd.trend, 'up');
assert.deepEqual(d.crowd.quietest, { date: '2026-12-01', hours: 6 });
assert.equal(d.releases.count, 2);
assert.deepEqual(d.releases.first, { title: 'SED', at: ist('2026-12-08T10:00:00') });

// Respects the pilgrim's alert choices
const muted = weeklyDigest({ history, updates, now: NOW, settings: { muteServices: ['sed'] } });
assert.equal(muted.releases.count, 1);
assert.equal(muted.releases.first.title, 'Accommodation');

// No previous week → no trend; no data → no crowd line
assert.equal(weeklyDigest({ history: history.slice(0, 7), now: NOW }).crowd.trend, null);
assert.equal(weeklyDigest({ history: [], updates: [], now: NOW }).crowd, null);
assert.deepEqual(weeklyDigest({ now: NOW }).releases, { count: 0, first: null });

// --- What's new ---
assert.equal(cmpVersion('1.10.0', '1.9.0'), 1);
assert.equal(cmpVersion('1.4', '1.4.0'), 0);
const notes = { '1.4.0': ['a'], '1.5.0': ['b'], '2.0.0': ['c'] };
assert.deepEqual(notesSince(null, '1.5.0', notes), []); // fresh install → welcome screen instead
assert.deepEqual(
  notesSince('1.3.0', '1.5.0', notes).map((n) => n.version),
  ['1.5.0', '1.4.0']
);
assert.deepEqual(notesSince('1.5.0', '1.5.0', notes), []); // already seen
assert.deepEqual(notesSince('1.3.0', '1.3.0', notes), []); // notes for a future version stay hidden
assert.ok(Object.keys(NOTES).every((v) => /^\d+\.\d+\.\d+$/.test(v)));

// --- Ticket → Google Calendar ---
const url = new URL(
  ticketCalendarUrl(
    { no: 'TT1234567890', at: ist('2027-02-07T10:00:00'), place: 'ATC circle' },
    { title: '🙏 SED — Tirumala', details: 'Booking TT1234567890' }
  )
);
assert.equal(url.hostname, 'calendar.google.com');
assert.equal(url.searchParams.get('dates'), '20270207T043000Z/20270207T063000Z'); // 10–12 AM IST
assert.equal(url.searchParams.get('location'), 'ATC circle, Tirumala');
assert.equal(url.searchParams.get('text'), '🙏 SED — Tirumala');
assert.equal(
  new URL(ticketCalendarUrl({ at: ist('2027-02-07T10:00:00') }, { title: 'x', details: 'y' })).searchParams.has(
    'location'
  ),
  false
);

console.log('all digest / what-new / calendar tests passed');
