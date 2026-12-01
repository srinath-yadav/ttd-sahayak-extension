// Saved pilgrims and contact details for the TTD booking form.
// Stored only in chrome.storage.local (this browser, this computer) — never synced or sent anywhere.

const KEY = 'booking';

export const ID_RULES = {
  Aadhaar: { re: /^\d{12}$/, err: 'pl_err_aadhaar', clean: (v) => v.replace(/\s|-/g, '') },
  Passport: { re: /^[A-Z][0-9]{7}$/, err: 'pl_err_passport', clean: (v) => v.replace(/\s/g, '').toUpperCase() },
  'Voter ID': { re: /^[A-Z]{3}[0-9]{7}$/, err: 'pl_err_voter', clean: (v) => v.replace(/\s/g, '').toUpperCase() }
};

export function ageFrom(dob, now = new Date()) {
  const d = new Date(dob + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return null;
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

export function maskId(type, num) {
  const n = String(num || '');
  if (type === 'Aadhaar') return 'XXXX XXXX ' + n.slice(-4);
  return n.slice(0, 1) + '•'.repeat(Math.max(0, n.length - 4)) + n.slice(-3);
}

// Returns { ok, value, errors: { field: i18nKey } }
export function validatePilgrim(p, now = new Date()) {
  const errors = {};
  const name = String(p.name || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) errors.name = 'pl_err_required';
  else if (!/^[A-Za-z .]+$/.test(name)) errors.name = 'pl_err_name';

  const age = p.dob ? ageFrom(p.dob, now) : null;
  if (!p.dob) errors.dob = 'pl_err_required';
  else if (age == null || age < 0 || age > 120) errors.dob = 'pl_err_dob';

  const rule = ID_RULES[p.idType];
  const idNumber = rule ? rule.clean(String(p.idNumber || '')) : '';
  if (!idNumber) errors.idNumber = 'pl_err_required';
  else if (rule && !rule.re.test(idNumber)) errors.idNumber = rule.err;

  if (!['Male', 'Female', 'Transgender'].includes(p.gender)) errors.gender = 'pl_err_required';

  return {
    ok: Object.keys(errors).length === 0,
    errors,
    value: { id: p.id || crypto.randomUUID(), name, dob: p.dob, gender: p.gender, idType: p.idType, idNumber }
  };
}

export function validateContact(c) {
  const errors = {};
  const v = {
    email: String(c.email || '').trim(),
    city: String(c.city || '').trim(),
    state: String(c.state || '').trim(),
    country: String(c.country || '').trim() || 'India',
    pincode: String(c.pincode || '').replace(/\D/g, ''),
    // Indian mobile: keep the last 10 digits (drops +91 / 0 / spaces)
    mobile: String(c.mobile || '')
      .replace(/\D/g, '')
      .replace(/^(91|0)(?=\d{10}$)/, ''),
    gothram: String(c.gothram || '')
      .replace(/\s+/g, ' ')
      .trim(),
    address: String(c.address || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200)
  };
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errors.email = 'pl_err_email';
  if (v.pincode && !/^\d{6}$/.test(v.pincode)) errors.pincode = 'pl_err_pincode';
  if (v.mobile && !/^[6-9]\d{9}$/.test(v.mobile)) errors.mobile = 'pl_err_mobile';
  if (v.gothram && !/^[\p{L} .'-]+$/u.test(v.gothram)) errors.gothram = 'pl_err_name';
  return { ok: Object.keys(errors).length === 0, errors, value: v };
}

export async function loadBooking() {
  const { [KEY]: data } = await chrome.storage.local.get(KEY);
  return { contact: data?.contact ?? {}, pilgrims: data?.pilgrims ?? [] };
}

export async function saveBooking(data) {
  await chrome.storage.local.set({ [KEY]: data });
}
