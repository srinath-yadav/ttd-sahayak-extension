import assert from 'node:assert/strict';
import { parseSsd } from '../src/lib/ssd.js';

// Text as seen on tirumala.org (1 Dec 2026)
const s = parseSsd(
  'TIRUMALA UPDATES Slotted Sarva Darshan Running Slot:\n14 on 01-Dec-2026\nBalance tickets for 01-Dec-2026: 0\nNote: Live tickets status may vary'
);
assert.deepEqual(s, { slot: 14, slotDate: '01-Dec-2026', balance: 0, balanceDate: '01-Dec-2026' });
assert.equal(parseSsd('Balance tickets for 02-Dec-2026: 1250').balance, 1250);
assert.equal(parseSsd('nothing here'), null);
console.log('all SSD tests passed');
