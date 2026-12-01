// "Best day to visit": averages the Sarva Darshan waiting time per weekday from the
// bulletins we have seen, then ranks the coming days. Big festival days are skipped.
// A simple, honest estimate — the UI says how many days it is based on.

export const HISTORY_KEEP = 60; // days of bulletins to remember
export const MIN_DAYS = 7; // don't suggest anything with less than a week of data

// Newest first, one entry per bulletin id, at most `keep` entries
export function mergeHistory(old = [], fresh = [], keep = HISTORY_KEEP) {
  const byId = new Map();
  for (const d of [...old, ...fresh]) if (d?.id != null) byId.set(d.id, d);
  return [...byId.values()].sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt))).slice(0, keep);
}

// 0 = Sunday … 6 = Saturday, for a YYYY-MM-DD date (calendar day, timezone-free)
export const weekdayOf = (ymd) => new Date(`${ymd}T12:00:00Z`).getUTCDay();

// Hours a bulletin reports; "all compartments full" with no hours counts as a long wait
export const waitOf = (d) => d?.darshanHours?.max ?? (d?.compartmentsFull ? 24 : null);

export function weekdayStats(history = []) {
  const stats = Array.from({ length: 7 }, () => ({ sum: 0, n: 0 }));
  const seen = new Set();
  for (const d of history) {
    const day = String(d.publishedAt ?? '').slice(0, 10);
    const w = waitOf(d);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || w == null || seen.has(day)) continue;
    seen.add(day); // one bulletin per calendar day
    stats[weekdayOf(day)].sum += w;
    stats[weekdayOf(day)].n += 1;
  }
  return { days: seen.size, byWeekday: stats.map(({ sum, n }) => ({ avg: n ? sum / n : null, n })) };
}

const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

// Next `span` days after `today`, quietest first. `avoid` = dates of big festivals.
export function bestDays(history, { today, span = 14, avoid = [], top = 3 } = {}) {
  const { days, byWeekday } = weekdayStats(history);
  if (days < MIN_DAYS) return { days, picks: [] };
  const skip = new Set(avoid);
  const picks = [];
  for (let i = 1; i <= span; i++) {
    const date = addDays(today, i);
    const { avg, n } = byWeekday[weekdayOf(date)];
    if (avg == null || skip.has(date)) continue;
    picks.push({ date, avg: Math.round(avg * 10) / 10, n });
  }
  picks.sort((a, b) => a.avg - b.avg || a.date.localeCompare(b.date));
  return { days, picks: picks.slice(0, top) };
}
