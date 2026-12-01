// Weekly summary: last week's crowd + next week's releases, sent Sunday evening (IST).

import { waitOf } from './planner.js';
import { wantsAlert } from './updates.js';

const DAY = 86_400_000;
const IST = 5.5 * 3600_000;
const istParts = (now) => {
  const d = new Date(now + IST);
  return { ymd: d.toISOString().slice(0, 10), weekday: d.getUTCDay(), hour: d.getUTCHours() };
};

// Sunday from 6 PM IST → the week's key (that Sunday's date), else null
export function digestWeek(now = Date.now()) {
  const { ymd, weekday, hour } = istParts(now);
  return weekday === 0 && hour >= 18 ? ymd : null;
}

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

export function weeklyDigest({ history = [], updates = [], settings = {}, now = Date.now() }) {
  const today = istParts(now).ymd;
  const dayDiff = (ymd) => Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${ymd}T00:00:00Z`)) / DAY);
  const byDay = new Map(); // one bulletin per calendar day
  for (const d of history) {
    const ymd = String(d.publishedAt ?? '').slice(0, 10);
    const w = waitOf(d);
    if (/^\d{4}-\d{2}-\d{2}$/.test(ymd) && w != null && !byDay.has(ymd)) byDay.set(ymd, w);
  }
  const week = [...byDay].filter(([ymd]) => dayDiff(ymd) >= 0 && dayDiff(ymd) < 7);
  const before = [...byDay].filter(([ymd]) => dayDiff(ymd) >= 7 && dayDiff(ymd) < 14);

  const thisAvg = avg(week.map(([, w]) => w));
  const prevAvg = avg(before.map(([, w]) => w));
  const quietest = week.length ? week.reduce((a, b) => (b[1] < a[1] ? b : a)) : null;
  let trend = null;
  if (thisAvg != null && prevAvg != null)
    trend = thisAvg - prevAvg >= 1 ? 'up' : prevAvg - thisAvg >= 1 ? 'down' : 'same';

  const releases = updates
    .filter((u) => !u.soldOut && wantsAlert(u, settings))
    .flatMap((u) =>
      u.events
        .filter((e) => e.kind === 'opens' && e.at > now && e.at <= now + 7 * DAY)
        .map((e) => ({ title: u.title, at: e.at }))
    )
    .sort((a, b) => a.at - b.at);

  return {
    crowd:
      thisAvg == null ? null : { avg: round1(thisAvg), trend, quietest: { date: quietest[0], hours: quietest[1] } },
    releases: { count: releases.length, first: releases[0] ?? null }
  };
}
