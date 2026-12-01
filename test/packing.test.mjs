import assert from 'node:assert/strict';
import { packingList, HOT_FROM } from '../src/lib/packing.js';
import { COLD_BELOW } from '../src/lib/weather.js';

const keys = (w) => packingList(w).map((i) => i.key);
const BASE = ['pk_id', 'pk_booking', 'pk_dress', 'pk_meds'];

// No weather (offline / first run): just the basics
assert.deepEqual(keys(null), BASE);

// Mild clear day: nothing extra
assert.deepEqual(keys({ min: 20, max: 28, code: 0, dayCode: 0 }), BASE);

// Cold morning → warm clothes, tagged as weather-driven
const cold = packingList({ min: COLD_BELOW - 3, max: 24, code: 0, dayCode: 1 });
assert.deepEqual(cold.at(-1), { key: 'pk_warm', why: 'cold' });

// Rain now, or rain expected later in the day
assert.ok(keys({ min: 20, max: 26, code: 63, dayCode: 3 }).includes('pk_rain'));
assert.ok(keys({ min: 20, max: 26, code: 2, dayCode: 81 }).includes('pk_rain'));
assert.ok(keys({ min: 20, max: 26, code: 2, dayCode: 95 }).includes('pk_rain'));
assert.ok(!keys({ min: 20, max: 26, code: 45, dayCode: 3 }).includes('pk_rain')); // fog is not rain

// Hot day → water
assert.ok(keys({ min: 24, max: HOT_FROM, code: 0 }).includes('pk_water'));
assert.ok(!keys({ min: 24, max: HOT_FROM - 1, code: 0 }).includes('pk_water'));

// Everything at once, basics always first
assert.deepEqual(keys({ min: 12, max: 33, code: 61 }), [...BASE, 'pk_warm', 'pk_rain', 'pk_water']);

console.log('all packing tests passed');
