import assert from 'node:assert/strict';
import { pilgrimChips, contactChips, hasContact } from '../src/lib/quickcopy.js';

const now = new Date('2026-12-02T12:00:00');
const p = {
  id: 'p1',
  name: 'Ravi Kumar',
  dob: '1980-04-12',
  gender: 'Male',
  idType: 'Aadhaar',
  idNumber: '234567890124'
};
const chips = pilgrimChips(p, now);
assert.deepEqual(
  chips.map((c) => c.key),
  ['name', 'age', 'gender', 'idType', 'idNumber']
);
assert.equal(chips[1].value, '46');
const id = chips.find((c) => c.key === 'idNumber');
assert.equal(id.value, '234567890124'); // full number is what gets copied…
assert.equal(id.show, 'XXXX XXXX 0124'); // …but the screen shows it masked
assert.equal(chips.find((c) => c.key === 'gender').i18n, 'pl_male');
// Dropdown fields in TTD's forms are for reference (picked by hand), not copied
assert.deepEqual(
  chips.filter((c) => c.pick).map((c) => c.key),
  ['gender', 'idType']
);
assert.deepEqual(
  chips.filter((c) => !c.pick).map((c) => c.key),
  ['name', 'age', 'idNumber']
);

// Missing details are skipped
assert.deepEqual(
  pilgrimChips({ name: 'Sita' }, now).map((c) => c.key),
  ['name']
);
assert.deepEqual(pilgrimChips(null), []);

const c = contactChips({
  email: 'a@b.in',
  mobile: '9876543210',
  city: 'Hyderabad',
  pincode: '500001',
  state: '',
  extra: 'x'
});
assert.deepEqual(
  c.map((x) => x.key),
  ['email', 'mobile', 'city', 'pincode']
);
assert.deepEqual(
  contactChips({ country: 'India', state: 'Telangana', city: 'X' })
    .filter((x) => x.pick)
    .map((x) => x.key),
  ['country', 'state']
);
assert.equal(hasContact({}), false);
assert.equal(hasContact({ email: 'a@b.in' }), true);

console.log('quick copy tests passed');
