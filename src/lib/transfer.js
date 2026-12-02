// "Send tickets to my phone": the extension shows a QR code; the phone's camera opens the web app
// with the tickets in the link's #fragment, which browsers never send to any server.
// Only ticket basics travel (no QR photos — those are too big for a QR code; add them on the phone).

import { validateTicket } from './tickets.js';

export const APP_URL = 'https://srinath-yadav.github.io/ttd-sahayak-extension/app/';
const MAX = 6; // keeps the QR code small enough to scan easily

const b64url = (s) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const unb64url = (s) =>
  new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

// Upcoming tickets first (soonest first), at most MAX → compact rows [no, service, at, place, pilgrims]
export function encodeTickets(tickets = [], now = Date.now()) {
  const rows = tickets
    .filter((t) => t && Number.isFinite(t.at) && t.at > now - 6 * 3600_000)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX)
    .map((t) => [t.no || '', t.service || '', t.at, t.place || '', t.pilgrims || 0]);
  return rows.length ? b64url(JSON.stringify([1, rows])) : null;
}

export const transferUrl = (tickets, now) => {
  const code = encodeTickets(tickets, now);
  return code ? `${APP_URL}#import=${code}` : null;
};

// → valid tickets, or [] for anything malformed (never throws)
export function decodeTickets(code) {
  try {
    const [version, rows] = JSON.parse(unb64url(String(code)));
    if (version !== 1 || !Array.isArray(rows)) return [];
    return rows
      .slice(0, MAX)
      .map(([no, service, at, place, pilgrims]) => validateTicket({ no, service, at, place, pilgrims }))
      .filter((r) => r && r.ok)
      .map((r) => r.value);
  } catch {
    return [];
  }
}

// From a location.hash like "#import=…"
export const importCodeFrom = (hash) => (String(hash).match(/^#import=([A-Za-z0-9_-]+)$/) || [])[1] || null;
