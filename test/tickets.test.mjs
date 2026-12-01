import assert from 'node:assert/strict';
import { parseTtdDateTime, parseBookingCard, reminderTimes, validateTicket } from '../src/lib/tickets.js';

const iso = (ms) => new Date(ms).toISOString();

// Dates are read as India time
assert.equal(iso(parseTtdDateTime('Feb 07, 2027 10:00 PM')), '2027-02-07T16:30:00.000Z');
assert.equal(iso(parseTtdDateTime('07-02-2027 09:30')), '2027-02-07T04:00:00.000Z');
assert.equal(iso(parseTtdDateTime('7 Feb 2027, 12 AM')), '2027-02-06T18:30:00.000Z');
assert.equal(parseTtdDateTime('soon'), null);

// Booking History card (expanded), as TTD shows it
const card = `BOOKING DATE & TIME
Nov 24, 2026
BOOKING NO.
IDJ24112621318571
Special Entry Darshan(Sri TT)
BOOKING STATUS
SUCCESS
NUMBER OF PILGRIM
1
Book Accommodation
Booking Details
PILGRIM NAME
Some Name
SEVA DATE & TIME
Feb 07, 2027 10:00 PM
REPORTING LOCATION
ATC circle
Payment Details`;
const b = parseBookingCard(card);
assert.equal(b.no, 'IDJ24112621318571');
assert.equal(b.service, 'Special Entry Darshan(Sri TT)');
assert.equal(b.status, 'SUCCESS');
assert.equal(b.pilgrims, 1);
assert.equal(iso(b.at), '2027-02-07T16:30:00.000Z');
assert.equal(b.place, 'ATC circle');
assert.ok(!('name' in b), 'pilgrim names are not stored');

// Collapsed card: no darshan date yet
const collapsed = parseBookingCard(card.split('Book Accommodation')[0]);
assert.equal(collapsed.at, null);

// Reminders: 7 PM IST the evening before, and 2 hours before
const [eve, soon] = reminderTimes(b.at);
assert.equal(iso(eve.when), '2027-02-06T13:30:00.000Z');
assert.equal(iso(soon.when), '2027-02-07T14:30:00.000Z');

// Manual add
assert.ok(validateTicket({ no: 'abc123', when: '2027-02-07 10:00' }).ok);
assert.equal(validateTicket({ no: '', when: 'x' }).errors.when, 'tk_err_when');

console.log('all ticket tests passed');
