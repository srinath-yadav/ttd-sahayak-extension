// Free SSD token alerts: tell the pilgrim once when the day's tokens start being issued,
// and once when they are running out. State is kept per token date, so each day starts fresh.

export const LOW_MIN = 500; // "running out" at or below this many tokens…
export const LOW_SHARE = 0.15; // …or 15% of the most we saw that day, whichever is higher

// prev: { date, max, opened, low } from last time; ssd: { balance, balanceDate, slot }
// → { state, alert: 'open' | 'low' | null }
export function ssdAlert(prev, ssd) {
  if (!ssd || !Number.isFinite(ssd.balance) || !ssd.balanceDate) return { state: prev ?? null, alert: null };
  const date = ssd.balanceDate;
  const st = prev?.date === date ? { ...prev } : { date, max: 0, opened: false, low: false };
  st.max = Math.max(st.max, ssd.balance);
  let alert = null;
  if (ssd.balance > 0 && !st.opened) {
    st.opened = true;
    alert = 'open';
  } else if (
    st.opened &&
    !st.low &&
    ssd.balance > 0 &&
    ssd.balance <= Math.max(LOW_MIN, Math.round(st.max * LOW_SHARE))
  ) {
    st.low = true;
    alert = 'low';
  }
  return { state: st, alert };
}
