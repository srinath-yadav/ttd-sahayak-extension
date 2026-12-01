// Ticket wallet: bookings the pilgrim saved, and the darshan-day reminders for them.
// Stored only in chrome.storage.local (this browser) — never synced or sent anywhere.

const KEY = 'tickets';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const IST = '+05:30';

// "Feb 07, 2027 10:00 PM" / "07-02-2027 10:00" / "7 Feb 2027, 10 AM" → epoch ms (IST), or null
export function parseTtdDateTime(text) {
  const s = String(text || '').trim();
  let y, mo, d;
  let m = s.match(/([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/); // Feb 07, 2027
  if (m) [y, mo, d] = [+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), +m[2]];
  if (!m && (m = s.match(/(\d{1,2})\s+([A-Za-z]{3,})\.?,?\s+(\d{4})/))) {
    [y, mo, d] = [+m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), +m[1]]; // 7 Feb 2027
  }
  if (!m && (m = s.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/))) [y, mo, d] = [+m[3], +m[2] - 1, +m[1]]; // 07-02-2027
  if (!m && (m = s.match(/(\d{4})-(\d{2})-(\d{2})/))) [y, mo, d] = [+m[1], +m[2] - 1, +m[3]]; // 2027-02-07
  if (!m || mo < 0 || mo > 11 || !d) return null;

  let h = 0;
  let min = 0;
  const tm = s.slice(m.index + m[0].length).match(/(\d{1,2})(?::(\d{2}))?\s*([AaPp][Mm])?/);
  if (tm && (tm[2] || tm[3])) {
    h = +tm[1] % 24;
    min = +(tm[2] || 0);
    const ap = tm[3]?.toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
  }
  const iso = `${y}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}:00${IST}`;
  const at = Date.parse(iso);
  return Number.isNaN(at) ? null : at;
}

// Reads one booking card's text from TTD's Booking History page (label line, then value line)
export function parseBookingCard(text) {
  const lines = String(text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const after = (re) => {
    const i = lines.findIndex((l) => re.test(l));
    return i >= 0 ? lines[i + 1] : undefined;
  };
  const noLine = after(/^booking\s*no\.?$/i);
  if (!noLine) return null;
  // The booking number and the service name can share a line or sit on two lines
  const parts = noLine.match(/^([A-Z0-9]{8,})\s*(.*)$/);
  const no = parts?.[1];
  if (!no) return null;
  let service = parts[2];
  if (!service) {
    const i = lines.indexOf(noLine);
    const nextLine = lines[i + 1];
    if (nextLine && !/^booking|^number|^status/i.test(nextLine)) service = nextLine;
  }
  // "SEVA DATE & TIME" / "DARSHAN DATE" — never the "BOOKING DATE & TIME" (that is when it was booked)
  const when = after(/^(seva|darshan|slot|visit|reporting)\s*date(\s*(&|and)\s*time)?$/i);
  const at = when ? parseTtdDateTime(when) : null;
  return {
    no,
    service: (service || '').trim(),
    status: (after(/^booking\s*status$/i) || '').toUpperCase(),
    pilgrims: Number(after(/^(number\s*of\s*pilgrims?|no\.?\s*of\s*persons)$/i)) || null,
    at,
    whenText: at ? when : '',
    place: after(/^reporting\s*(location|place|point)$/i) || ''
  };
}

// Reminder moments for one ticket: 7 PM IST the evening before, and 2 hours before
export function reminderTimes(at) {
  const day = new Date(at + 5.5 * 3600_000); // shift so UTC fields read as IST
  const eveningBefore = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() - 1, 19, 0) - 5.5 * 3600_000;
  return [
    { kind: 'eve', when: eveningBefore },
    { kind: 'soon', when: at - 2 * 3600_000 }
  ];
}

export function validateTicket(t) {
  const errors = {};
  const no = String(t.no || '')
    .trim()
    .toUpperCase();
  if (!no) errors.no = 'pl_err_required';
  const at = typeof t.at === 'number' ? t.at : parseTtdDateTime(t.when);
  if (!at) errors.when = 'tk_err_when';
  return {
    ok: !Object.keys(errors).length,
    errors,
    value: {
      no,
      service: String(t.service || '').trim(),
      at,
      place: String(t.place || '').trim(),
      pilgrims: Number(t.pilgrims) || null,
      addedAt: t.addedAt || Date.now()
    }
  };
}

export async function loadTickets() {
  const { [KEY]: list } = await chrome.storage.local.get(KEY);
  return Array.isArray(list) ? list : [];
}

export async function saveTickets(list) {
  await chrome.storage.local.set({ [KEY]: [...list].sort((a, b) => a.at - b.at) });
}

export async function addTicket(ticket) {
  const list = await loadTickets();
  const i = list.findIndex((x) => x.no === ticket.no);
  if (i >= 0) list[i] = { ...list[i], ...ticket };
  else list.push(ticket);
  await saveTickets(list);
  return i < 0;
}

// Google Calendar link for a saved ticket: 2 hours from the darshan/reporting time
export function ticketCalendarUrl(tk, { title, details }) {
  const z = (ts) =>
    new Date(ts)
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${z(tk.at)}/${z(tk.at + 2 * 3600_000)}`,
    details,
    ctz: 'Asia/Kolkata'
  });
  if (tk.place) params.set('location', `${tk.place}, Tirumala`);
  return `https://calendar.google.com/calendar/render?${params}`;
}

// Upcoming = not more than 6 hours past its time
export const upcoming = (list, now = Date.now()) =>
  list.filter((t) => t.at > now - 6 * 3600_000).sort((a, b) => a.at - b.at);
