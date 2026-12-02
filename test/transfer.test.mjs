import assert from 'node:assert/strict';
import { encodeTickets, decodeTickets, transferUrl, importCodeFrom, APP_URL } from '../src/lib/transfer.js';

const now = Date.parse('2026-12-02T12:00:00+05:30');
const at = Date.parse('2026-12-07T10:00:00+05:30');
const tickets = [
  {
    no: 'TT2612070001',
    service: 'Special Entry Darshan',
    at,
    place: 'ATC circle',
    pilgrims: 3,
    qr: 'data:image/jpeg;base64,AAAA'
  },
  { no: 'TT2611010042', service: 'Sarva Darshan', at: now - 30 * 86400000, pilgrims: 4 }, // past: not sent
  {
    no: 'TT2612200009',
    service: 'Kalyanotsavam — తెలుగు',
    at: at + 13 * 86400000,
    place: 'Vaibhavotsava Mandapam',
    pilgrims: 2
  }
];

const code = encodeTickets(tickets, now);
assert.match(code, /^[A-Za-z0-9_-]+$/); // URL-safe
const back = decodeTickets(code);
assert.equal(back.length, 2);
assert.deepEqual(
  back.map((t) => [t.no, t.service, t.at, t.place, t.pilgrims]),
  [
    ['TT2612070001', 'Special Entry Darshan', at, 'ATC circle', 3],
    ['TT2612200009', 'Kalyanotsavam — తెలుగు', at + 13 * 86400000, 'Vaibhavotsava Mandapam', 2]
  ]
);
assert.ok(!code.includes('AAAA') && !JSON.stringify(back).includes('data:image')); // photos never travel

const url = transferUrl(tickets, now);
assert.ok(url.startsWith(`${APP_URL}#import=`));
assert.ok(url.length < 600, `QR payload stays small (${url.length})`);
assert.equal(importCodeFrom(new URL(url).hash), code);

// Nothing upcoming → no QR
assert.equal(encodeTickets([tickets[1]], now), null);
assert.equal(transferUrl([], now), null);

// At most 6 tickets
const many = Array.from({ length: 9 }, (_, i) => ({ no: `TT${i}`, service: 'SED', at: at + i * 86400000 }));
assert.equal(decodeTickets(encodeTickets(many, now)).length, 6);

// Malformed input never throws
for (const bad of ['', 'xx', '!!!', 'eyJhIjoxfQ', null, undefined]) assert.deepEqual(decodeTickets(bad), []);
assert.equal(importCodeFrom('#other=1'), null);
assert.equal(importCodeFrom('#import=<script>'), null);

console.log('transfer tests passed');
