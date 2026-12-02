import assert from 'node:assert/strict';
import { ssdAlert } from '../src/lib/ssdalert.js';

const s = (balance, balanceDate = '02-Dec-2026', slot = 5) => ({ balance, balanceDate, slot });

// No tokens yet → nothing; tokens appear → 'open' once
let r = ssdAlert(null, s(0));
assert.equal(r.alert, null);
r = ssdAlert(r.state, s(18000));
assert.equal(r.alert, 'open');
r = ssdAlert(r.state, s(15000));
assert.equal(r.alert, null); // not again

// Falls to 15% of the day's max (2700 of 18000) → 'low' once
r = ssdAlert(r.state, s(2800));
assert.equal(r.alert, null);
r = ssdAlert(r.state, s(2600));
assert.equal(r.alert, 'low');
r = ssdAlert(r.state, s(900));
assert.equal(r.alert, null);
r = ssdAlert(r.state, s(0)); // all issued → quiet
assert.equal(r.alert, null);

// Next token date starts fresh
r = ssdAlert(r.state, s(20000, '03-Dec-2026'));
assert.equal(r.alert, 'open');
assert.equal(r.state.date, '03-Dec-2026');

// Small days use the 500 floor
let q = ssdAlert(null, s(1200));
assert.equal(q.alert, 'open');
q = ssdAlert(q.state, s(480));
assert.equal(q.alert, 'low');

// Missing data never alerts and keeps the old state
const keep = { date: '02-Dec-2026', max: 10, opened: true, low: false };
assert.deepEqual(ssdAlert(keep, null), { state: keep, alert: null });
assert.deepEqual(ssdAlert(keep, { balance: null, balanceDate: '02-Dec-2026' }), { state: keep, alert: null });

console.log('ssd alert tests passed');
