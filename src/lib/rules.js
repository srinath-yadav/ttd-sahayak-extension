// Decides which crowd alerts a bulletin should raise.
// "Darshan time 4 to under 6 hours": a range like "4-6 H" counts by its lower bound
// (best case 4 h), so the typical light-rush bulletin "4-6 H" triggers; "6-8 H" does not.
// Returns structured reasons so the UI/notifications can translate them:
//   { type: 'comps', n: 6 }  |  { type: 'hours', h: '4–6' }

// The alert window is [from, to): "from" must be below "to", both within 0–48 hours.
// Returns an i18n error key, or null when the range is fine.
export const HOURS_LIMIT = 48;
export function hoursRangeError(min, max) {
  const ok = (v) => Number.isInteger(v) && v >= 0 && v <= HOURS_LIMIT;
  if (!ok(min) || !ok(max)) return 'err_range';
  if (min >= max) return 'err_hours_order';
  return null;
}

export const hoursLabel = ({ min, max }) => (min === max ? `${min}` : `${min}–${max}`);

// Rush level for display: 'light' | 'moderate' | 'heavy' | 'very-heavy'
export function rushLevel(b) {
  if (!b) return null;
  if (b.compartmentsFull) return 'very-heavy';
  const h = b.darshanHours?.max;
  if (h == null) return null;
  if (h <= 6) return 'light';
  if (h <= 12) return 'moderate';
  if (h <= 20) return 'heavy';
  return 'very-heavy';
}

export function evaluateCrowd(b, s) {
  const reasons = [];
  if (!b) return reasons;

  if (b.compartments != null && !b.compartmentsFull && b.compartments <= s.maxCompartments) {
    reasons.push({ type: 'comps', n: b.compartments });
  }

  if (b.darshanHours) {
    const { min, max } = b.darshanHours;
    if ((min >= s.minHours && min < s.maxHours) || max < s.minHours) {
      reasons.push({ type: 'hours', h: hoursLabel(b.darshanHours) });
    }
  }
  return reasons;
}
