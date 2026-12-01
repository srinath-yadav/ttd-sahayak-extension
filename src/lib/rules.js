// Decides which crowd alerts a bulletin should raise.
// "Darshan time 4 to under 6 hours": a range like "4-6 H" counts by its lower bound
// (best case 4 h), so the typical light-rush bulletin "4-6 H" triggers; "6-8 H" does not.

export function evaluateCrowd(b, s) {
  const reasons = [];
  if (!b) return reasons;

  if (b.compartments != null && !b.compartmentsFull && b.compartments <= s.maxCompartments) {
    reasons.push(`Only ${b.compartments} compartments waiting`);
  }

  if (b.darshanHours) {
    const { min, max } = b.darshanHours;
    if (min >= s.minHours && min < s.maxHours) {
      const label = min === max ? `${min} h` : `${min}-${max} h`;
      reasons.push(`Sarva Darshan time ~${label}`);
    } else if (max < s.minHours) {
      reasons.push(`Sarva Darshan time only ~${max} h`);
    }
  }
  return reasons;
}
