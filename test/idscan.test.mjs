import assert from 'node:assert/strict';
import { parseIdText, verhoeffValid, mrzCheckDigit } from '../src/lib/idscan.js';

const NOW = new Date('2026-12-01T12:00:00+05:30');
// Fake numbers that pass the Verhoeff checksum — not real people
const AADHAAR = '234567890124';

assert.equal(verhoeffValid(AADHAAR), true);
assert.equal(verhoeffValid('234567890125'), false); // one digit off
assert.equal(verhoeffValid('98765432101X'), false);

// ICAO 9303 specimen check digits
assert.equal(mrzCheckDigit('L898902C3'), '6');
assert.equal(mrzCheckDigit('740812'), '2');

// --- Aadhaar front, typical OCR output (noise lines, Hindi labels) ---
const aadhaar = parseIdText(
  `GOVERNMENT OF INDIA
  ~ भारत सरकार
  RAVI KUMAR VAYALPATI
  जन्म तिथि/DOB: 14/08/1988
  पुरुष / MALE
  2345 6789 0124
  आधार - आम आदमी का अधिकार`,
  NOW
);
assert.deepEqual(aadhaar, {
  idType: 'Aadhaar',
  idNumber: AADHAAR,
  name: 'Ravi Kumar Vayalpati',
  dob: '1988-08-14',
  gender: 'Male'
});

// OCR read "O" for 0 and "l" for 1 inside the number; still recovered, checksum-verified
assert.equal(parseIdText('Sita Devi\nDOB: 01-01-1990\nFEMALE\n2345 6789 Ol24').idNumber, AADHAAR);

// Older Aadhaar with only the year of birth: never invent a date
const yob = parseIdText('Lakshmi Narayana\nYear of Birth : 1956\nFemale\n9876 5432 1012', NOW);
assert.equal(yob.dob, undefined);
assert.equal(yob.yob, 1956);
assert.equal(yob.gender, 'Female');
assert.equal(yob.idNumber, '987654321012');

// A 16-digit VID must not be read as an Aadhaar number; a bad checksum is rejected
assert.equal(parseIdText('VID : 9182 3746 5512 3344').idNumber, undefined);
// …even when the last 12 digits of the VID happen to pass the checksum
assert.equal(parseIdText('VID : 1111 3746 5512 3344').idNumber, undefined);
// Aadhaar and VID on the same card: the Aadhaar is picked, the VID ignored
assert.equal(parseIdText('VID : 9182 3746 5512 3344\n2345 6789 0124').idNumber, AADHAAR);
assert.equal(parseIdText('Ravi\nDOB: 01/01/1990\n2345 6789 0125').idNumber, undefined);

// --- Passport MRZ (ICAO specimen) ---
const pass = parseIdText(
  `REPUBLIC OF UTOPIA
  P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<
  L898902C36UTO7408122F1204159ZE184226B<<<<<10`,
  NOW
);
assert.deepEqual(pass, {
  idType: 'Passport',
  idNumber: 'L898902C3',
  name: 'Anna Maria Eriksson',
  dob: '1974-08-12',
  gender: 'Female'
});
// MRZ with a broken check digit → not trusted as a passport
assert.equal(
  parseIdText('P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C35UTO7408122F1204159ZE184226B<<<<<10').idType,
  undefined
);
// Born 2010 → 20xx century. Builds an MRZ line 2 field by field (ICAO 9303 TD3 layout)
const mrzLine2 = (no, nat, dob, sex, expiry) => {
  const cd = mrzCheckDigit;
  const opt = '<'.repeat(14);
  const body = `${no}${cd(no)}${nat}${dob}${cd(dob)}${sex}${expiry}${cd(expiry)}${opt}${cd(opt)}`;
  const final = cd(`${no}${cd(no)}${dob}${cd(dob)}${expiry}${cd(expiry)}${opt}${cd(opt)}`);
  return body + final;
};
const line2 = mrzLine2('Z1234567<', 'IND', '100515', 'F', '300101');
assert.equal(line2.length, 44);
const young = parseIdText(`P<INDRAO<<ANU<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<\n${line2}`, NOW);
assert.equal(young.dob, '2010-05-15');
assert.equal(young.idNumber, 'Z1234567');
assert.equal(young.name, 'Anu Rao');

// Real Tesseract output (vendored engine, headless Chrome, Dec 2026):
// leading "Z" read as "2", filler "<" read as K/L — the check digit recovers the number
const ocrCourier = parseIdText(
  'REPUBLIC OF INDIA PASSPORT\nP<INDRAO<<ANU<<<<<<<<<<<<<<<<<<L LLL LLL LLL\n21234567<1IND8808143M3001019<<<<<<<<<<K<<<<08\n',
  NOW
);
assert.equal(ocrCourier.idNumber, 'Z1234567');
assert.equal(ocrCourier.dob, '1988-08-14');
assert.equal(ocrCourier.name, 'Anu Rao');
// …but a digit that is genuinely wrong is never "corrected" into a passing number
assert.equal(
  parseIdText('P<INDRAO<<ANU<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<\n31234567<1IND8808143M3001019<<<<<<<<<<<<<<08').idType,
  undefined
);

// --- Voter ID (EPIC) ---
const voter = parseIdText(
  `ELECTION COMMISSION OF INDIA
  IDENTITY CARD
  ABC1234567
  Elector's Name : SRINIVASA RAO
  Father's Name : VENKATA RAO
  Sex : Male
  Date of Birth : 05/06/1979`,
  NOW
);
assert.deepEqual(voter, {
  idType: 'Voter ID',
  idNumber: 'ABC1234567',
  name: 'Srinivasa Rao',
  dob: '1979-06-05',
  gender: 'Male'
});
// EPIC digits misread as letters
assert.equal(parseIdText('XYZ12345O7').idNumber, 'XYZ1234507');

// Invalid calendar dates are dropped, not guessed
assert.equal(parseIdText('Ravi Kumar\nDOB: 31/02/1990\nMale').dob, undefined);

// Nothing recognisable → empty result, no crash
assert.deepEqual(parseIdText('blurry photo'), {});
assert.deepEqual(parseIdText(''), {});
assert.deepEqual(parseIdText(null), {});

console.log('all ID scan tests passed');
