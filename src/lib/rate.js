// When to show the "Rate us" card. Polite on purpose:
// only after a week AND a few opens, "Maybe later" snoozes for a month, and we ask at most twice.

export const RATE_MIN_DAYS = 7;
export const RATE_MIN_OPENS = 5;
export const RATE_SNOOZE_DAYS = 30;
export const RATE_MAX_ASKS = 2;
const DAY = 86_400_000;

export function shouldAskRate({ installedAt, opens = 0, rate = {}, rateDone = false } = {}, now = Date.now()) {
  if (rateDone || rate.done) return false; // rateDone = the old one-time flag
  if (!installedAt || now - installedAt < RATE_MIN_DAYS * DAY) return false;
  if (opens < RATE_MIN_OPENS) return false;
  if ((rate.asks ?? 0) >= RATE_MAX_ASKS) return false;
  if (rate.snoozeUntil && now < rate.snoozeUntil) return false;
  return true;
}

export const snoozeRate = (rate = {}, now = Date.now()) => ({
  ...rate,
  asks: (rate.asks ?? 0) + 1,
  snoozeUntil: now + RATE_SNOOZE_DAYS * DAY
});

// The store's reviews tab, so one tap lands on "Write a review"
export const reviewsUrl = (storeUrl) => (storeUrl ? `${storeUrl.replace(/\/+$/, '')}/reviews` : '');
