// TTD booking portal "Latest Updates" feed (Strapi CMS, public, no login needed).
// Each item: { id, cta, data: markdown text, redirectionLink }

const PORTAL = 'https://ttdevasthanams.ap.gov.in';
const UPDATES_URL = `${PORTAL}/cms/api/universal-latest-updates?populate=*`;

const DATE = String.raw`(\d{1,2})\.(\d{1,2})\.(\d{4})`;
const TIME = String.raw`(\d{1,2})(?:[:.](\d{2}))?\s*(AM|PM|A\.M\.|P\.M\.|noon)`;
// "01.12.2026 at 10:00 AM", "21.11.2026, 3:00 PM", "23.11.2026 from 11:00 AM", "25.11.2026, 10.00 AM"
const DATE_THEN_TIME = new RegExp(`${DATE}[^.\\d]{0,12}?${TIME}`, 'gi');
// "at 3 PM on 25.11.2026"
const TIME_THEN_DATE = new RegExp(`${TIME}\\s*on\\s*${DATE}`, 'gi');
// "between 10:00 a.m. and 4:00 p.m. on 03.12.2026" → opens and closes on the same day
const BETWEEN = new RegExp(`between\\s*${TIME}\\s*(?:and|to|-)\\s*${TIME}\\s*on\\s*${DATE}`, 'gi');

function toIST(d, m, y, h, min, ampm) {
  let hh = Number(h) % 12;
  if (/p\.?m|noon/i.test(ampm)) hh += 12;
  const pad = (n) => String(n).padStart(2, '0');
  return new Date(`${y}-${pad(m)}-${pad(d)}T${pad(hh)}:${pad(min ?? 0)}:00+05:30`).getTime();
}

// What a date in TTD's text means, judged from the words just before it
function kindFor(text, index) {
  const before = text.slice(Math.max(0, index - 60), index).toLowerCase();
  if (/result|selected list|selection/.test(before)) return 'results';
  if (/pay(ment)?\b|remit/.test(before)) return 'pay';
  if (/until|till|upto|up to|clos|last date|before/.test(before)) return 'closes';
  return 'opens';
}

export function extractEvents(text) {
  const events = [];
  const covered = [];
  for (const m of text.matchAll(BETWEEN)) {
    const [d, mo, y] = [m[7], m[8], m[9]];
    events.push({ kind: 'opens', at: toIST(d, mo, y, m[1], m[2], m[3]) });
    events.push({ kind: 'closes', at: toIST(d, mo, y, m[4], m[5], m[6]) });
    covered.push([m.index, m.index + m[0].length]);
  }
  const inside = (i) => covered.some(([a, b]) => i >= a && i < b);
  for (const m of text.matchAll(DATE_THEN_TIME)) {
    if (inside(m.index)) continue;
    events.push({
      kind: kindFor(text, m.index),
      at: toIST(m[1], m[2], m[3], m[4], m[5], m[6])
    });
  }
  for (const m of text.matchAll(TIME_THEN_DATE)) {
    if (inside(m.index)) continue;
    events.push({
      kind: kindFor(text, m.index),
      at: toIST(m[4], m[5], m[6], m[1], m[2], m[3])
    });
  }
  return events.sort((a, b) => a.at - b.at);
}

// Which TTD service an announcement is about — lets pilgrims choose which alerts they get.
// Order matters: Angapradakshinam is also an e-DIP, and "General Srivari Seva" (volunteering)
// must not be read as an Arjitha seva.
export const SERVICES = [
  'accommodation',
  'angapradakshinam',
  'edip',
  'sed',
  'seva',
  'srivari_seva',
  'special',
  'other'
];
const SERVICE_RULES = [
  ['angapradakshinam', /anga\s*pradakshin/i],
  ['accommodation', /accommodation|\brooms?\b|cottage/i],
  ['special', /\baged\b|senior\s*citizen|differently\s*abled|physically/i],
  ['srivari_seva', /srivari\s*seva|parakamani|navaneetha\s*seva/i],
  ['edip', /\be-?dip\b|electronic\s*dip|lucky\s*dip/i],
  ['sed', /special\s*entry|srivani|rs\.?\s*300/i],
  ['seva', /seva|kalyan|homam|arjitha|archana|thomala|tomala|suprabhatam|unjal|deepalankara/i]
];

export function serviceOf(title = '', text = '') {
  const s = `${title} ${text}`;
  return SERVICE_RULES.find(([, re]) => re.test(s))?.[0] ?? 'other';
}

// Keyword watch: "Kalyanotsavam, accommodation" → ['kalyanotsavam', 'accommodation']
export const WATCH_MAX = 10;
export function parseWatchWords(text) {
  const words = String(text ?? '')
    .split(/[,\n]/)
    .map((w) => w.trim().replace(/\s+/g, ' ').toLowerCase())
    .filter((w) => w.length >= 2)
    .map((w) => w.slice(0, 40));
  return [...new Set(words)].slice(0, WATCH_MAX);
}

// Does this announcement match one of the pilgrim's watch words? (no words = everything matches)
export function matchesWatch(u, words = []) {
  if (!words.length) return true;
  const hay = `${u.title ?? ''} ${u.text ?? ''}`.toLowerCase();
  return words.some((w) => hay.includes(w));
}

// Should this announcement notify / remind? Service not muted, and it matches the watch words.
export function wantsAlert(u, settings = {}) {
  const service = u.service ?? serviceOf(u.title, u.text);
  if ((settings.muteServices ?? []).includes(service)) return false;
  return matchesWatch(u, settings.watchWords ?? []);
}

export function stripMarkdown(md) {
  return String(md ?? '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

// Every update opens the TTD booking dashboard; the user picks the service there.
export const BOOKING_URL = `${PORTAL}/home/dashboard`;

export function normalizeUpdate(raw) {
  const text = stripMarkdown(raw.data);
  return {
    id: raw.id,
    title: (raw.cta || '').trim() || text.slice(0, 40),
    text,
    link: BOOKING_URL,
    soldOut: /ha(?:s|ve)\s+been\s+completed/i.test(text),
    service: serviceOf(raw.cta, text),
    events: extractEvents(text),
    hash: text.length + ':' + text.slice(0, 80)
  };
}

export async function fetchUpdates() {
  const res = await fetch(UPDATES_URL, { credentials: 'omit' });
  if (!res.ok) throw new Error(`Updates fetch failed: HTTP ${res.status}`);
  const json = await res.json();
  return (json.data ?? []).flatMap((d) => d.attributes?.update ?? []).map(normalizeUpdate);
}
