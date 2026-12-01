import assert from 'node:assert/strict';
import { mergeHistory, weekdayOf, weekdayStats, bestDays, MIN_DAYS, HISTORY_KEEP } from '../src/lib/planner.js';

const day = (ymd, h, extra = {}) => ({
  id: ymd,
  publishedAt: `${ymd}T08:30:00`,
  darshanHours: h == null ? null : { min: h, max: h },
  ...extra
});

// Weekday of a calendar date (2026-12-01 is a Tuesday)
assert.equal(weekdayOf('2026-12-01'), 2);
assert.equal(weekdayOf('2026-12-06'), 0);

// Merge: newest first, de-duplicated by id, capped
const merged = mergeHistory(
  [day('2026-11-29', 10), day('2026-11-30', 8)],
  [day('2026-12-01', 6), day('2026-11-30', 9)]
);
assert.deepEqual(
  merged.map((d) => d.id),
  ['2026-12-01', '2026-11-30', '2026-11-29']
);
assert.equal(merged[1].darshanHours.max, 9); // fresh data wins
const many = Array.from({ length: 90 }, (_, i) =>
  day(new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10), 5)
);
assert.equal(mergeHistory(many, []).length, HISTORY_KEEP);

// Two weeks: weekends heavy (20 h), Tuesdays light (4 h), other days 10 h
const twoWeeks = [];
for (let i = 0; i < 14; i++) {
  const ymd = new Date(Date.UTC(2026, 10, 17 + i)).toISOString().slice(0, 10); // 17–30 Nov 2026
  const w = weekdayOf(ymd);
  twoWeeks.push(day(ymd, w === 0 || w === 6 ? 20 : w === 2 ? 4 : 10));
}
const stats = weekdayStats(twoWeeks);
assert.equal(stats.days, 14);
assert.equal(stats.byWeekday[2].avg, 4);
assert.equal(stats.byWeekday[2].n, 2);
assert.equal(stats.byWeekday[6].avg, 20);

// "Compartments full" with no hours counts as a long wait, not as missing
assert.equal(weekdayStats([day('2026-12-05', null, { compartmentsFull: true })]).byWeekday[6].avg, 24);

// Best days after Mon 30 Nov: the two Tuesdays come first
const best = bestDays(twoWeeks, { today: '2026-11-30' });
assert.deepEqual(
  best.picks.slice(0, 2).map((p) => p.date),
  ['2026-12-01', '2026-12-08']
);
assert.equal(best.picks.length, 3);
assert.equal(best.picks[0].avg, 4);
assert.ok(best.picks.every((p) => p.date > '2026-11-30' && p.date <= '2026-12-14'));

// Big festival days are never suggested
const withFest = bestDays(twoWeeks, { today: '2026-11-30', avoid: ['2026-12-01'] });
assert.ok(!withFest.picks.some((p) => p.date === '2026-12-01'));
assert.equal(withFest.picks[0].date, '2026-12-08');

// Too little data → no suggestions, but the day count is reported
const few = bestDays(twoWeeks.slice(0, MIN_DAYS - 1), { today: '2026-11-30' });
assert.equal(few.picks.length, 0);
assert.equal(few.days, MIN_DAYS - 1);

// Garbage in → nothing out, no crash
assert.deepEqual(bestDays([{ publishedAt: 'x' }, {}], { today: '2026-11-30' }), { days: 0, picks: [] });

console.log('all planner tests passed');
