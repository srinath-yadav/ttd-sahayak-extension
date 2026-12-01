// Fetches and parses TTD's daily darshan bulletin from news.tirumala.org (WordPress REST API).
// Sample post text:
//   "Total pilgrims who had darshan on 30.11.2026: 72,521 Tonsures: 23,121 Hundi kanukalu: 4.97 CR
//    Laddu sale…3.84 Lac Annaprasadam…1.67 Lac ... Present Situation on 01-12-2026:
//    Waiting Compartments..17 Approx. Darshan time for Sarvadarshanam (without SSD Tokens)…6-8 H."

// Category 2 = "Darshan News" (https://news.tirumala.org/category/darshan/) — the daily bulletin.
const DARSHAN_CATEGORY_ID = 2;
const bulletinsUrl = (n) =>
  "https://news.tirumala.org/wp-json/wp/v2/posts" +
  `?categories=${DARSHAN_CATEGORY_ID}` +
  `&per_page=${n}&_fields=id,date,title,content,link`;

const num = (s) => (s == null ? null : Number(String(s).replace(/,/g, "")));

export function htmlToText(html) {
  return String(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseBulletin(text) {
  const t = text.replace(/…/g, "..."); // normalise "…" to dots

  const darshan = t.match(/had\s*darshan\s*on\s*([\d.\-/]+)\s*:?\s*([\d,]+)/i);
  const tonsures = t.match(/Tonsures\s*[:.]*\s*([\d,]+)/i);
  const hundi = t.match(/Hundi\s*kanukalu\s*[:.]*\s*([\d.]+)\s*CR/i);
  const laddu = t.match(/Laddu\s*sale\s*[:.]*\s*([\d.]+)\s*Lac/i);
  const comps = t.match(/Waiting\s*Compartments\s*[:.]*\s*(\d+)/i);
  // Skip any text between "Sarvadarshanam" and the hours, e.g. "(without SSD Tokens)...After 8 AM .... 4 H"
  const time = t.match(
    /Sarva\s*darshan(?:am)?[\s\S]{0,90}?(\d{1,2})(?:\s*(?:-|–|to)\s*(\d{1,2}))?\s*H(?:rs|ours)?\b/i,
  );
  // When the queue overflows TTD writes "outside line at Silathoranam" / "compartments are full".
  const compartmentsFull =
    !comps &&
    /compartments?[^.]{0,40}full|outside\s*(?:queue|line)|queue\s*line\s*outside/i.test(
      t,
    );
  // "Present Direct Line" = pilgrims walk straight in, nobody waiting in compartments.
  const directLine = !comps && /direct\s*line/i.test(t);

  return {
    darshanDate: darshan ? darshan[1] : null,
    pilgrims: darshan ? num(darshan[2]) : null,
    tonsures: tonsures ? num(tonsures[1]) : null,
    hundiCrore: hundi ? Number(hundi[1]) : null,
    ladduLakh: laddu ? Number(laddu[1]) : null,
    compartments:
      comps ? Number(comps[1])
      : directLine ? 0
      : null,
    compartmentsFull,
    directLine,
    darshanHours:
      time ? { min: Number(time[1]), max: Number(time[2] ?? time[1]) } : null,
  };
}

function toBulletin(post) {
  const text = htmlToText(post.content.rendered);
  return {
    id: post.id,
    publishedAt: post.date,
    link: post.link,
    text,
    ...parseBulletin(text),
  };
}

// Newest first. Each post = one day's bulletin (yesterday's totals + this morning's queue).
export async function fetchBulletins(n = 8) {
  const res = await fetch(bulletinsUrl(n), { credentials: "omit" });
  if (!res.ok) throw new Error(`Bulletin fetch failed: HTTP ${res.status}`);
  const posts = await res.json();
  return posts.map(toBulletin);
}

export async function fetchLatestBulletin() {
  const [latest] = await fetchBulletins(1);
  return latest ?? null;
}
