// TTD booking portal "Latest Updates" feed (Strapi CMS, public, no login needed).
// Each item: { id, cta, data: markdown text, redirectionLink }

const PORTAL = 'https://ttdevasthanams.ap.gov.in';
const UPDATES_URL = `${PORTAL}/cms/api/universal-latest-updates?populate=*`;

const DATE = String.raw`(\d{1,2})\.(\d{1,2})\.(\d{4})`;
const TIME = String.raw`(\d{1,2})(?:[:.](\d{2}))?\s*(AM|PM)`;
// "01.12.2026 at 10:00 AM", "21.11.2026, 3:00 PM", "23.11.2026 from 11:00 AM", "25.11.2026, 10.00 AM"
const DATE_THEN_TIME = new RegExp(`${DATE}[^.\\d]{0,12}?${TIME}`, 'gi');
// "at 3 PM on 25.11.2026"
const TIME_THEN_DATE = new RegExp(`${TIME}\\s*on\\s*${DATE}`, 'gi');

function toIST(d, m, y, h, min, ampm) {
  let hh = Number(h) % 12;
  if (/pm/i.test(ampm)) hh += 12;
  const pad = (n) => String(n).padStart(2, '0');
  return new Date(`${y}-${pad(m)}-${pad(d)}T${pad(hh)}:${pad(min ?? 0)}:00+05:30`).getTime();
}

function kindFor(text, index) {
  const before = text.slice(Math.max(0, index - 45), index).toLowerCase();
  if (/result/.test(before)) return 'results';
  if (/until|till|upto|up to|clos/.test(before)) return 'closes';
  return 'opens';
}

export function extractEvents(text) {
  const events = [];
  for (const m of text.matchAll(DATE_THEN_TIME)) {
    events.push({ kind: kindFor(text, m.index), at: toIST(m[1], m[2], m[3], m[4], m[5], m[6]) });
  }
  for (const m of text.matchAll(TIME_THEN_DATE)) {
    events.push({ kind: kindFor(text, m.index), at: toIST(m[4], m[5], m[6], m[1], m[2], m[3]) });
  }
  return events.sort((a, b) => a.at - b.at);
}

export function stripMarkdown(md) {
  return String(md ?? '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstLink(md) {
  const m = String(md ?? '').match(/\]\(([^)\s]+)\)/);
  if (!m) return null;
  return m[1].startsWith('http') ? m[1] : PORTAL + m[1];
}

export function normalizeUpdate(raw) {
  const text = stripMarkdown(raw.data);
  return {
    id: raw.id,
    title: (raw.cta || '').trim() || text.slice(0, 40),
    text,
    link: raw.redirectionLink || firstLink(raw.data) || `${PORTAL}/home/dashboard`,
    soldOut: /ha(?:s|ve)\s+been\s+completed/i.test(text),
    events: extractEvents(text),
    hash: text.length + ':' + text.slice(0, 80)
  };
}

export async function fetchUpdates() {
  const res = await fetch(UPDATES_URL, { credentials: 'omit' });
  if (!res.ok) throw new Error(`Updates fetch failed: HTTP ${res.status}`);
  const json = await res.json();
  return (json.data ?? [])
    .flatMap((d) => d.attributes?.update ?? [])
    .map(normalizeUpdate);
}
