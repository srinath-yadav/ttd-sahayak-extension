import assert from 'node:assert/strict';
import { shouldAskRate, snoozeRate, reviewsUrl, RATE_MAX_ASKS } from '../src/lib/rate.js';

const DAY = 86_400_000;
const now = Date.parse('2026-12-20T10:00:00Z');
const old = now - 10 * DAY;

// Too new, too few opens, or no install time → don't ask
assert.equal(shouldAskRate({ installedAt: now - 3 * DAY, opens: 20 }, now), false);
assert.equal(shouldAskRate({ installedAt: old, opens: 2 }, now), false);
assert.equal(shouldAskRate({ opens: 20 }, now), false);

// A week + 5 opens → ask
assert.equal(shouldAskRate({ installedAt: old, opens: 5 }, now), true);

// Rated (new or old flag) → never again
assert.equal(shouldAskRate({ installedAt: old, opens: 9, rate: { done: true } }, now), false);
assert.equal(shouldAskRate({ installedAt: old, opens: 9, rateDone: true }, now), false);

// "Maybe later" snoozes a month, then asks again — at most twice in total
let rate = snoozeRate({}, now);
assert.equal(rate.asks, 1);
assert.equal(shouldAskRate({ installedAt: old, opens: 9, rate }, now + 10 * DAY), false);
assert.equal(shouldAskRate({ installedAt: old, opens: 9, rate }, now + 31 * DAY), true);
rate = snoozeRate(rate, now + 31 * DAY);
assert.equal(rate.asks, RATE_MAX_ASKS);
assert.equal(shouldAskRate({ installedAt: old, opens: 9, rate }, now + 400 * DAY), false);

// Reviews link
assert.equal(
  reviewsUrl('https://chromewebstore.google.com/detail/x/abc'),
  'https://chromewebstore.google.com/detail/x/abc/reviews'
);
assert.equal(
  reviewsUrl('https://chromewebstore.google.com/detail/x/abc/'),
  'https://chromewebstore.google.com/detail/x/abc/reviews'
);
assert.equal(reviewsUrl(''), '');

console.log('rate tests passed');
