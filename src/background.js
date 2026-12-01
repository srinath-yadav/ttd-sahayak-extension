import { fetchBulletins } from "./lib/bulletin.js";
import { evaluateCrowd, rushLevel, hoursLabel } from "./lib/rules.js";
import { getSettings } from "./lib/settings.js";
import { fetchUpdates } from "./lib/updates.js";
import { fetchSsd } from "./lib/ssd.js";
import { fetchFestivals } from "./lib/festivals.js";
import { resolveLang, t, reasonText, formatTime } from "./lib/i18n.js";

const POLL = "poll";
const REL_PREFIX = "rel|"; // rel|<updateId>|<releaseAt>
const TTD_ORIGIN = "https://ttdevasthanams.ap.gov.in";
const ICON = () => chrome.runtime.getURL("icons/swamy128.png");

async function schedule() {
  const { pollMinutes } = await getSettings();
  await chrome.alarms.create(POLL, {
    delayInMinutes: 0.1,
    periodInMinutes: pollMinutes,
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  schedule();
  const { installedAt } = await chrome.storage.local.get("installedAt");
  if (!installedAt) await chrome.storage.local.set({ installedAt: Date.now() }); // for the one-time "Rate us"
});
chrome.runtime.onStartup.addListener(async () => {
  schedule();
  const { bulletin } = await chrome.storage.local.get("bulletin");
  setBadge(bulletin);
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes.settings) {
    const before = changes.settings.oldValue?.pollMinutes;
    const after = changes.settings.newValue?.pollMinutes;
    if (before !== after) schedule();
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === POLL) pollAll();
  else if (alarm.name.startsWith(REL_PREFIX)) remindRelease(alarm.name);
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === "refresh-crowd") {
    checkCrowd({ force: msg.force })
      .then(async (b) =>
        reply({
          ok: true,
          bulletin: b,
          history: (await chrome.storage.local.get("history")).history ?? [],
        }),
      )
      .catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === "refresh-updates") {
    checkUpdates()
      .then((u) => reply({ ok: true, updates: u }))
      .catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === "refresh-festivals") {
    checkFestivals()
      .then((festivals) => reply({ ok: true, festivals }))
      .catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === "refresh-ssd") {
    checkSsd()
      .then((ssd) => reply({ ok: true, ssd }))
      .catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === "open-ttd") {
    openUrl(msg.url);
  }
});

async function pollAll() {
  await Promise.allSettled([
    checkCrowd(),
    checkUpdates(),
    checkSsd(),
    checkFestivals(),
  ]).then((r) =>
    r
      .filter((x) => x.status === "rejected")
      .forEach((x) => console.warn("[TTD Sahayak]", x.reason)),
  );
}

/* ---------- Free SSD token status (tirumala.org) ---------- */

async function checkSsd() {
  const ssd = await fetchSsd();
  if (ssd) await chrome.storage.local.set({ ssd });
  return ssd;
}

/* ---------- Festivals: TTD's monthly list, refreshed at most every 12 hours ---------- */

async function checkFestivals() {
  const { festivals, festivalsAt = 0 } = await chrome.storage.local.get([
    "festivals",
    "festivalsAt",
  ]);
  if (festivals && Date.now() - festivalsAt < 12 * 3600_000) return festivals;
  const fresh = await fetchFestivals();
  await chrome.storage.local.set({ festivals: fresh, festivalsAt: Date.now() });
  return fresh;
}

/* ---------- Open links: reuse an open TTD tab so the login session carries over ---------- */

async function openUrl(url) {
  if (!url) return;
  if (url.startsWith(TTD_ORIGIN)) {
    const [tab] = await chrome.tabs.query({ url: `${TTD_ORIGIN}/*` });
    if (tab) {
      await chrome.tabs.update(tab.id, { url, active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
      return;
    }
  }
  await chrome.tabs.create({ url });
}

/* ---------- Crowd alerts ---------- */

async function checkCrowd({ force = false } = {}) {
  const list = await fetchBulletins(8);
  const bulletin = list[0];
  if (!bulletin) return null;
  // Keep a slim 8-day history for the trend line and weekly chart
  const history = list.map(
    ({
      id,
      publishedAt,
      compartments,
      compartmentsFull,
      directLine,
      darshanHours,
      pilgrims,
    }) => ({
      id,
      publishedAt,
      compartments,
      compartmentsFull,
      directLine,
      darshanHours,
      pilgrims,
    }),
  );
  await chrome.storage.local.set({ bulletin, history, checkedAt: Date.now() });
  setBadge(bulletin);

  const settings = await getSettings();
  const lang = resolveLang(settings.lang);
  const { lastAlertedId } = await chrome.storage.local.get("lastAlertedId");
  const reasons = evaluateCrowd(bulletin, settings);

  if (
    settings.crowdAlerts &&
    reasons.length &&
    (force || bulletin.id !== lastAlertedId)
  ) {
    await notify(`crowd-${bulletin.id}`, bulletin.link, {
      title: t(lang, "notif_crowd_title"),
      message: reasons.map((r) => reasonText(lang, r)).join(" • "),
      contextMessage: `${t(lang, "notif_source")} · ${formatTime(lang, bulletin.publishedAt)}`,
    });
    await chrome.storage.local.set({ lastAlertedId: bulletin.id });
  }

  await maybeDailySummary(bulletin, settings, lang);
  return bulletin;
}

/* ---------- Toolbar badge: darshan hours, coloured by rush level ---------- */

const BADGE_COLORS = {
  light: "#16a34a",
  moderate: "#d97706",
  heavy: "#dc2626",
  "very-heavy": "#7f1d1d",
};

function setBadge(b) {
  if (!b) return;
  const level = rushLevel(b);
  const h = b.darshanHours?.max;
  const text =
    b.compartmentsFull && !h ? "FULL"
    : h != null ? `${h}h`
    : "";
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({
    color: BADGE_COLORS[level] ?? "#7d7268",
  });
  chrome.action.setBadgeTextColor?.({ color: "#ffffff" });
}

/* ---------- Morning summary: once a day, when TTD posts the day's bulletin ---------- */

const istDate = (d) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

async function maybeDailySummary(b, settings, lang) {
  if (!settings.dailySummary) return;
  const today = istDate(Date.now());
  // WordPress gives IST wall-clock time without an offset
  const postedDay = String(b.publishedAt).slice(0, 10);
  const { lastSummaryDay } = await chrome.storage.local.get("lastSummaryDay");
  if (postedDay !== today || lastSummaryDay === today) return;

  const compact = (n) =>
    n == null ? "–" : (
      new Intl.NumberFormat("en-IN", {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(n)
    );
  const level = rushLevel(b);
  await notify(`daily-${today}`, b.link, {
    title: t(lang, "notif_daily_title", {
      level: level ? t(lang, `level_${level}`) : "",
    }).trim(),
    message: t(lang, "notif_daily_msg", {
      hours:
        b.darshanHours ?
          t(lang, "hours", { h: hoursLabel(b.darshanHours) })
        : "–",
      comps: b.compartmentsFull ? t(lang, "all_full") : (b.compartments ?? "–"),
      pilgrims: compact(b.pilgrims),
      laddus:
        b.ladduLakh != null ? compact(Math.round(b.ladduLakh * 100000)) : "–",
    }),
    contextMessage: t(lang, "notif_source"),
  });
  await chrome.storage.local.set({ lastSummaryDay: today });
}

/* ---------- Booking updates + release reminders ---------- */

async function checkUpdates() {
  const updates = await fetchUpdates();
  const settings = await getSettings();
  const lang = resolveLang(settings.lang);
  const { seenUpdates } = await chrome.storage.local.get("seenUpdates");
  const firstRun = !seenUpdates;
  const seen = seenUpdates || {};

  for (const u of updates) {
    const isNew = !(u.id in seen);
    const changed = !isNew && seen[u.id] !== u.hash;
    if (
      !firstRun &&
      settings.updateAlerts &&
      (isNew || changed) &&
      !u.soldOut
    ) {
      await notify(`upd-${u.id}-${Date.now()}`, u.link, {
        title: t(lang, isNew ? "notif_new" : "notif_updated", { t: u.title }),
        message: u.text.slice(0, 180),
        contextMessage: "TTD",
      });
    }
    seen[u.id] = u.hash;
  }

  await chrome.storage.local.set({
    updates,
    seenUpdates: seen,
    updatesCheckedAt: Date.now(),
  });
  await syncReleaseAlarms(updates, settings);
  return updates;
}

async function syncReleaseAlarms(updates, settings) {
  const existing = (await chrome.alarms.getAll()).filter((a) =>
    a.name.startsWith(REL_PREFIX),
  );
  const wanted = new Map();

  if (settings.releaseReminders) {
    const now = Date.now();
    for (const u of updates) {
      if (u.soldOut) continue;
      for (const e of u.events) {
        if (e.kind !== "opens") continue;
        const when = e.at - settings.leadMinutes * 60_000;
        if (when > now) wanted.set(`${REL_PREFIX}${u.id}|${e.at}`, when);
      }
    }
  }

  for (const a of existing)
    if (!wanted.has(a.name)) await chrome.alarms.clear(a.name);
  for (const [name, when] of wanted) {
    if (!existing.some((a) => a.name === name))
      await chrome.alarms.create(name, { when });
  }
}

async function remindRelease(alarmName) {
  const [, id, at] = alarmName.split("|");
  const { updates = [] } = await chrome.storage.local.get("updates");
  const u = updates.find((x) => String(x.id) === id);
  if (!u) return;
  const lang = resolveLang((await getSettings()).lang);
  const mins = Math.max(0, Math.round((Number(at) - Date.now()) / 60_000));
  await notify(`rel-${id}-${at}`, u.link, {
    title: t(lang, mins ? "notif_rel_soon" : "notif_rel_now", {
      t: u.title,
      m: mins,
    }),
    message: t(lang, "notif_rel_msg", { t: formatTime(lang, Number(at)) }),
    contextMessage: "TTD",
    requireInteraction: true,
  });
}

/* ---------- Notifications ---------- */

async function notify(id, url, opts) {
  const { notifLinks = {} } = await chrome.storage.local.get("notifLinks");
  notifLinks[id] = url;
  const keys = Object.keys(notifLinks);
  if (keys.length > 50)
    keys.slice(0, keys.length - 50).forEach((k) => delete notifLinks[k]);
  await chrome.storage.local.set({ notifLinks });
  chrome.notifications.create(id, {
    type: "basic",
    iconUrl: ICON(),
    priority: 2,
    ...opts,
  });
}

chrome.notifications.onClicked.addListener(async (id) => {
  const { notifLinks = {} } = await chrome.storage.local.get("notifLinks");
  await openUrl(notifLinks[id] || `${TTD_ORIGIN}/home/dashboard`);
  chrome.notifications.clear(id);
});
