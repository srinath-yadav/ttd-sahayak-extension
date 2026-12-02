// Darshan-day mode: on the day of a saved ticket, the Crowd tab leads with a day plan —
// a countdown to the reporting time, where to go, and the before-you-go checklist.

const IST = 'Asia/Kolkata';
export const istDate = (ts) => new Date(ts).toLocaleDateString('en-CA', { timeZone: IST }); // YYYY-MM-DD
export const AFTER_MS = 4 * 3600_000; // keep the card for 4 hours after the reporting time
const NOW_MS = 2 * 3600_000; // first 2 hours after the reporting time = "it's time"

// The ticket for today (IST) that is not over yet, and where we are in the day:
// 'before' (counting down), 'now' (reporting time reached), 'after' (darshan likely done)
export function darshanDay(tickets = [], now = Date.now()) {
  const today = istDate(now);
  const t = tickets
    .filter((x) => x && Number.isFinite(x.at) && istDate(x.at) === today && now < x.at + AFTER_MS)
    .sort((a, b) => a.at - b.at)[0];
  if (!t) return null;
  const phase = now < t.at ? 'before' : now < t.at + NOW_MS ? 'now' : 'after';
  return { ticket: t, phase, msLeft: Math.max(0, t.at - now) };
}

// 2h 05m / 45m / <1m
export function countdownParts(ms) {
  const min = Math.floor(ms / 60_000);
  return { h: Math.floor(min / 60), m: min % 60 };
}
