import assert from 'node:assert/strict';
import {
  extractEvents,
  normalizeUpdate,
  serviceOf,
  SERVICES,
  parseWatchWords,
  matchesWatch,
  wantsAlert,
  WATCH_MAX
} from '../src/lib/updates.js';

const ist = (s) => new Date(s + '+05:30').getTime();

// Real update texts from the TTD portal (Dec 2026)
const vdd = extractEvents(
  'Vaikunta Dwara Darshanam – Electronic DIP registrations for 20.12.2026 (Vaikunta Ekadasi) and 21.12.2026 (Vaikunta Dwadasi) will be open from 01.12.2026 at 10:00 AM and will remain available until 05.12.2026 at 05:00 PM. The Electronic DIP results will be published on 07.12.2026 at 03:00 PM.'
);
assert.deepEqual(vdd, [
  { kind: 'opens', at: ist('2026-12-01T10:00:00') },
  { kind: 'closes', at: ist('2026-12-05T17:00:00') },
  { kind: 'results', at: ist('2026-12-07T15:00:00') }
]);

const cases = [
  [
    'Bookings for SRIVANI donations with Rs. 300/- Special Entry Darshan for the period 22.12.2026 to 29.12.2026 will be available from 28.11.2026 at 10:00 AM.',
    '2026-11-28T10:00:00'
  ],
  ['General Srivari Seva for the month of January 2027 will be released at 3 PM on 25.11.2026.', '2026-11-25T15:00:00'],
  ['quota for February-2027 will be available for booking w.e.f. 21.11.2026, 3:00 PM. Please', '2026-11-21T15:00:00'],
  [
    'donors for the month of February – 2027 will be available for booking w.e.f 23.11.2026 from 11:00 AM onwards',
    '2026-11-23T11:00:00'
  ],
  [
    'Homam Tickets for December-2026 will be available for booking w.e.f. 25.11.2026, 10.00 AM. Please',
    '2026-11-25T10:00:00'
  ],
  ['tickets for December-2026 will be available for booking w.e.f, 24.11.2026, 10:00 AM.', '2026-11-24T10:00:00'],
  [
    'Accommodation Quota for February-2027 will be available for booking w.e.f. 24.11.2026, 03:00 PM.',
    '2026-11-24T15:00:00'
  ]
];
for (const [text, expected] of cases) {
  const ev = extractEvents(text);
  assert.equal(ev.length, 1, text);
  assert.deepEqual(ev[0], { kind: 'opens', at: ist(expected) }, text);
}

// Same-day window: "between 10:00 a.m. and 4:00 p.m. on 03.12.2026"
assert.deepEqual(
  extractEvents(
    'Angapradakshinam Seva e-DIP ticket registrations for locals (only) for 05.12.2026 (Saturday) will be available between 10:00 a.m. and 4:00 p.m. on 03.12.2026.'
  ),
  [
    { kind: 'opens', at: ist('2026-12-03T10:00:00') },
    { kind: 'closes', at: ist('2026-12-03T16:00:00') }
  ]
);

// Seva e-DIP: results and the payment deadline ("12 noon")
assert.deepEqual(
  extractEvents(
    'Registration from 18.12.2026 at 10:00 AM till 20.12.2026 at 10:00 AM. Results on 20.12.2026 at 06:00 PM. Selected devotees must complete payment before 12 noon on 22.12.2026.'
  ),
  [
    { kind: 'opens', at: ist('2026-12-18T10:00:00') },
    { kind: 'closes', at: ist('2026-12-20T10:00:00') },
    { kind: 'results', at: ist('2026-12-20T18:00:00') },
    { kind: 'pay', at: ist('2026-12-22T12:00:00') }
  ]
);

// Sold-out detection + markdown links
const done = normalizeUpdate({
  id: 143,
  cta: 'Special Entry Darshan',
  data: 'Special Entry Darshan (Rs.300) tickets for February-2027 have been completed. '
});
assert.equal(done.soldOut, true);
const linked = normalizeUpdate({
  id: 95,
  cta: 'Sri PAT Virtual Seva',
  data: 'Please [Click Here](/virtual-seva/seva-instructions?x=1) **now**'
});
assert.equal(linked.link, 'https://ttdevasthanams.ap.gov.in/home/dashboard');
assert.equal(linked.text, 'Please Click Here now');
assert.equal(extractEvents('Thomalaseva: 800013 Archana: 790332').length, 0);

// Which service an announcement is about (drives per-service alerts)
const svcCases = [
  [
    'Accommodation',
    'Accommodation Quota for February-2027 will be available for booking w.e.f. 24.11.2026, 03:00 PM.',
    'accommodation'
  ],
  [
    'Angapradakshinam',
    'Angapradakshinam Seva e-DIP ticket registrations for locals (only) for 05.12.2026',
    'angapradakshinam'
  ],
  ['Vaikunta Dwara Darshanam', 'Vaikunta Dwara Darshanam – Electronic DIP registrations for 20.12.2026', 'edip'],
  ['Arjitha Seva', 'Arjitha Seva e-DIP registration for March 2027 from 18.12.2026 at 10:00 AM', 'edip'],
  ['SRIVANI', 'Bookings for SRIVANI donations with Rs. 300/- Special Entry Darshan for the period', 'sed'],
  ['Special Entry Darshan', 'Special Entry Darshan (Rs.300) tickets for February-2027', 'sed'],
  [
    'Srivari Seva',
    'General Srivari Seva for the month of January 2027 will be released at 3 PM on 25.11.2026.',
    'srivari_seva'
  ],
  ['Homam', 'Homam Tickets for December-2026 will be available for booking', 'seva'],
  ['Sri PAT Virtual Seva', 'Kalyanotsavam virtual seva tickets', 'seva'],
  ['Aged & Differently Abled', 'Darshan quota for Aged and Differently Abled for March 2027', 'special'],
  ['Notice', 'Devotees are requested to note the change in timings.', 'other']
];
for (const [title, text, want] of svcCases) assert.equal(serviceOf(title, text), want, title);
assert.equal(serviceOf('', 'managed by the dip team'), 'other'); // "managed" isn't "aged", "the dip" isn't e-DIP
assert.ok(svcCases.every(([, , k]) => SERVICES.includes(k)));
assert.equal(normalizeUpdate({ id: 1, cta: 'Accommodation', data: 'Accommodation quota' }).service, 'accommodation');

// Keyword watch: typed text → clean word list
assert.deepEqual(parseWatchWords(' Kalyanotsavam,  Tirumala   rooms ,,a, KALYANOTSAVAM '), [
  'kalyanotsavam',
  'tirumala rooms'
]);
assert.deepEqual(parseWatchWords(''), []);
assert.deepEqual(parseWatchWords(null), []);
assert.equal(parseWatchWords(Array.from({ length: 20 }, (_, i) => `word${i}`).join(',')).length, WATCH_MAX);
assert.equal(parseWatchWords('x'.repeat(80))[0].length, 40);

const kalyan = {
  title: 'Arjitha Seva',
  text: 'Kalyanotsavam tickets for March 2027 will be released',
  service: 'seva'
};
const rooms = { title: 'Accommodation', text: 'Accommodation Quota for February-2027', service: 'accommodation' };
assert.equal(matchesWatch(kalyan, []), true); // no words = everything
assert.equal(matchesWatch(kalyan, ['kalyanotsavam']), true);
assert.equal(matchesWatch(rooms, ['kalyanotsavam']), false);
assert.equal(matchesWatch(rooms, ['kalyanotsavam', 'accommodation']), true);

// wantsAlert = service not muted AND matches the watch words
assert.equal(wantsAlert(kalyan, {}), true);
assert.equal(wantsAlert(kalyan, { muteServices: ['seva'] }), false);
assert.equal(wantsAlert(kalyan, { watchWords: ['kalyanotsavam'] }), true);
assert.equal(wantsAlert(rooms, { watchWords: ['kalyanotsavam'] }), false);
assert.equal(wantsAlert(kalyan, { muteServices: ['seva'], watchWords: ['kalyanotsavam'] }), false); // mute wins
// Old cached updates without a `service` field are classified on the fly
assert.equal(wantsAlert({ title: 'Accommodation', text: 'rooms' }, { muteServices: ['accommodation'] }), false);

console.log('all update parser tests passed');
