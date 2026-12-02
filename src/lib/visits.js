// Personal darshan log: a small private diary of visits. Stored only in chrome.storage.local.

const KEY = 'visits';
const IST = 5.5 * 3600_000;
const ymdIST = (ts) => new Date(ts + IST).toISOString().slice(0, 10);

// → { ok, errors: { field: i18nKey }, value }
export function validateVisit(v, now = Date.now()) {
  const errors = {};
  const date = String(v.date ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)))
    errors.date = 'pl_err_required';
  else if (date > ymdIST(now)) errors.date = 'vs_err_future';
  else if (date < '1950-01-01') errors.date = 'vs_err_old';
  const kind = String(v.kind ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  const people = v.people === '' || v.people == null ? null : Number(v.people);
  if (people != null && (!Number.isInteger(people) || people < 1 || people > 50)) errors.people = 'vs_err_people';
  return {
    ok: !Object.keys(errors).length,
    errors,
    value: {
      id: v.id || `v-${date}-${Math.random().toString(36).slice(2, 8)}`,
      date,
      kind,
      people,
      note: String(v.note ?? '')
        .trim()
        .slice(0, 300),
      fromTicket: v.fromTicket ?? null
    }
  };
}

export const visitFromTicket = (tk) => ({
  id: `tk-${tk.no}`,
  date: ymdIST(tk.at),
  kind: tk.service || '',
  people: tk.pilgrims ?? null,
  note: '',
  fromTicket: tk.no
});

// Past tickets (more than 6 h after their time) that aren't in the log yet
export function pendingFromTickets(tickets = [], visits = [], now = Date.now()) {
  const logged = new Set(visits.map((v) => v.fromTicket).filter(Boolean));
  return tickets.filter((t) => t.at < now - 6 * 3600_000 && !logged.has(t.no)).sort((a, b) => b.at - a.at);
}

export function visitStats(visits = [], now = Date.now()) {
  const dates = visits.map((v) => v.date).sort();
  const year = ymdIST(now).slice(0, 4);
  return {
    count: visits.length,
    thisYear: dates.filter((d) => d.startsWith(year)).length,
    first: dates[0] ?? null,
    last: dates.at(-1) ?? null
  };
}

export const sortVisits = (visits) => [...visits].sort((a, b) => b.date.localeCompare(a.date));

export async function loadVisits() {
  const { [KEY]: list } = await chrome.storage.local.get(KEY);
  return Array.isArray(list) ? list : [];
}
export async function saveVisits(list) {
  await chrome.storage.local.set({ [KEY]: sortVisits(list) });
}
