// Monthly festival list from TTD's own press release on news.tirumala.org:
//   "IMPORTANT RELIGIOUS EVENTS AND FESTIVALS IN TIRUMALA IN NOVEMBER"
//   • November 13: Nagula Chavithi, Pedda Sesha Vahanam ...
//   …then the same list in Telugu: • నవంబర్ 13న ...

// Keep line breaks (each festival is on its own line); collapse spaces only within lines.
export function htmlToLines(html) {
  return String(html)
    .replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();
}

const SEARCH_URL =
  'https://news.tirumala.org/wp-json/wp/v2/posts?search=' +
  encodeURIComponent('festivals in Tirumala') +
  '&per_page=20&_fields=id,date,title,content,link';

const TITLE_RE =
  /(FESTIVALS|RELIGIOUS EVENTS|PARVADINALU)[^]*\b(IN|AT|DURING)\b[^]*TIRUMALA|TIRUMALA[^]*(FESTIVALS|EVENTS)[^]*\b(IN|DURING)\b\s+(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)/i;
const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december'
];
const TE_MONTHS = [
  ['జనవరి'],
  ['ఫిబ్రవరి'],
  ['మార్చి'],
  ['ఏప్రిల్'],
  ['మే'],
  ['జూన్'],
  ['జూలై', 'జులై'],
  ['ఆగస్టు', 'ఆగస్ట్'],
  ['సెప్టెంబర్', 'సెప్టెంబరు'],
  ['అక్టోబర్', 'అక్టోబరు'],
  ['నవంబర్', 'నవంబరు'],
  ['డిసెంబర్', 'డిసెంబరు']
];

// Big days that bring very heavy crowds
export const BIG_RUSH =
  /brahmotsav|garuda\s*seva|vaikunta|ratha\s*-?\s*sa?pt?h?ami|rathotsav|teppotsav|float\s*festival|chakra\s*snanam/i;

const pad = (n) => String(n).padStart(2, '0');

// Events in month m (0-11) of a post published on postDate belong to postDate's year, or the next one
function yearFor(m, postDate) {
  const d = new Date(postDate);
  return m < d.getMonth() - 1 ? d.getFullYear() + 1 : d.getFullYear();
}

export function parseFestivalPost(text, postDate) {
  const events = new Map(); // date -> { date, title, titleTe, big }
  const t = String(text).replace(/ /g, ' ');

  // English: "• November 13: Nagula Chavithi, ..."
  for (const m of t.matchAll(/•\s*([A-Za-z]+)\s+(\d{1,2})\s*:\s*([^•\n]+?)(?=\s*ISSUED BY|\n|•|$)/g)) {
    const mi = MONTHS.indexOf(m[1].toLowerCase());
    if (mi < 0) continue;
    const date = `${yearFor(mi, postDate)}-${pad(mi + 1)}-${pad(Number(m[2]))}`;
    const title = m[3].replace(/\s+/g, ' ').trim().replace(/\.$/, '');
    events.set(date, { date, title, big: BIG_RUSH.test(title) });
  }

  // Telugu: "• అక్టోబర్ 11న ...", "• నవంబర్ 2వ తేదిన ...", "• నవంబర్ 19 వ తేదీన ..." (matched to the same date)
  for (const m of t.matchAll(/•\s*(\S+)\s+(\d{1,2})\s*(?:వ\s*తేద[ిీ]న|న)\s*([^•\n]+)/g)) {
    const mi = TE_MONTHS.findIndex((names) => names.includes(m[1]));
    if (mi < 0) continue;
    const date = `${yearFor(mi, postDate)}-${pad(mi + 1)}-${pad(Number(m[2]))}`;
    const ev = events.get(date);
    if (ev) ev.titleTe = m[3].replace(/\s+/g, ' ').trim().replace(/\.$/, '');
  }
  return [...events.values()];
}

export async function fetchFestivals() {
  const res = await fetch(SEARCH_URL, { credentials: 'omit' });
  if (!res.ok) throw new Error(`Festival fetch failed: HTTP ${res.status}`);
  const posts = (await res.json()).filter((p) => TITLE_RE.test(htmlToLines(p.title.rendered)));
  const all = new Map();
  for (const p of posts.slice(0, 3)) {
    // latest few monthly lists
    for (const ev of parseFestivalPost(htmlToLines(p.content.rendered), p.date)) {
      if (!all.has(ev.date)) all.set(ev.date, { ...ev, link: p.link });
    }
  }
  return [...all.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// Google Calendar link for a festival: an all-day event on its date (YYYY-MM-DD)
export function festivalCalendarUrl(f, { title, details }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f?.date ?? '')) return null;
  const day = f.date.replace(/-/g, '');
  const next = new Date(Date.parse(`${f.date}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10).replace(/-/g, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${day}/${next}`,
    details,
    ctz: 'Asia/Kolkata'
  });
  params.set('location', 'Tirumala');
  return `https://calendar.google.com/calendar/render?${params}`;
}
