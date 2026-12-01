import { fetchLatestBulletin } from './lib/bulletin.js';
import { evaluateCrowd } from './lib/rules.js';
import { getSettings } from './lib/settings.js';
import { fetchUpdates } from './lib/updates.js';

const POLL = 'poll';
const REL_PREFIX = 'rel|'; // rel|<updateId>|<releaseAt>
const ICON = () => chrome.runtime.getURL('icons/icon128.png');
const fmtTime = (ts) => new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

async function schedule() {
  const { pollMinutes } = await getSettings();
  await chrome.alarms.create(POLL, { delayInMinutes: 0.1, periodInMinutes: pollMinutes });
}

chrome.runtime.onInstalled.addListener(schedule);
chrome.runtime.onStartup.addListener(schedule);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.settings) schedule();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === POLL) pollAll();
  else if (alarm.name.startsWith(REL_PREFIX)) remindRelease(alarm.name);
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === 'refresh-crowd') {
    checkCrowd({ force: msg.force })
      .then((b) => reply({ ok: true, bulletin: b }))
      .catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === 'refresh-updates') {
    checkUpdates()
      .then((u) => reply({ ok: true, updates: u }))
      .catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  }
});

async function pollAll() {
  await Promise.allSettled([checkCrowd(), checkUpdates()]).then((r) =>
    r.filter((x) => x.status === 'rejected').forEach((x) => console.warn('[TTD Sahayak]', x.reason))
  );
}

/* ---------- Crowd alerts (Step 1) ---------- */

async function checkCrowd({ force = false } = {}) {
  const bulletin = await fetchLatestBulletin();
  if (!bulletin) return null;
  await chrome.storage.local.set({ bulletin, checkedAt: Date.now() });

  const settings = await getSettings();
  const { lastAlertedId } = await chrome.storage.local.get('lastAlertedId');
  const reasons = evaluateCrowd(bulletin, settings);

  if (settings.crowdAlerts && reasons.length && (force || bulletin.id !== lastAlertedId)) {
    await notify(`crowd-${bulletin.id}`, bulletin.link, {
      title: 'Good time for Tirumala darshan 🙏',
      message: reasons.join(' • '),
      contextMessage: `TTD bulletin · ${fmtTime(bulletin.publishedAt)}`
    });
    await chrome.storage.local.set({ lastAlertedId: bulletin.id });
  }
  return bulletin;
}

/* ---------- Booking updates + release reminders (Step 2) ---------- */

async function checkUpdates() {
  const updates = await fetchUpdates();
  const settings = await getSettings();
  const { seenUpdates } = await chrome.storage.local.get('seenUpdates');
  const firstRun = !seenUpdates;
  const seen = seenUpdates || {};

  for (const u of updates) {
    const isNew = !(u.id in seen);
    const changed = !isNew && seen[u.id] !== u.hash;
    if (!firstRun && settings.updateAlerts && (isNew || changed) && !u.soldOut) {
      await notify(`upd-${u.id}-${Date.now()}`, u.link, {
        title: `${isNew ? 'New' : 'Updated'}: ${u.title}`,
        message: u.text.slice(0, 180),
        contextMessage: 'TTD booking portal'
      });
    }
    seen[u.id] = u.hash;
  }

  await chrome.storage.local.set({ updates, seenUpdates: seen, updatesCheckedAt: Date.now() });
  await syncReleaseAlarms(updates, settings);
  return updates;
}

async function syncReleaseAlarms(updates, settings) {
  const existing = (await chrome.alarms.getAll()).filter((a) => a.name.startsWith(REL_PREFIX));
  const wanted = new Map();

  if (settings.releaseReminders) {
    const now = Date.now();
    for (const u of updates) {
      if (u.soldOut) continue;
      for (const e of u.events) {
        if (e.kind !== 'opens') continue;
        const when = e.at - settings.leadMinutes * 60_000;
        if (when > now) wanted.set(`${REL_PREFIX}${u.id}|${e.at}`, when);
      }
    }
  }

  for (const a of existing) if (!wanted.has(a.name)) await chrome.alarms.clear(a.name);
  for (const [name, when] of wanted) {
    if (!existing.some((a) => a.name === name)) await chrome.alarms.create(name, { when });
  }
}

async function remindRelease(alarmName) {
  const [, id, at] = alarmName.split('|');
  const { updates = [] } = await chrome.storage.local.get('updates');
  const u = updates.find((x) => String(x.id) === id);
  if (!u) return;
  const mins = Math.max(0, Math.round((Number(at) - Date.now()) / 60_000));
  await notify(`rel-${id}-${at}`, u.link, {
    title: `⏰ ${u.title} opens ${mins ? `in ${mins} min` : 'now'}`,
    message: `Release at ${fmtTime(Number(at))}. Log in to the TTD portal now and keep pilgrim details ready.`,
    contextMessage: 'TTD booking portal',
    requireInteraction: true
  });
}

/* ---------- Notifications ---------- */

async function notify(id, url, opts) {
  const { notifLinks = {} } = await chrome.storage.local.get('notifLinks');
  notifLinks[id] = url;
  // keep the map small
  const keys = Object.keys(notifLinks);
  if (keys.length > 50) keys.slice(0, keys.length - 50).forEach((k) => delete notifLinks[k]);
  await chrome.storage.local.set({ notifLinks });
  chrome.notifications.create(id, { type: 'basic', iconUrl: ICON(), priority: 2, ...opts });
}

chrome.notifications.onClicked.addListener(async (id) => {
  const { notifLinks = {} } = await chrome.storage.local.get('notifLinks');
  chrome.tabs.create({ url: notifLinks[id] || 'https://ttdevasthanams.ap.gov.in/home/dashboard' });
  chrome.notifications.clear(id);
});
