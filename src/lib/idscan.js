// Turns the text that OCR read from an ID photo into pilgrim fields.
// Pure and offline. Every value is a suggestion: the pilgrim reviews the form before saving.
//   Passport → the machine-readable zone (MRZ), with its check digits verified
//   Aadhaar  → 12-digit number verified with the Verhoeff checksum (16-digit VIDs are ignored)
//   Voter ID → EPIC number (3 letters + 7 digits)

// ---- Verhoeff checksum (used by Aadhaar) ----
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]
];
export function verhoeffValid(num) {
  const s = String(num);
  if (!/^\d+$/.test(s)) return false;
  let c = 0;
  [...s].reverse().forEach((ch, i) => (c = D[c][P[i % 8][Number(ch)]]));
  return c === 0;
}

// ---- ICAO 9303 check digit (passports) ----
export function mrzCheckDigit(field) {
  const val = (ch) => (ch === '<' ? 0 : /\d/.test(ch) ? Number(ch) : ch.charCodeAt(0) - 55); // A=10
  const w = [7, 3, 1];
  return String([...field].reduce((sum, ch, i) => sum + val(ch) * w[i % 3], 0) % 10);
}

const titleCase = (s) =>
  s
    .toLowerCase()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase())
    .trim();
const cleanName = (s) => {
  const n = String(s)
    .replace(/[^A-Za-z .]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return n === n.toUpperCase() ? titleCase(n) : n;
};
const pad = (n) => String(n).padStart(2, '0');
const isoDate = (y, m, d) => {
  const iso = `${y}-${pad(m)}-${pad(d)}`;
  const t = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.getUTCMonth() + 1 === Number(m) ? iso : null;
};

// OCR mixes up look-alike characters inside numbers: O→0, I/l/|→1, S→5, B→8, Z→2
const fixDigits = (s) =>
  s
    .replace(/[OoQD]/g, '0')
    .replace(/[Il|!]/g, '1')
    .replace(/S/g, '5')
    .replace(/B/g, '8')
    .replace(/Z/g, '2');

// Passport number field (9 chars) whose check digit must match. If OCR read the leading
// letter as a look-alike digit (Z→2, S→5 …), try the letter — accepted only if the check digit passes.
const DIGIT_TO_LETTER = { 2: 'Z', 5: 'S', 8: 'B', 0: 'O', 1: 'I', 6: 'G' };
function passportNumber(field, check) {
  const candidates = [field];
  if (DIGIT_TO_LETTER[field[0]]) candidates.push(DIGIT_TO_LETTER[field[0]] + field.slice(1));
  return candidates.find((c) => mrzCheckDigit(c) === check) ?? null;
}

function parseMrz(text, now) {
  const lines = text
    .toUpperCase()
    .replace(/[«‹]/g, '<')
    .split('\n')
    .map((l) => l.replace(/\s/g, ''))
    .filter((l) => l.length >= 30 && l.includes('<'));
  const i = lines.findIndex((l) => /^P[A-Z<][A-Z<]{3}[A-Z<]+$/.test(l));
  if (i < 0 || !lines[i + 1]) return null;
  // OCR often reads the "<" filler as K / L / C: a trailing run of those is filler, not name
  const l1 = lines[i].replace(/[<KLC]{3,}$/, (run) => (run.includes('<') ? '<' : run));
  const l2 = lines[i + 1];
  const dob = fixDigits(l2.slice(13, 19));
  if (mrzCheckDigit(dob) !== fixDigits(l2[19] ?? '')) return null;
  const no = passportNumber(l2.slice(0, 9), fixDigits(l2[9] ?? ''));
  if (!no) return null;
  const [surname = '', given = ''] = l1.slice(5).split('<<');
  const yy = Number(dob.slice(0, 2));
  const century = yy > now.getFullYear() % 100 ? 1900 : 2000;
  const sex = l2[20];
  return {
    idType: 'Passport',
    idNumber: no.replace(/</g, ''),
    name: cleanName(`${given.replace(/</g, ' ')} ${surname.replace(/</g, ' ')}`),
    dob: isoDate(century + yy, dob.slice(2, 4), dob.slice(4, 6)),
    gender: sex === 'M' ? 'Male' : sex === 'F' ? 'Female' : null
  };
}

function findAadhaar(text) {
  // Runs of 4-character groups: exactly 3 groups = Aadhaar, 4 groups = a 16-digit VID (ignored)
  const run = /(?<![\dA-Za-z])[\dOoIlSB]{4}(?:[ -]?[\dOoIlSB]{4})*(?![\dA-Za-z])/g;
  for (const m of text.matchAll(run)) {
    const raw = m[0].replace(/[ -]/g, '');
    if (raw.length !== 12 || (raw.match(/\d/g) ?? []).length < 10) continue; // wrong length / mostly letters
    const num = fixDigits(raw);
    if (/^[2-9]\d{11}$/.test(num) && verhoeffValid(num)) return num;
  }
  return null;
}

function findEpic(text) {
  for (const m of text.toUpperCase().matchAll(/\b([A-Z]{3})\s?([\dOIlSBZ]{7})\b/g)) {
    const digits = fixDigits(m[2]);
    if (/^\d{7}$/.test(digits)) return m[1] + digits;
  }
  return null;
}

const DOB_LABEL = /(?:DOB|D\.O\.B|Date\s*of\s*Birth|Birth\s*Date|जन्म\s*तिथि)/i;
function findDob(text) {
  const labelled = text.match(
    new RegExp(`${DOB_LABEL.source}[^0-9]{0,20}(\\d{1,2})[/\\-.](\\d{1,2})[/\\-.](\\d{4})`, 'i')
  );
  if (labelled) return { dob: isoDate(labelled[3], labelled[2], labelled[1]) };
  const yob = text.match(/(?:Year\s*of\s*Birth|YOB|जन्म\s*वर्ष)[^0-9]{0,15}(\d{4})/i);
  if (yob) return { yob: Number(yob[1]) };
  const dates = [...text.matchAll(/\b(\d{2})[/\-.](\d{2})[/\-.](\d{4})\b/g)];
  if (dates.length === 1) return { dob: isoDate(dates[0][3], dates[0][2], dates[0][1]) }; // only one date on the card
  return {};
}

function findGender(text) {
  if (/\bfemale\b|महिला/i.test(text)) return 'Female';
  if (/\btransgender\b/i.test(text)) return 'Transgender';
  if (/\bmale\b|पुरुष/i.test(text)) return 'Male';
  return null;
}

const NOT_A_NAME =
  /government|india|aadhaar|aadhar|unique|identification|authority|election|commission|elector|identity|card|dob|birth|male|female|father|husband|mother|address|enrol|download|issue|signature/i;

function findName(text) {
  // Voter ID: "Name : RAVI KUMAR" / "Elector's Name : ..." (but not Father's/Husband's name)
  for (const line of text.split('\n')) {
    const m = line.match(/^(?!.*(?:father|husband|mother|relation))[^:]*\bname\s*[:-]\s*([A-Za-z .]{3,})/i);
    if (m) return cleanName(m[1]);
  }
  // Aadhaar: the name is the line right above the date-of-birth line
  const lines = text.split('\n').map((l) => l.trim());
  const at = lines.findIndex((l) => DOB_LABEL.test(l) || /year\s*of\s*birth|YOB/i.test(l));
  for (let i = at - 1; i >= Math.max(0, at - 3); i--) {
    const l = lines[i];
    const letters = l.replace(/[^A-Za-z]/g, '');
    if (letters.length >= 3 && letters.length / l.replace(/\s/g, '').length > 0.8 && !NOT_A_NAME.test(l)) {
      return cleanName(l);
    }
  }
  return null;
}

// → { idType?, idNumber?, name?, dob?, yob?, gender? } — only the fields that were found
export function parseIdText(text, now = new Date()) {
  const t = String(text ?? '');
  const out = {};
  const mrz = parseMrz(t, now);
  if (mrz) {
    for (const [k, v] of Object.entries(mrz)) if (v) out[k] = v;
    return out;
  }
  const aadhaar = findAadhaar(t);
  const epic = aadhaar ? null : findEpic(t);
  if (aadhaar) Object.assign(out, { idType: 'Aadhaar', idNumber: aadhaar });
  else if (epic) Object.assign(out, { idType: 'Voter ID', idNumber: epic });
  const name = findName(t);
  if (name) out.name = name;
  const { dob, yob } = findDob(t);
  if (dob) out.dob = dob;
  else if (yob) out.yob = yob;
  const gender = findGender(t);
  if (gender) out.gender = gender;
  return out;
}
