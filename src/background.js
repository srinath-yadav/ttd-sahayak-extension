import { fetchBulletins } from './lib/bulletin.js';
import { evaluateCrowd, rushLevel, hoursLabel } from './lib/rules.js';
import { getSettings, saveSettings } from './lib/settings.js';
import { fetchUpdates, wantsAlert } from './lib/updates.js';
import { mergeHistory } from './lib/planner.js';
import { digestWeek, weeklyDigest } from './lib/digest.js';
import { actionConfig } from './lib/openmode.js';
import { fetchSsd } from './lib/ssd.js';
import { ssdAlert } from './lib/ssdalert.js';
import { fetchFestivals } from './lib/festivals.js';
import { resolveLang, t, reasonText, formatTime, localeFor } from './lib/i18n.js';
import { loadTickets, reminderTimes, upcoming } from './lib/tickets.js';

const POLL = 'poll';
const REL_PREFIX = 'rel|'; // rel|<updateId>|<eventAt>|<opens|closes|results|pay>
// When to remind, relative to each kind of date TTD announces
const LEAD = {
  closes: 3 * 3600_000, // "closes in 3 hours — apply now if you haven't"
  results: 0, // "results are out"
  pay: 3 * 3600_000 // "pay within 3 hours or lose the ticket"
};
const TKT_PREFIX = 'tkt|'; // tkt|<bookingNo>|<eve|soon>
const TTD_ORIGIN = 'https://ttdevasthanams.ap.gov.in';
const ICON = () => chrome.runtime.getURL('icons/swamy128.png');

async function schedule() {
  const { pollMinutes } = await getSettings();
  await chrome.alarms.create(POLL, {
    delayInMinutes: 0.1,
    periodInMinutes: pollMinutes
  });
}

// Toolbar icon opens the popup or the side panel, as the pilgrim chose (re-applied on every start)
async function applyOpenMode() {
  const { openIn } = await getSettings();
  const cfg = actionConfig(openIn, !!chrome.sidePanel?.setPanelBehavior);
  await chrome.action.setPopup({ popup: cfg.popup });
  await chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: cfg.openPanelOnActionClick });
}

// "Open as popup" from the side panel. Done here, not in the panel, because the order matters:
// save → the panel closes itself → only then open the popup. A popup opened while the panel is
// still closing loses focus and Chrome shuts it straight away.
async function switchToPopup(windowId) {
  await saveSettings({ openIn: 'popup' }); // the side panel sees this and closes
  await applyOpenMode();
  await new Promise((r) => setTimeout(r, 400));
  await chrome.action.openPopup?.(windowId != null ? { windowId } : undefined); // Chrome 127+
}

chrome.runtime.onInstalled.addListener(async () => {
  schedule();
  applyOpenMode();
  syncTicketAlarms();
  const { installedAt } = await chrome.storage.local.get('installedAt');
  if (!installedAt) await chrome.storage.local.set({ installedAt: Date.now() }); // for the one-time "Rate us"
});
chrome.runtime.onStartup.addListener(async () => {
  schedule();
  applyOpenMode();
  syncTicketAlarms();
  const { bulletin } = await chrome.storage.local.get('bulletin');
  setBadge(bulletin);
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.tickets) syncTicketAlarms();
  if (area === 'sync' && changes.settings) {
    const before = changes.settings.oldValue ?? {};
    const after = changes.settings.newValue ?? {};
    if (before.pollMinutes !== after.pollMinutes) schedule();
    if (before.openIn !== after.openIn) applyOpenMode();
    if (
      String(before.muteServices) !== String(after.muteServices) ||
      String(before.watchWords) !== String(after.watchWords) ||
      before.releaseReminders !== after.releaseReminders
    )
      resyncReleaseAlarms();
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === POLL) pollAll();
  else if (alarm.name.startsWith(REL_PREFIX)) remindRelease(alarm.name);
  else if (alarm.name.startsWith(TKT_PREFIX)) remindTicket(alarm.name);
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === 'refresh-crowd') {
    checkCrowd({ force: msg.force })
      .then(async (b) =>
        reply({
          ok: true,
          bulletin: b,
          history: (await chrome.storage.local.get('history')).history ?? []
        })
      )
      .catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === 'refresh-updates') {
    checkUpdates()
      .then((u) => reply({ ok: true, updates: u }))
      .catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === 'refresh-festivals') {
    checkFestivals()
      .then((festivals) => reply({ ok: true, festivals }))
      .catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === 'refresh-ssd') {
    checkSsd()
      .then((ssd) => reply({ ok: true, ssd }))
      .catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === 'switch-to-popup') {
    switchToPopup(msg.windowId)
      .then(() => reply({ ok: true }))
      .catch((e) => {
        console.warn('[TTD Sahayak] open popup', e); // older Chrome: the next icon click opens the popup
        reply({ ok: false });
      });
    return true;
  }
  if (msg?.type === 'open-pilgrims') {
    chrome.runtime.openOptionsPage();
    return;
  }
  if (msg?.type === 'open-tickets') {
    openUrl(chrome.runtime.getURL('src/options/pilgrims.html#tickets'));
    return;
  }
  if (msg?.type === 'open-ttd') {
    openUrl(msg.url);
  }
});

async function pollAll() {
  const names = ['crowd', 'updates', 'ssd', 'festivals'];
  const results = await Promise.allSettled([checkCrowd(), checkUpdates(), checkSsd(), checkFestivals()]);
  // Remember whether each TTD source worked, for "Report a problem" (diagnostics only, no personal data)
  const at = Date.now();
  const health = Object.fromEntries(
    results.map((r, i) => {
      // ok = fetched AND parsed (a null result means the page loaded but we couldn't read it)
      const ok = r.status === 'fulfilled' && r.value != null;
      const error =
        r.status === 'rejected' ? String(r.reason?.message ?? r.reason) : ok ? undefined : 'could not read the page';
      if (!ok) console.warn('[TTD Sahayak]', names[i], error);
      return [names[i], { ok, at, error }];
    })
  );
  await chrome.storage.local.set({ health });
  await maybeWeeklySummary().catch((e) => console.warn('[TTD Sahayak]', e));
}

/* ---------- Weekly summary: Sunday evening, once per week ---------- */

async function maybeWeeklySummary() {
  const week = digestWeek();
  const settings = await getSettings();
  if (!week || !settings.weeklySummary) return;
  const {
    lastDigestWeek,
    history = [],
    updates = []
  } = await chrome.storage.local.get(['lastDigestWeek', 'history', 'updates']);
  if (lastDigestWeek === week) return;
  const lang = resolveLang(settings.lang);
  const d = weeklyDigest({ history, updates, settings });
  const lines = [];
  if (d.crowd) {
    const day = new Date(`${d.crowd.quietest.date}T12:00:00+05:30`).toLocaleDateString(localeFor(lang), {
      weekday: 'long',
      timeZone: 'Asia/Kolkata'
    });
    lines.push(
      t(lang, 'notif_week_crowd', {
        h: d.crowd.avg,
        trend: d.crowd.trend ? t(lang, `week_trend_${d.crowd.trend}`) : '',
        day: `${day} (${d.crowd.quietest.hours} h)`
      })
    );
  }
  lines.push(
    d.releases.first
      ? t(lang, 'notif_week_rel', {
          n: d.releases.count,
          t: d.releases.first.title,
          when: formatTime(lang, d.releases.first.at)
        })
      : t(lang, 'notif_week_norel')
  );
  await notify(`week-${week}`, `${TTD_ORIGIN}/home/dashboard`, {
    title: t(lang, 'notif_week_title'),
    message: lines.join('\n'),
    contextMessage: 'TTD Sahayak'
  });
  await chrome.storage.local.set({ lastDigestWeek: week });
}

/* ---------- Free SSD token status (tirumala.org) ---------- */

async function checkSsd() {
  const ssd = await fetchSsd();
  if (!ssd) return ssd;
  // Alert once when the day's free tokens start being issued, and once when they are running out
  const { ssdAlertState } = await chrome.storage.local.get('ssdAlertState');
  const { state, alert } = ssdAlert(ssdAlertState, ssd);
  await chrome.storage.local.set({ ssd, ssdAlertState: state });
  const settings = await getSettings();
  if (alert && settings.ssdAlerts) {
    const lang = resolveLang(settings.lang);
    const n = ssd.balance.toLocaleString('en-IN');
    await notify(`ssd-${state.date}-${alert}`, 'https://www.tirumala.org/', {
      title: t(lang, alert === 'open' ? 'notif_ssd_open' : 'notif_ssd_low'),
      message: t(lang, alert === 'open' ? 'notif_ssd_open_msg' : 'notif_ssd_low_msg', { n, s: ssd.slot ?? '–' })
    });
  }
  return ssd;
}

/* ---------- Festivals: TTD's monthly list, refreshed at most every 12 hours ---------- */

async function checkFestivals() {
  const { festivals, festivalsAt = 0 } = await chrome.storage.local.get(['festivals', 'festivalsAt']);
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
  const { history: old = [] } = await chrome.storage.local.get('history');
  // Seed the best-day planner with a month of bulletins the first time, then just the latest few
  const list = await fetchBulletins(old.length < 14 ? 30 : 8);
  const bulletin = list[0];
  if (!bulletin) return null;
  // Keep a slim history (up to 60 days) for the trend line, weekly chart and best-day planner
  const fresh = list.map(({ id, publishedAt, compartments, compartmentsFull, directLine, darshanHours, pilgrims }) => ({
    id,
    publishedAt,
    compartments,
    compartmentsFull,
    directLine,
    darshanHours,
    pilgrims
  }));
  const history = mergeHistory(old, fresh);
  await chrome.storage.local.set({ bulletin, history, checkedAt: Date.now() });
  setBadge(bulletin);

  const settings = await getSettings();
  const lang = resolveLang(settings.lang);
  const { lastAlertedId } = await chrome.storage.local.get('lastAlertedId');
  const reasons = evaluateCrowd(bulletin, settings);

  if (settings.crowdAlerts && reasons.length && (force || bulletin.id !== lastAlertedId)) {
    await notify(`crowd-${bulletin.id}`, bulletin.link, {
      title: t(lang, 'notif_crowd_title'),
      message: reasons.map((r) => reasonText(lang, r)).join(' • '),
      contextMessage: `${t(lang, 'notif_source')} · ${formatTime(lang, bulletin.publishedAt)}`
    });
    await chrome.storage.local.set({ lastAlertedId: bulletin.id });
  }

  await maybeDailySummary(bulletin, settings, lang);
  return bulletin;
}

/* ---------- Toolbar badge: darshan hours, coloured by rush level ---------- */

const BADGE_COLORS = {
  light: '#16a34a',
  moderate: '#d97706',
  heavy: '#dc2626',
  'very-heavy': '#7f1d1d'
};

function setBadge(b) {
  if (!b) return;
  const level = rushLevel(b);
  const h = b.darshanHours?.max;
  const text = b.compartmentsFull && !h ? 'FULL' : h != null ? `${h}h` : '';
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({
    color: BADGE_COLORS[level] ?? '#7d7268'
  });
  chrome.action.setBadgeTextColor?.({ color: '#ffffff' });
}

/* ---------- Morning summary: once a day, when TTD posts the day's bulletin ---------- */

const istDate = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

async function maybeDailySummary(b, settings, lang) {
  if (!settings.dailySummary) return;
  const today = istDate(Date.now());
  // WordPress gives IST wall-clock time without an offset
  const postedDay = String(b.publishedAt).slice(0, 10);
  const { lastSummaryDay } = await chrome.storage.local.get('lastSummaryDay');
  if (postedDay !== today || lastSummaryDay === today) return;

  const compact = (n) =>
    n == null
      ? '–'
      : new Intl.NumberFormat('en-IN', {
          notation: 'compact',
          maximumFractionDigits: 1
        }).format(n);
  const level = rushLevel(b);
  await notify(`daily-${today}`, b.link, {
    title: t(lang, 'notif_daily_title', {
      level: level ? t(lang, `level_${level}`) : ''
    }).trim(),
    message: t(lang, 'notif_daily_msg', {
      hours: b.darshanHours ? t(lang, 'hours', { h: hoursLabel(b.darshanHours) }) : '–',
      comps: b.compartmentsFull ? t(lang, 'all_full') : (b.compartments ?? '–'),
      pilgrims: compact(b.pilgrims),
      laddus: b.ladduLakh != null ? compact(Math.round(b.ladduLakh * 100000)) : '–'
    }),
    contextMessage: t(lang, 'notif_source')
  });
  await chrome.storage.local.set({ lastSummaryDay: today });
}

/* ---------- Booking updates + release reminders ---------- */

async function checkUpdates() {
  const updates = await fetchUpdates();
  const settings = await getSettings();
  const lang = resolveLang(settings.lang);
  const { seenUpdates } = await chrome.storage.local.get('seenUpdates');
  const firstRun = !seenUpdates;
  const seen = seenUpdates || {};

  for (const u of updates) {
    const isNew = !(u.id in seen);
    const changed = !isNew && seen[u.id] !== u.hash;
    if (!firstRun && settings.updateAlerts && (isNew || changed) && !u.soldOut && wantsAlert(u, settings)) {
      await notify(`upd-${u.id}-${Date.now()}`, u.link, {
        title: t(lang, isNew ? 'notif_new' : 'notif_updated', { t: u.title }),
        message: u.text.slice(0, 180),
        contextMessage: 'TTD'
      });
    }
    seen[u.id] = u.hash;
  }

  await chrome.storage.local.set({
    updates,
    seenUpdates: seen,
    updatesCheckedAt: Date.now()
  });
  await syncReleaseAlarms(updates, settings);
  return updates;
}

// Settings changed (services muted/unmuted, watch words): reschedule from the cached announcements
async function resyncReleaseAlarms() {
  const { updates = [] } = await chrome.storage.local.get('updates');
  await syncReleaseAlarms(updates, await getSettings());
}

async function syncReleaseAlarms(updates, settings) {
  const existing = (await chrome.alarms.getAll()).filter((a) => a.name.startsWith(REL_PREFIX));
  const wanted = new Map();

  if (settings.releaseReminders) {
    const now = Date.now();
    for (const u of updates) {
      if (u.soldOut || !wantsAlert(u, settings)) continue;
      for (const e of u.events) {
        const kind = e.kind || 'opens';
        const lead = kind === 'opens' ? settings.leadMinutes * 60_000 : LEAD[kind];
        if (lead == null) continue;
        const when = e.at - lead;
        if (when > now) wanted.set(`${REL_PREFIX}${u.id}|${e.at}|${kind}`, when);
      }
    }
  }

  for (const a of existing) if (!wanted.has(a.name)) await chrome.alarms.clear(a.name);
  for (const [name, when] of wanted) {
    if (!existing.some((a) => a.name === name)) await chrome.alarms.create(name, { when });
  }
}

async function remindRelease(alarmName) {
  const [, id, at, kind = 'opens'] = alarmName.split('|');
  const { updates = [] } = await chrome.storage.local.get('updates');
  const u = updates.find((x) => String(x.id) === id);
  if (!u) return;
  const lang = resolveLang((await getSettings()).lang);
  if (kind !== 'opens') {
    // Registration closing, results out, payment deadline — straight from TTD's own announcement
    const hours = Math.max(1, Math.round((Number(at) - Date.now()) / 3600_000));
    await notify(`rel-${id}-${at}-${kind}`, u.link, {
      title: t(lang, `notif_${kind}_title`, { t: u.title, h: hours }),
      message: t(lang, `notif_${kind}_msg`, { t: formatTime(lang, Number(at)) }),
      contextMessage: 'TTD',
      requireInteraction: kind !== 'results'
    });
    return;
  }
  const mins = Math.max(0, Math.round((Number(at) - Date.now()) / 60_000));
  const r = await readiness();
  const checks = [
    r.login === 'ok' ? '✓ ' + t(lang, 'rd_login_ok') : '⚠ ' + t(lang, 'rd_login_no'),
    r.pilgrims ? '✓ ' + t(lang, 'rd_pilgrims', { n: r.pilgrims }) : '⚠ ' + t(lang, 'rd_no_pilgrims')
  ].join('  ·  ');
  await notify(`rel-${id}-${at}`, u.link, {
    title: t(lang, mins ? 'notif_rel_soon' : 'notif_rel_now', {
      t: u.title,
      m: mins
    }),
    message: `${t(lang, 'notif_rel_msg', { t: formatTime(lang, Number(at)) })}\n${checks}`,
    contextMessage: 'TTD',
    requireInteraction: true
  });
}

/* ---------- Release-day readiness ---------- */

// login: 'ok' if a TTD tab showed "Log Out" in the last 30 minutes, 'no' if it showed "Login", else 'unknown'
async function readiness() {
  const { ttdLogin, booking } = await chrome.storage.local.get(['ttdLogin', 'booking']);
  const fresh = ttdLogin && Date.now() - ttdLogin.at < 30 * 60_000;
  return {
    login: fresh ? (ttdLogin.loggedIn ? 'ok' : 'no') : 'unknown',
    pilgrims: booking?.pilgrims?.length ?? 0
  };
}

/* ---------- Ticket wallet reminders ---------- */

async function syncTicketAlarms() {
  const existing = (await chrome.alarms.getAll()).filter((a) => a.name.startsWith(TKT_PREFIX));
  const wanted = new Map();
  const now = Date.now();
  for (const tk of upcoming(await loadTickets())) {
    for (const r of reminderTimes(tk.at)) {
      if (r.when > now) wanted.set(`${TKT_PREFIX}${tk.no}|${r.kind}`, r.when);
    }
  }
  for (const a of existing) if (wanted.get(a.name) !== a.scheduledTime) await chrome.alarms.clear(a.name);
  for (const [name, when] of wanted) {
    if (!existing.some((a) => a.name === name && a.scheduledTime === when)) await chrome.alarms.create(name, { when });
  }
}

async function remindTicket(alarmName) {
  const [, no, kind] = alarmName.split('|');
  const tk = (await loadTickets()).find((x) => x.no === no);
  if (!tk) return;
  const lang = resolveLang((await getSettings()).lang);
  const service = tk.service || 'TTD';
  await notify(`tkt-${no}-${kind}`, chrome.runtime.getURL('src/options/pilgrims.html#tickets'), {
    title: t(lang, kind === 'eve' ? 'tk_notif_eve' : 'tk_notif_soon', { s: service }),
    message: t(lang, tk.place ? 'tk_notif_msg' : 'tk_notif_msg_noplace', {
      t: formatTime(lang, tk.at),
      p: tk.place
    }),
    contextMessage: t(lang, 'tk_carry'),
    requireInteraction: kind === 'soon'
  });
}

/* ---------- Notifications ---------- */

async function notify(id, url, opts) {
  const { notifLinks = {} } = await chrome.storage.local.get('notifLinks');
  notifLinks[id] = url;
  const keys = Object.keys(notifLinks);
  if (keys.length > 50) keys.slice(0, keys.length - 50).forEach((k) => delete notifLinks[k]);
  await chrome.storage.local.set({ notifLinks });
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: ICON(),
    priority: 2,
    ...opts
  });
}

chrome.notifications.onClicked.addListener(async (id) => {
  const { notifLinks = {} } = await chrome.storage.local.get('notifLinks');
  await openUrl(notifLinks[id] || `${TTD_ORIGIN}/home/dashboard`);
  chrome.notifications.clear(id);
});
