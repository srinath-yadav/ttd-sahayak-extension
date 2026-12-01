// Slotted Sarva Darshan (free SSD tokens) status from tirumala.org's home page.
// The page shows, e.g.:
//   "Slotted Sarva Darshan  Running Slot: 14 on 01-Dec-2026  Balance tickets for 01-Dec-2026: 0"

const SSD_URL = "https://www.tirumala.org/";

export function parseSsd(text) {
  const t = String(text).replace(/\s+/g, " ");
  const slot = t.match(
    /Running\s*Slot\s*:?\s*(\d+)\s*on\s*(\d{1,2}-[A-Za-z]{3}-\d{4})/i,
  );
  const bal = t.match(
    /Balance\s*tickets\s*for\s*(\d{1,2}-[A-Za-z]{3}-\d{4})\s*:?\s*(\d+)/i,
  );
  if (!slot && !bal) return null;
  return {
    slot: slot ? Number(slot[1]) : null,
    slotDate: slot ? slot[2] : null,
    balance: bal ? Number(bal[2]) : null,
    balanceDate: bal ? bal[1] : null,
  };
}

export async function fetchSsd() {
  const res = await fetch(SSD_URL, { credentials: "omit" });
  if (!res.ok) throw new Error(`SSD fetch failed: HTTP ${res.status}`);
  const html = await res.text();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  const ssd = parseSsd(text);
  return ssd ? { ...ssd, checkedAt: Date.now() } : null;
}
