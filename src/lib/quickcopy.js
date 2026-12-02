// Quick copy: tap-to-copy chips for each saved detail, to paste into TTD's own app or website on a
// phone (where nothing can fill TTD's fields automatically). The value copied is the full one;
// ID numbers are shown masked on screen.

import { ageFrom, maskId } from './pilgrims.js';

const GENDER = { Male: 'pl_male', Female: 'pl_female', Transgender: 'pl_trans' };
const IDTYPE = { Aadhaar: 'pl_aadhaar', Passport: 'pl_passport', 'Voter ID': 'pl_voter' };

// → [{ key, label, value, show }] — label is an i18n key; empty values are left out
export function pilgrimChips(p, now = new Date()) {
  if (!p) return [];
  const age = p.dob ? ageFrom(p.dob, now) : null;
  return [
    { key: 'name', label: 'pl_name', value: p.name },
    { key: 'age', label: 'qc_age', value: age != null ? String(age) : '' },
    // TTD asks for these from a list (dropdown): shown for reference, picked by hand
    { key: 'gender', label: 'pl_gender', value: p.gender, i18n: GENDER[p.gender], pick: true },
    { key: 'idType', label: 'pl_idtype', value: p.idType, i18n: IDTYPE[p.idType], pick: true },
    { key: 'idNumber', label: 'pl_idnum', value: p.idNumber, show: p.idNumber ? maskId(p.idType, p.idNumber) : '' }
  ].filter((c) => c.value);
}

export function contactChips(c = {}) {
  return (
    [
      ['email', 'pl_email'],
      ['mobile', 'pl_mobile'],
      ['country', 'pl_country'],
      ['state', 'pl_state'],
      ['city', 'pl_city'],
      ['pincode', 'pl_pincode'],
      ['gothram', 'qc_gothram'],
      ['address', 'qc_address']
    ]
      .filter(([k]) => c[k])
      // Country and State are lists (dropdowns) in TTD's forms: shown for reference, picked by hand
      .map(([key, label]) => ({ key, label, value: String(c[key]), pick: key === 'country' || key === 'state' }))
  );
}

export const hasContact = (c = {}) => contactChips(c).length > 0;
