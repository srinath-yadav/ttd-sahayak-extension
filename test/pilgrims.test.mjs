import assert from 'node:assert/strict';
import { validatePilgrim, validateContact, ageFrom, maskId } from '../src/lib/LIB-pilgrims.js';

const NOW = new Date('2026-12-01T10:00:00');

// Age from date of birth (birthday later in the year not reached yet)
assert.equal(ageFrom('1985-06-15', NOW), 41);
assert.equal(ageFrom('1990-12-25', NOW), 35);

// Aadhaar: spaces/dashes removed, must be 12 digits
let r = validatePilgrim(
  { name: '  Ramesh   Kumar ', dob: '1985-06-15', gender: 'Male', idType: 'Aadhaar', idNumber: '1234 5678-9012' },
  NOW
);
assert.ok(r.ok);
assert.equal(r.value.name, 'Ramesh Kumar');
assert.equal(r.value.idNumber, '123456789012');
assert.equal(
  validatePilgrim({ name: 'A', dob: '1985-06-15', gender: 'Male', idType: 'Aadhaar', idNumber: '12345678901' }, NOW)
    .errors.idNumber,
  'pl_err_aadhaar'
);

// Passport / Voter ID upper-cased and pattern-checked
assert.equal(
  validatePilgrim({ name: 'L D', dob: '1990-02-20', gender: 'Female', idType: 'Passport', idNumber: 'k1234567' }, NOW)
    .value.idNumber,
  'K1234567'
);
assert.equal(
  validatePilgrim({ name: 'L D', dob: '1990-02-20', gender: 'Female', idType: 'Passport', idNumber: '12345678' }, NOW)
    .errors.idNumber,
  'pl_err_passport'
);
assert.ok(
  validatePilgrim({ name: 'V', dob: '2000-01-01', gender: 'Male', idType: 'Voter ID', idNumber: 'abc1234567' }, NOW).ok
);

// Required fields and name characters
const bad = validatePilgrim({ name: 'R2D2', dob: '', gender: 'X', idType: 'Aadhaar', idNumber: '' }, NOW);
assert.deepEqual(Object.keys(bad.errors).sort(), ['dob', 'gender', 'idNumber', 'name']);

// Contact
assert.equal(validateContact({ pincode: '5175', email: 'x' }).errors.pincode, 'pl_err_pincode');
assert.equal(validateContact({ email: 'a@b.in', pincode: '517 501' }).value.pincode, '517501');
assert.equal(validateContact({}).value.country, 'India');

// Masking never shows the full number
assert.equal(maskId('Aadhaar', '123456789012'), 'XXXX XXXX 9012');
assert.ok(!maskId('Passport', 'K1234567').includes('1234'));

console.log('all pilgrim tests passed');
