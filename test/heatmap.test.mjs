import assert from 'node:assert/strict';
import { heatmapCells, HEATMAP_DAYS } from '../src/lib/heatmap.js';

const day = (ymd, h, extra = {}) => ({
  id: `${ymd}-${h}`,
  publishedAt: `${ymd}T08:30:00`,
  darshanHours: h == null ? null : { min: h, max: h },
  ...extra
});

// 2026-12-02 is a Wednesday; window starts 2026-11-03 (Tuesday) → padded back to Sunday 2026-11-01
const { cells, filled } = heatmapCells(
  [day('2026-12-02', 5), day('2026-12-01', 14), day('2026-11-20', 25)],
  '2026-12-02'
);
assert.equal(cells[0].date, '2026-11-01');
assert.equal(cells[0].inRange, false);
assert.equal(cells[1].inRange, false);
assert.equal(cells[2].date, '2026-11-03');
assert.equal(cells[2].inRange, true);
assert.equal(cells.filter((c) => c.inRange).length, HEATMAP_DAYS);
assert.equal(cells.at(-1).date, '2026-12-02');
assert.equal(cells.at(-1).today, true);
assert.equal(cells.at(-1).level, 'light');
assert.equal(cells.find((c) => c.date === '2026-12-01').level, 'heavy');
assert.equal(cells.find((c) => c.date === '2026-11-20').level, 'very-heavy');
assert.equal(cells.find((c) => c.date === '2026-11-21').level, null);
assert.equal(filled, 3);
assert.equal(cells.length % 7, 4); // Sun..Wed in the last row

// Newest bulletin of a day wins (history is newest first); out-of-window and junk are ignored
const two = heatmapCells(
  [
    day('2026-12-02', 4),
    day('2026-12-02', 18),
    day('2026-10-01', 10),
    { publishedAt: 'bad' },
    null,
    day('2026-11-30', null, { compartmentsFull: true })
  ],
  '2026-12-02'
);
assert.equal(two.cells.at(-1).level, 'light');
assert.equal(two.cells.find((c) => c.date === '2026-11-30').level, 'very-heavy');
assert.equal(two.filled, 2);

// Empty history still gives a full, blank month
const empty = heatmapCells(undefined, '2026-12-02');
assert.equal(empty.filled, 0);
assert.equal(empty.cells.filter((c) => c.inRange).length, 30);

console.log('heatmap tests passed');
