// "Last 30 days" calendar heatmap for the Crowd tab.
// One square per day, coloured by the rush level of that day's TTD bulletin.
// Weeks run Sunday → Saturday; days before the window are blank padding.

import { rushLevel } from './rules.js';

export const HEATMAP_DAYS = 30;
export const HEATMAP_MIN = 7; // don't show the calendar with less than a week of bulletins

const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const weekdayOf = (ymd) => new Date(`${ymd}T12:00:00Z`).getUTCDay();

// history: newest first (as stored). today: 'YYYY-MM-DD' in IST.
export function heatmapCells(history = [], today, days = HEATMAP_DAYS) {
  const byDay = new Map();
  for (const d of history) {
    const day = String(d?.publishedAt ?? '').slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && !byDay.has(day)) byDay.set(day, d); // newest bulletin of the day
  }
  const first = addDays(today, -(days - 1));
  const start = addDays(first, -weekdayOf(first)); // back to Sunday
  const cells = [];
  let filled = 0;
  for (let date = start; date <= today; date = addDays(date, 1)) {
    const inRange = date >= first;
    const entry = inRange ? (byDay.get(date) ?? null) : null;
    const level = entry ? rushLevel(entry) : null;
    if (level) filled++;
    cells.push({ date, inRange, entry, level, today: date === today });
  }
  return { cells, filled };
}
