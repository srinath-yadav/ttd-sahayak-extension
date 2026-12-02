import { evaluateCrowd, rushLevel, hoursLabel } from '../lib/rules.js';
import { getSettings, saveSettings, saveSettingsFrom, validateNumbers, NUMBER_LIMITS } from '../lib/settings.js';
import { LANGS, resolveLang, t, reasonText, formatTime, localeFor } from '../lib/i18n.js';
import { getWeather, weatherInfo, COLD_BELOW } from '../lib/weather.js';
import { SERVICES, serviceOf, parseWatchWords, matchesWatch } from '../lib/updates.js';
import { packingList } from '../lib/packing.js';
import { notesSince } from '../lib/whatsnew.js';
import { PLACES, mapsUrl } from '../lib/places.js';
import { TEMPLES, LINKS } from '../lib/temples.js';
import { buildReport } from '../lib/report.js';
import { shareTargets, SHARE_ICONS } from '../lib/share.js';
import { bestDays, MIN_DAYS } from '../lib/planner.js';
import { heatmapCells, HEATMAP_MIN } from '../lib/heatmap.js';
import { switchedToPopup } from '../lib/openmode.js';
import { musicFor, channelUrl, playerUrl, youtubeUrl, findTrack, isValidSrc, switchForLang } from '../lib/music.js';
import { darshanDay, countdownParts } from '../lib/dayplan.js';
import { tripMessage } from '../lib/trip.js';
import { pilgrimChips, contactChips, hasContact } from '../lib/quickcopy.js';
import { festivalCalendarUrl } from '../lib/festivals.js';
import { shouldAskRate, snoozeRate, reviewsUrl } from '../lib/rate.js';
import {
  CONTACT_EMAIL,
  GITHUB_REPO,
  LINKEDIN,
  UPI_ID,
  UPI_QR_IMAGE,
  STORE_URL,
  SHARE_URL,
  FESTIVALS
} from '../config.js';

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  kids
    .flat()
    .filter((k) => k != null && k !== false)
    .forEach((k) => node.append(k));
  return node;
};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
// The same page runs as the toolbar popup AND as the side panel (stays open beside the TTD site)
const isPopup = chrome.extension?.getViews?.({ type: 'popup' })?.includes(window) ?? true;
document.body.classList.toggle('panel', !isPopup);
const closeIfPopup = () => {
  if (isPopup) window.close(); // the side panel stays open
};
// Restart an element's CSS animation (e.g. after its text changes)
const replay = (el) => {
  if (reducedMotion || !el) return;
  el.style.animation = 'none';
  void el.offsetWidth; // force a reflow so the animation starts again
  el.style.animation = '';
};

let lang = 'en';
const cache = {
  bulletin: null,
  history: [],
  updates: [],
  ssd: null,
  festivals: [],
  weather: null,
  checkedAt: null, // when the crowd data was last fetched (for the offline banner)
  watchWords: []
};
const tr = (key, vars) => t(lang, key, vars);
const fmt = (n) => (n == null ? '–' : Math.round(n).toLocaleString('en-IN'));
const compact = (n) =>
  n == null
    ? '–'
    : new Intl.NumberFormat('en-IN', {
        notation: 'compact',
        maximumFractionDigits: 1
      }).format(n);

/* ---------- Count-up numbers (#7) ---------- */
function countUp(el, to, format = fmt, ms = 800) {
  if (to == null) {
    el.textContent = '–';
    return;
  }
  if (el.dataset.v === String(to)) {
    el.textContent = format(to);
    return;
  } // no re-animate on re-render
  el.dataset.v = String(to);
  if (reducedMotion) {
    el.textContent = format(to);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / ms);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = format(to * eased);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- Language ---------- */
function applyStaticText() {
  document.documentElement.lang = lang;
  labelPanelButton();
  document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = tr(el.dataset.i18n)));
}

function fillLangPickers() {
  for (const sel of [$('lang'), $('lang-quick')]) {
    sel.replaceChildren(...LANGS.map((l) => h('option', { value: l.code, textContent: l.label })));
    sel.value = lang;
  }
  $('welcome-langs').replaceChildren(
    ...LANGS.map((l) => {
      const b = h('button', {
        type: 'button',
        textContent: l.label,
        className: l.code === lang ? 'on' : ''
      });
      b.addEventListener('click', () => setLang(l.code));
      return b;
    })
  );
}

async function setLang(code) {
  lang = resolveLang(code);
  await saveSettings({ lang });
  $('lang').value = $('lang-quick').value = lang;
  [...$('welcome-langs').children].forEach((b, i) => b.classList.toggle('on', LANGS[i].code === lang));
  applyStaticText();
  // Music follows the language right away, even mid-song (a shared chant just keeps playing)
  if (playing) {
    const next = switchForLang(playing, lang);
    if (next && next !== playing) playTrack(next);
  }
  renderCrowd(cache.bulletin, cache.history, { quiet: true });
  renderUpdates(cache.updates);
  renderSsd(cache.ssd);
  renderFestival();
  renderBestDays();
  renderServiceChoices((await getSettings()).muteServices);
  $('watch-words').placeholder = tr('watch_placeholder');
  renderWatchState();
  renderPacking();
  renderListen();
  renderTicket();
  renderQuickCopy();
  renderShortcut();
  renderOffline();
  whatsNewRender?.();
  renderPlaces();
  renderGuides();
}

/* ---------- Tabs ---------- */
document.querySelectorAll('.tabs button').forEach((btn) =>
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tabs button, .tab').forEach((n) => n.classList.remove('active'));
    btn.classList.add('active');
    $(`tab-${btn.dataset.tab}`).classList.add('active');
  })
);

/* ---------- Open TTD pages in the existing TTD tab ---------- */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a.ttd-link');
  if (!a) return;
  e.preventDefault();
  chrome.runtime.sendMessage({
    type: 'open-ttd',
    url: a.dataset.url || a.href
  });
  closeIfPopup();
});

/* ---------- Petals on good news (#8) ---------- */
let petalsShown = false;
function petalShower() {
  if (petalsShown || reducedMotion) return;
  petalsShown = true;
  const box = $('petals');
  for (let i = 0; i < 18; i++) {
    const p = h('span', { className: 'petal' + (i % 4 === 0 ? ' red' : '') });
    p.style.left = `${Math.random() * 100}%`;
    p.style.animationDuration = `${2.6 + Math.random() * 2}s`;
    p.style.animationDelay = `${Math.random() * 1.2}s`;
    p.style.setProperty('--drift', `${(Math.random() - 0.5) * 120}px`);
    p.style.setProperty('--spin', `${(Math.random() - 0.5) * 720}deg`);
    box.append(p);
  }
  setTimeout(() => box.replaceChildren(), 5500);
}

/* ---------- Dates (IST) ---------- */
const istDay = (d = Date.now()) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD
const prettyDay = (ymd) =>
  new Date(ymd + 'T12:00:00+05:30').toLocaleDateString(localeFor(lang), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata'
  });

/* ---------- Best day to visit (from the stored bulletin history) ---------- */
function renderBestDays() {
  const avoid = allFestivals()
    .filter((f) => f.big)
    .map((f) => f.date);
  const { days, picks } = bestDays(cache.history, { today: istDay(), avoid });
  $('best-wrap').hidden = !days;
  if (!days) return;
  $('best').replaceChildren(
    ...picks.map((p) =>
      h('li', {}, h('b', { textContent: prettyDay(p.date) }), h('span', { textContent: tr('best_avg', { h: p.avg }) }))
    )
  );
  $('best').hidden = !picks.length;
  $('best-note').textContent = picks.length
    ? tr('best_note', { n: days })
    : tr('best_wait', { n: Math.min(days, MIN_DAYS) });
}

/* ---------- Festivals: TTD's monthly list (+ extra dates from config.js) ---------- */
function allFestivals() {
  const byDate = new Map(cache.festivals.map((f) => [f.date, f]));
  for (const f of FESTIVALS) if (!byDate.has(f.date)) byDate.set(f.date, { date: f.date, title: f.name, big: true });
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
const festTitle = (f) => (lang === 'te' && f.titleTe ? f.titleTe : f.title);

// 📅 on each festival: add it to Google Calendar (all day) to plan around the rush
function festCalLink(f) {
  const href = festivalCalendarUrl(f, {
    title: `${festTitle(f)} — Tirumala`,
    details: tr(f.big ? 'fest_cal_heavy' : 'fest_cal_note')
  });
  if (!href) return null;
  const a = h('a', {
    className: 'fest-cal',
    href,
    target: '_blank',
    rel: 'noopener',
    title: tr('add_cal'),
    ariaLabel: tr('add_cal')
  });
  a.innerHTML = '<svg class="ico"><use href="#i-cal"/></svg>';
  return a;
}
function renderFestival() {
  const today = istDay();
  const soon = istDay(Date.now() + 14 * 86400000);
  const fests = allFestivals();

  // Banner: next big-rush day within 14 days
  const big = fests.find((f) => f.big && f.date >= today && f.date <= soon);
  $('fest-banner').hidden = !big;
  if (big) {
    const name = festTitle(big).length > 70 ? festTitle(big).slice(0, 68) + '…' : festTitle(big);
    $('fest-banner').textContent = tr('fest_banner', {
      name,
      date: prettyDay(big.date)
    });
  }

  // Info tab list: today + next 45 days
  const until = istDay(Date.now() + 45 * 86400000);
  const upcoming = fests.filter((f) => f.date >= today && f.date <= until);
  $('fests').replaceChildren(
    ...(upcoming.length
      ? upcoming.map((f) => {
          const d = new Date(f.date + 'T12:00:00+05:30');
          return h(
            'li',
            { className: f.big ? 'big' : '' },
            h(
              'div',
              { className: 'fd' },
              h('b', {
                textContent: d.toLocaleDateString('en-IN', {
                  day: 'numeric',
                  timeZone: 'Asia/Kolkata'
                })
              }),
              h('small', {
                textContent: d.toLocaleDateString(localeFor(lang), {
                  month: 'short',
                  timeZone: 'Asia/Kolkata'
                })
              })
            ),
            festCalLink(f),
            h(
              'div',
              {},
              h('div', { className: 'ft', textContent: festTitle(f) }),
              f.date === today &&
                h('span', {
                  className: 'tag today',
                  textContent: tr('fests_today')
                }),
              f.big &&
                h('span', {
                  className: 'tag heavy',
                  textContent: `🔥 ${tr('fests_heavy')}`,
                  style: f.date === today ? 'margin-left:6px' : ''
                })
            )
          );
        })
      : [h('li', {}, h('span', { className: 'empty', textContent: tr('fests_none') }))])
  );
}

async function refreshFestivals() {
  const res = await chrome.runtime.sendMessage({ type: 'refresh-festivals' });
  if (res?.ok) {
    cache.festivals = res.festivals ?? [];
    renderFestival();
    renderBestDays();
  }
}

/* ---------- Old-data warning ---------- */
function renderStale(b) {
  const postedDay = String(b.publishedAt).slice(0, 10); // TTD posts in IST
  const stale = postedDay !== istDay() && new Date().getHours() >= 10; // give TTD until 10 AM
  $('stale-banner').hidden = !stale;
  if (stale)
    $('stale-banner').textContent = tr('stale', {
      t: formatTime(lang, b.publishedAt)
    });
}

/* ---------- Free SSD tokens ---------- */
function renderSsd(ssd) {
  cache.ssd = ssd;
  $('ssd-card').hidden = !ssd || (ssd.slot == null && ssd.balance == null);
  if ($('ssd-card').hidden) return;
  $('ssd-slot').textContent = ssd.slot != null ? tr('ssd_slot', { n: ssd.slot }) : '';
  // When we last read tirumala.org — so the pilgrim can see how fresh the numbers are
  $('ssd-checked').textContent = ssd.checkedAt ? tr('ssd_checked', { t: formatTime(lang, ssd.checkedAt) }) : '';
  const left = $('ssd-left');
  if (ssd.balance == null) {
    left.hidden = true;
    return;
  }
  left.hidden = false;
  left.className = `ssd-left ${ssd.balance > 0 ? 'ok' : 'none'}`;
  left.textContent = ssd.balance > 0 ? tr('ssd_left', { n: ssd.balance.toLocaleString('en-IN') }) : tr('ssd_soldout');
}

async function refreshSsd() {
  const res = await chrome.runtime.sendMessage({ type: 'refresh-ssd' });
  if (res?.ok) renderSsd(res.ssd);
}

/* ---------- Share today's status on WhatsApp ---------- */
function updateShareLink(b) {
  const hours = b.darshanHours ? tr('hours', { h: hoursLabel(b.darshanHours) }) : '–';
  const comps = b.compartmentsFull
    ? tr('tip_full')
    : b.directLine
      ? tr('tip_direct')
      : b.compartments != null
        ? tr('tip_comps', { n: b.compartments })
        : '';
  // Full message (with the store link) for WhatsApp/email; plain text for apps that take the link separately
  cache.share = {
    text: SHARE_URL ? tr('share_text', { hours, comps, link: SHARE_URL }) : tr('share_text_nolink', { hours, comps }),
    plain: tr('share_text_nolink', { hours, comps }),
    url: SHARE_URL,
    subject: tr('share_title')
  };
}

/* ---------- Share sheet: WhatsApp, Telegram, X, Facebook, email, copy, or the system share menu ---------- */
let activeShare = null; // what the open share sheet is sharing (today's crowd, or a trip)
function openShare(sh = cache.share) {
  if (!sh) return;
  activeShare = sh;
  $('share-title').textContent = sh.subject || tr('share_title');
  $('share-preview').textContent = sh.text;
  $('share-targets').replaceChildren(
    ...shareTargets(sh).map((t) =>
      h(
        'a',
        { className: 'share-target', href: t.href, target: '_blank', rel: 'noopener' },
        h('span', { className: 'st-ico', innerHTML: SHARE_ICONS[t.key] }), // constant brand SVG
        h('span', { textContent: tr(`share_${t.key}`) })
      )
    )
  );
  $('share-copy').textContent = tr('share_copy');
  // The computer's own share menu, where Chrome offers one
  $('share-more').hidden = !navigator.canShare?.({ text: sh.text });
  openSheet('sheet-share');
}
$('share').addEventListener('click', () => openShare());
$('share-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(activeShare.text);
    $('share-copy').textContent = tr('share_copied');
  } catch {
    /* clipboard blocked: the preview text can still be selected */
  }
});
$('share-more').addEventListener('click', () =>
  navigator
    .share({ title: activeShare.subject, text: activeShare.plain, url: activeShare.url || undefined })
    .catch(() => {})
);

/* ---------- Key places: Google Maps searches by name ---------- */
function renderPlaces() {
  $('places').replaceChildren(
    ...PLACES.map((p) =>
      h(
        'a',
        { className: 'travel-link', href: mapsUrl(p.query), target: '_blank', rel: 'noopener' },
        h('span', { textContent: p.icon }),
        h('span', {}, h('b', { textContent: tr(p.key) }), h('small', { textContent: 'Google Maps' }))
      )
    )
  );
}

/* ---------- First-timer guide, nearby temples, SRIVANI (facts from tirumala.org only) ---------- */
const FT_STEPS = [
  ['ft_1', LINKS.sarva],
  ['ft_2', null],
  ['ft_3', LINKS.sed],
  ['ft_4', null],
  ['ft_5', LINKS.dress],
  ['ft_6', LINKS.dos]
];
/* ---------- Listen: SVBC live + devotional songs, played right here ---------- */
// The player is our small GitHub Pages page (YouTube won't play embeds on extension pages directly).
let playing = null; // src of what is playing
function playTrack(src) {
  const url = playerUrl(src);
  if (!url) return;
  playing = src;
  chrome.storage.local.set({ lastMusic: src }); // for "Continue" next time
  const frame = h('iframe', {
    src: url,
    title: 'SVBC',
    allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen'
  });
  frame.allowFullscreen = true;
  $('player-frame').replaceChildren(frame);
  $('player').hidden = false;
  $('player-yt').href = youtubeUrl(src);
  $('player-keep').hidden = !(isPopup && canPanel);
  renderListen();
}
function stopTrack() {
  setSleep(0);
  playing = null;
  $('player-frame').replaceChildren();
  $('player').hidden = true;
  renderListen();
}
// Sleep timer: tap to cycle Off → 15 → 30 → 60 min; the music stops by itself when it runs out
const SLEEP_STEPS = [0, 15, 30, 60];
let sleepAt = 0;
let sleepTick = null;
function setSleep(min) {
  clearInterval(sleepTick);
  sleepAt = min ? Date.now() + min * 60_000 : 0;
  if (min)
    sleepTick = setInterval(() => {
      if (Date.now() >= sleepAt) stopTrack();
      else renderSleep();
    }, 15_000);
  renderSleep();
}
function renderSleep() {
  const left = sleepAt ? Math.max(1, Math.ceil((sleepAt - Date.now()) / 60_000)) : 0;
  $('sleep-btn').textContent = left ? `⏱ ${tr('dd_m', { m: left })}` : `⏱ ${tr('listen_sleep_off')}`;
  $('sleep-btn').title = tr('listen_sleep');
  $('sleep-btn').classList.toggle('on', !!left);
}
$('sleep-btn').addEventListener('click', () => {
  const left = sleepAt ? Math.ceil((sleepAt - Date.now()) / 60_000) : 0;
  setSleep(SLEEP_STEPS.find((m) => m > left) ?? 0);
});
let lastMusic = null;
chrome.storage.local.get('lastMusic').then(({ lastMusic: src }) => {
  if (isValidSrc(src)) lastMusic = src;
  renderListen();
});
$('music-resume').addEventListener('click', () => lastMusic && playTrack(lastMusic));

function renderListen() {
  const last = !playing && lastMusic && findTrack(lastMusic);
  $('music-resume').hidden = !last;
  if (last) $('music-resume').textContent = `▶ ${tr('listen_continue', { t: tr(last.key) })}`;
  if (playing) lastMusic = playing;
  renderSleep();
  const t = playing && findTrack(playing);
  $('now-playing').textContent = t ? (t.channel ? tr('listen_live_ch', { ch: t.channel }) : tr(t.key)) : '';
  // Songs follow the chosen language (English → Telugu); say where they come from
  const music = musicFor(lang);
  const langName = (LANGS.find((l) => l.code === lang) ?? LANGS[1]).label;
  $('listen-src').textContent = tr(
    lang === 'en' ? 'listen_src_en' : music.limited ? 'listen_src_limited' : 'listen_src',
    {
      lang: lang === 'en' ? LANGS[1].label : langName,
      ch: music.name
    }
  );
  $('listen-more').href = channelUrl(music);
  $('listen-more').textContent = tr('listen_more', { ch: music.name });
  $('svbc-live').querySelector('b').textContent = tr('listen_live_ch', { ch: music.name });
  $('svbc-live').classList.toggle('on', playing === music.live);
  $('songs').replaceChildren(
    ...music.tracks.map((track) => {
      const on = track.src === playing;
      const b = h(
        'button',
        { type: 'button', className: 'song' + (on ? ' on' : '') },
        h('span', { className: 'song-ico', textContent: on ? '🔊' : '▶', ariaHidden: 'true' }),
        h('span', { className: 'song-name', textContent: tr(track.key) }),
        on && h('span', { className: 'song-app', textContent: tr('listen_playing') })
      );
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => (on ? stopTrack() : playTrack(track.src)));
      return h('li', {}, b);
    })
  );
}
$('svbc-live').addEventListener('click', () => {
  const live = musicFor(lang).live;
  return playing === live ? stopTrack() : playTrack(live);
});
$('player-stop').addEventListener('click', stopTrack);
// The popup closes (and the music stops) when you click away — the side panel keeps playing
$('keep-panel').addEventListener('click', () => {
  chrome.storage.local.set({ resumeMusic: playing }); // handed to Chrome before the popup closes
  if (panelWindowId != null) chrome.sidePanel.open({ windowId: panelWindowId }).catch(() => {});
});
if (!isPopup) {
  chrome.storage.local.get('resumeMusic').then(({ resumeMusic }) => {
    if (!resumeMusic) return;
    chrome.storage.local.set({ resumeMusic: null });
    document.querySelector('[data-tab=info]')?.click();
    playTrack(resumeMusic);
    $('listen').scrollIntoView({ block: 'start' });
  });
}

function renderGuides() {
  $('ft-steps').replaceChildren(
    ...FT_STEPS.map(([k, src]) =>
      h(
        'li',
        {},
        h('strong', { textContent: tr(`${k}_t`) }),
        h('p', { textContent: tr(k) }),
        src &&
          h('a', { className: 'mini-src', href: src, target: '_blank', rel: 'noopener', textContent: 'tirumala.org ↗' })
      )
    )
  );
  $('ft-src').href = LINKS.sarva;

  $('temples').replaceChildren(
    ...TEMPLES.map((t) => {
      const facts = [
        t.town ? tr('tmp_in_town') : t.km != null ? tr('tmp_km', { n: t.km }) : null,
        t.hours && tr('tmp_open', { t: t.hours }),
        t.note && tr(t.note)
      ].filter(Boolean);
      return h(
        'li',
        { className: t.ttd === false ? 'not-ttd' : '' },
        h('strong', { textContent: tr(t.key) }),
        h('span', { className: 'tmp-facts', textContent: facts.join(' · ') }),
        h(
          'span',
          { className: 'tmp-links' },
          h('a', { href: mapsUrl(t.query), target: '_blank', rel: 'noopener', textContent: `📍 ${tr('tmp_map')}` }),
          t.src && h('a', { href: t.src, target: '_blank', rel: 'noopener', textContent: `${tr('tmp_src')} ↗` })
        )
      );
    })
  );

  $('sv-donate').href = LINKS.srivaniDonate;
  $('sv-hundi').href = LINKS.hundi;
  $('sv-src').href = LINKS.srivani;
}

/* ---------- Add booking release to Google Calendar ---------- */
function calLink(u, at) {
  const z = (ts) =>
    new Date(ts)
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `🙏 ${u.title} — TTD booking opens`,
    dates: `${z(at - 10 * 60000)}/${z(at + 20 * 60000)}`,
    details: tr('cal_details', { url: u.link }),
    ctz: 'Asia/Kolkata'
  });
  const a = h('a', {
    className: 'cal-btn',
    href: `https://calendar.google.com/calendar/render?${params}`,
    target: '_blank',
    rel: 'noopener'
  });
  a.innerHTML = '<svg class="ico"><use href="#i-cal"/></svg>';
  a.append(` ${tr('add_cal')}`);
  return a;
}

/* ---------- "Rate us": after a week and 5 opens; "Maybe later" snoozes a month; asked at most twice ---------- */
async function maybeShowRate() {
  if (!STORE_URL) return;
  const st = await chrome.storage.local.get(['installedAt', 'opens', 'rate', 'rateDone']);
  const opens = (st.opens ?? 0) + 1;
  await chrome.storage.local.set({ opens });
  if (!shouldAskRate({ ...st, opens })) return;
  if (!$('whats-new').hidden || !$('welcome')?.hidden) return; // one card at a time
  $('rate-card').hidden = false;
  $('rate-go').href = reviewsUrl(STORE_URL);
  $('rate-go').addEventListener('click', () => {
    $('rate-card').hidden = true;
    chrome.storage.local.set({ rate: { ...(st.rate ?? {}), done: true } });
  });
  $('rate-later').addEventListener('click', () => {
    $('rate-card').hidden = true;
    chrome.storage.local.set({ rate: snoozeRate(st.rate) });
  });
}

/* ---------- What's new (after an update; a fresh install gets the welcome screen) ---------- */
async function maybeShowWhatsNew() {
  const current = chrome.runtime.getManifest().version;
  const { seenVersion } = await chrome.storage.local.get('seenVersion');
  const notes = notesSince(seenVersion, current);
  if (!notes.length) {
    if (seenVersion !== current) await chrome.storage.local.set({ seenVersion: current });
    return;
  }
  const show = () => {
    $('wn-title').textContent = tr('wn_title', { v: notes[0].version });
    $('wn-list').replaceChildren(...notes.flatMap((n) => n.keys).map((k) => h('li', { textContent: tr(k) })));
  };
  show();
  $('whats-new').hidden = false;
  whatsNewRender = show;
  $('wn-close').addEventListener('click', async () => {
    $('whats-new').hidden = true;
    whatsNewRender = null;
    await chrome.storage.local.set({ seenVersion: current });
  });
}
let whatsNewRender = null; // re-run on language change while the card is open

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg, ms = 1800) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.toggle('long', msg.length > 40);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), ms);
}

/* ---------- Crowd ---------- */
const VERDICT_ICON = { good: '#i-check', error: '#i-alert', '': '#i-bell' };
function setVerdict(kind, text) {
  $('verdict').className = `verdict ${kind}`.trim();
  $('verdict-ico').setAttribute('href', VERDICT_ICON[kind]);
  $('verdict-text').textContent = text;
}

function renderTrend(b, history) {
  const prev = history?.[1];
  const el = $('trend');
  if (!prev || b.compartments == null || prev.compartments == null || b.compartmentsFull || prev.compartmentsFull) {
    el.hidden = true;
    return;
  }
  const diff = b.compartments - prev.compartments;
  el.hidden = false;
  el.className = `trend ${diff < 0 ? 'down' : diff > 0 ? 'up' : 'same'}`;
  el.textContent =
    diff < 0 ? tr('trend_less', { n: -diff }) : diff > 0 ? tr('trend_more', { n: diff }) : tr('trend_same');
}

function renderWeek(history) {
  const days = (history ?? [])
    .filter((d) => d.darshanHours)
    .slice(0, 7)
    .reverse(); // oldest → newest
  $('week-wrap').hidden = days.length < 3;
  if (days.length < 3) return;

  const maxH = Math.max(...days.map((d) => d.darshanHours.max), 8);
  const dayName = (d) =>
    new Date(d.publishedAt.slice(0, 10) + 'T12:00:00+05:30').toLocaleDateString(localeFor(lang), {
      weekday: 'short',
      timeZone: 'Asia/Kolkata'
    });

  const dateLabel = (d) =>
    new Date(d.publishedAt.slice(0, 10) + 'T12:00:00+05:30').toLocaleDateString(localeFor(lang), {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      timeZone: 'Asia/Kolkata'
    });
  const compsText = (d) =>
    d.compartmentsFull
      ? tr('tip_full')
      : d.directLine
        ? tr('tip_direct')
        : d.compartments != null
          ? tr('tip_comps', { n: d.compartments })
          : '';

  const cols = days.map((d, i) => {
    const bar = h('div', { className: `bar ${rushLevel(d) ?? ''}` });
    bar.style.transitionDelay = `${i * 70}ms, 0s, 0s`; // staggered grow, instant hover
    const tip = h(
      'div',
      { className: 'tip' },
      h('strong', { textContent: dateLabel(d) }),
      h('br'),
      `${tr('hours', { h: hoursLabel(d.darshanHours) })}${compsText(d) ? ' · ' + compsText(d) : ''}`
    );
    const col = h(
      'div',
      { className: 'col' + (i === days.length - 1 ? ' today' : '') },
      tip,
      h('span', {
        className: 'val',
        textContent: `${hoursLabel(d.darshanHours)}h`
      }),
      bar,
      h('span', { className: 'day', textContent: dayName(d) })
    );
    requestAnimationFrame(() =>
      requestAnimationFrame(() => (bar.style.height = `${Math.max(6, (d.darshanHours.max / maxH) * 64)}px`))
    );
    return col;
  });
  $('week').replaceChildren(...cols);

  const quiet = days.reduce((a, d) => (d.darshanHours.max < a.darshanHours.max ? d : a));
  $('week-quiet').textContent =
    `🌿 ${tr('week_quiet', { day: `${dayName(quiet)} (${hoursLabel(quiet.darshanHours)}h)` })}`;
}

/* ---------- Last 30 days: calendar heatmap ---------- */
function renderMonth(history) {
  const { cells, filled } = heatmapCells(history, istDay());
  $('month-wrap').hidden = filled < HEATMAP_MIN;
  if (filled < HEATMAP_MIN) return;
  const loc = localeFor(lang);
  const fmt = (ymd, opts) =>
    new Date(`${ymd}T12:00:00+05:30`).toLocaleDateString(loc, { timeZone: 'Asia/Kolkata', ...opts });
  const heads = cells
    .slice(0, 7)
    .map((c) => h('span', { className: 'mh', textContent: fmt(c.date, { weekday: 'narrow' }) }));
  const detail = (c) => {
    const date = fmt(c.date, { weekday: 'short', day: 'numeric', month: 'short' });
    if (!c.entry) return `${date} · ${tr('month_nodata')}`;
    const hrs = c.entry.darshanHours ? tr('hours', { h: hoursLabel(c.entry.darshanHours) }) : tr('tip_full');
    return `${date} · ${hrs} · ${tr(`level_${c.level ?? 'unknown'}`)}`;
  };
  const show = (c, btn) => {
    $('month')
      .querySelectorAll('.mc.sel')
      .forEach((el) => el.classList.remove('sel'));
    btn.classList.add('sel');
    $('month-detail').textContent = detail(c);
  };
  let todayBtn = null;
  const boxes = cells.map((c, i) => {
    if (!c.inRange) return h('span', { className: 'mc pad', ariaHidden: 'true' });
    const btn = h('button', {
      type: 'button',
      className: `mc ${c.level ?? 'none'}${c.today ? ' today' : ''}`,
      title: detail(c),
      ariaLabel: detail(c),
      textContent: String(Number(c.date.slice(8)))
    });
    btn.style.animationDelay = `${Math.min(i, 40) * 12}ms`;
    btn.addEventListener('click', () => show(c, btn));
    btn.addEventListener('mouseenter', () => show(c, btn));
    if (c.today) todayBtn = btn;
    return btn;
  });
  $('month').replaceChildren(...heads, ...boxes);
  $('month-legend').replaceChildren(
    ...['light', 'moderate', 'heavy', 'very-heavy'].map((l) =>
      h('span', { className: 'ml' }, h('i', { className: `mc-dot ${l}` }), tr(`level_${l}`))
    )
  );
  const last = [...cells].reverse().find((c) => c.entry);
  const pick = todayBtn && cells.at(-1).entry ? [cells.at(-1), todayBtn] : null;
  if (pick) show(...pick);
  else $('month-detail').textContent = last ? detail(last) : '';
}

async function renderCrowd(b, history = cache.history, { quiet = false } = {}) {
  if (!b) return;
  cache.bulletin = b;
  cache.history = history ?? [];
  document.body.classList.remove('loading'); // (#6) stop shimmer

  const s = await getSettings();
  const level = rushLevel(b);

  $('rush').dataset.level = level ?? ''; // needle sweeps via CSS transition (#7)
  $('rush-pill').textContent = tr(`level_${level ?? 'unknown'}`);
  $('hours').textContent = b.darshanHours ? tr('hours', { h: hoursLabel(b.darshanHours) }) : '–';

  if (b.compartmentsFull) {
    $('comps').textContent = tr('all_full');
    $('comps-label').textContent = '';
  } else if (b.directLine) {
    $('comps').textContent = '0';
    $('comps-label').textContent = tr('direct_line');
  } else {
    countUp($('comps'), b.compartments);
    $('comps-label').textContent = tr('compartments_waiting');
  }

  countUp($('pilgrims'), b.pilgrims, compact);
  countUp($('tonsures'), b.tonsures, compact);
  countUp($('laddu'), b.ladduLakh != null ? Math.round(b.ladduLakh * 100000) : null, compact);
  countUp($('hundi'), b.hundiCrore, (v) => `₹${v.toFixed(2)} Cr`);

  // TTD posts the bulletin once a day (morning), so say so — otherwise it looks like the data is stuck
  // Two neat lines on purpose: "DAILY BULLETIN" over the time, so it never wraps mid-phrase
  $('updated').replaceChildren(
    h('small', { className: 'upd-label', textContent: tr('bulletin_label') }),
    h('span', { className: 'upd-time', textContent: formatTime(lang, b.publishedAt) })
  );
  const postedToday =
    new Date(b.publishedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) ===
    new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
  $('updated').title = tr(postedToday ? 'bulletin_next' : 'bulletin_wait');
  $('source').href = b.link;

  renderTrend(b, cache.history);
  renderWeek(cache.history);
  renderMonth(cache.history);
  renderBestDays();
  renderStale(b);
  updateShareLink(b);

  const reasons = evaluateCrowd(b, s);
  setVerdict(
    reasons.length ? 'good' : '',
    reasons.length
      ? tr('verdict_good', {
          reasons: reasons.map((r) => reasonText(lang, r)).join(' · ')
        })
      : tr('verdict_watch', {
          n: s.maxCompartments,
          a: s.minHours,
          b: s.maxHours
        })
  );
  if (reasons.length && !quiet) petalShower();
}

async function refreshCrowd(force = false) {
  const res = await chrome.runtime.sendMessage({
    type: 'refresh-crowd',
    force
  });
  if (res?.ok && res.bulletin) {
    cache.checkedAt = Date.now();
    renderOffline(false);
    return renderCrowd(res.bulletin, res.history);
  }
  document.body.classList.remove('loading');
  // No signal on the ghat road: keep showing what we saved instead of an error
  if (cache.bulletin) renderOffline(true);
  else setVerdict('error', tr(navigator.onLine ? 'verdict_error' : 'offline_nodata'));
}

/* ---------- Offline: say how old the saved data is ---------- */
let lastFetchFailed = false;
function renderOffline(failed = lastFetchFailed) {
  lastFetchFailed = failed;
  const el = $('offline-banner');
  const at = cache.checkedAt ?? cache.bulletin?.publishedAt;
  const when = at ? formatTime(lang, at) : '';
  if (!navigator.onLine) {
    el.hidden = false;
    el.textContent = at ? tr('offline_banner', { t: when }) : tr('offline_nodata');
  } else if (failed && at) {
    el.hidden = false;
    el.textContent = tr('offline_failed', { t: when });
  } else el.hidden = true;
}
addEventListener('offline', () => renderOffline());
addEventListener('online', () => refreshAll());

/* ---------- Updates ---------- */
let nextAt = null;
let nextLink = null;
const OPEN_GRACE = 30 * 60_000; // keep the "booking is open" button for 30 min after release
const OPEN_SOON = 10 * 60_000; // show the shortcut in the last 10 minutes

function splitDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60
  };
}
function relative(ms) {
  const { d, h: hr, m } = splitDuration(ms);
  if (d) return tr('rel_days', { d, h: hr });
  if (hr) return tr('rel_hours', { h: hr, m });
  return tr('rel_min', { m });
}

// (#9) In the final hour the card pulses and shows minutes + seconds
function tickCountdown() {
  if (!nextAt) return;
  const left = nextAt - Date.now();
  // A shortcut only — the pilgrim taps it; we never click anything on TTD's site
  const btn = $('next-open');
  btn.hidden = left > OPEN_SOON;
  btn.classList.toggle('live', left <= 0);
  btn.textContent = tr(left <= 0 ? 'open_ttd_now' : 'open_ttd_soon');
  if (left < -OPEN_GRACE) {
    nextAt = null;
    renderUpdates(cache.updates); // move on to the next release
    return;
  }
  // The moment booking opens: a shower of petals (once per release, if the popup is open around then)
  if (left <= 0 && left > -60_000 && !celebrated.has(nextAt)) {
    celebrated.add(nextAt);
    petalsShown = false;
    petalShower();
  }
  const { d, h: hr, m, s } = splitDuration(left);
  const urgent = left > 0 && left < 3_600_000;
  // In the final hour, a digit that changes flips in (like a departure board)
  const cell = (v, l) => {
    const text = String(v).padStart(2, '0');
    const changed = urgent && lastDigits[l] !== undefined && lastDigits[l] !== text;
    lastDigits[l] = text;
    return h(
      'div',
      {},
      h('b', { textContent: text, className: changed ? 'flip' : '' }),
      h('small', { textContent: tr(l) })
    );
  };
  $('next-release').classList.toggle('urgent', urgent);
  $('next-countdown').replaceChildren(
    ...(urgent ? [cell(m, 'mins'), cell(s, 'secs')] : [cell(d, 'days'), cell(hr, 'hrs'), cell(m, 'mins')])
  );
}
const celebrated = new Set(); // releases we already showered petals for
const lastDigits = {}; // previous countdown digits, to flip only the ones that change

const svc = (u) => u.service ?? serviceOf(u.title, u.text);
const watched = (u) => cache.watchWords.length > 0 && matchesWatch(u, cache.watchWords);
const svcChip = (u) =>
  h('span', { className: 'svc-chip', textContent: `${watched(u) ? '⭐ ' : ''}${tr(`svc_${svc(u)}`)}` });

function linkFor(u) {
  const a = h('a', {
    className: 'ttd-link',
    href: u.link,
    textContent: u.title
  });
  a.dataset.url = u.link;
  return a;
}

function renderUpdates(updates = []) {
  cache.updates = updates;
  const now = Date.now();
  const items = [];
  for (const u of updates) {
    if (u.soldOut) continue;
    const next = u.events.find((e) => e.kind === 'opens' && e.at > now);
    const closes = u.events.find((e) => e.kind === 'closes');
    if (next) items.push({ u, at: next.at, open: false });
    else if (closes && closes.at > now) items.push({ u, at: closes.at, open: true });
  }
  items.sort((a, b) => Number(b.open) - Number(a.open) || a.at - b.at);

  // Next release — or one that opened in the last 30 min, so the "go now" button stays up
  const soonest = updates
    .filter((u) => !u.soldOut)
    .flatMap((u) => u.events.filter((e) => e.kind === 'opens' && e.at > now - OPEN_GRACE).map((e) => ({ u, at: e.at })))
    .sort((a, b) => a.at - b.at)[0];
  $('next-release').hidden = !soonest;
  nextAt = soonest?.at ?? null;
  nextLink = soonest?.u.link ?? null;
  if (soonest) {
    $('next-title').textContent = soonest.u.title;
    $('next-title').href = soonest.u.link;
    $('next-title').dataset.url = soonest.u.link;
    $('next-when').textContent = tr('opens', {
      t: formatTime(lang, soonest.at)
    });
    $('next-when').nextElementSibling?.classList.contains('cal-btn') && $('next-when').nextElementSibling.remove();
    $('next-when').after(calLink(soonest.u, soonest.at));
    tickCountdown();
  }

  $('upcoming-count').hidden = !items.length;
  $('upcoming-count').textContent = items.length;

  $('upcoming').replaceChildren(
    ...(items.length
      ? items.map(({ u, at, open }) =>
          h(
            'li',
            { className: `${open ? 'is-open' : ''} ${watched(u) ? 'watched' : ''}`.trim() },
            linkFor(u),
            svcChip(u),
            h(
              'div',
              { className: 'when' },
              h('span', {
                className: 'muted',
                textContent: tr(open ? 'closes' : 'opens', {
                  t: formatTime(lang, at)
                })
              }),
              h('span', {
                className: `tag ${open ? 'open' : 'soon'}`,
                textContent: open ? tr('open_now') : relative(at - now)
              })
            ),
            !open && calLink(u, at)
          )
        )
      : [h('li', { className: 'empty', textContent: tr('no_releases') })])
  );

  $('all-count').textContent = `(${updates.length})`;
  $('all-updates').replaceChildren(
    ...updates.map((u) =>
      h(
        'li',
        { className: watched(u) ? 'watched' : '' },
        linkFor(u),
        u.soldOut &&
          h('span', {
            className: 'tag done',
            textContent: tr('completed'),
            style: 'margin-left:6px'
          }),
        svcChip(u),
        h('p', {
          textContent: u.text.length > 150 ? u.text.slice(0, 150) + '…' : u.text
        })
      )
    )
  );
}

async function refreshUpdates() {
  const res = await chrome.runtime.sendMessage({ type: 'refresh-updates' });
  if (res?.ok) renderUpdates(res.updates);
}

/* ---------- Settings ---------- */
function applyBigText(on) {
  document.body.classList.toggle('big', !!on);
} // (#4)

/* Theme: auto (follow system) | light | dark */
function applyTheme(theme = 'auto') {
  document.documentElement.dataset.theme = theme;
  document.querySelectorAll('#theme-ctl button').forEach((b) => {
    const on = b.dataset.theme === theme;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
  });
}

// Which services give alerts — saved straight away (the background reschedules reminders)
function renderServiceChoices(muted = []) {
  const off = new Set(muted);
  $('svc-list').replaceChildren(
    ...SERVICES.map((key, i) => {
      const box = h('input', { type: 'checkbox', checked: !off.has(key) });
      box.dataset.svc = key;
      box.addEventListener('change', async () => {
        const muteServices = [...$('svc-list').querySelectorAll('input')]
          .filter((i) => !i.checked)
          .map((i) => i.dataset.svc);
        await saveSettings({ muteServices });
      });
      const label = h('label', {}, box, h('span', { textContent: tr(`svc_${key}`) }));
      label.style.setProperty('--i', i); // staggered entrance
      return label;
    })
  );
}

/* Inline errors under the number boxes (the two hours boxes share one line) */
const errLineOf = (name) => (name === 'minHours' || name === 'maxHours' ? 'err-hours' : `err-${name}`);

function checkNumbers(f) {
  const raw = Object.fromEntries(Object.keys(NUMBER_LIMITS).map((k) => [k, f.elements[k].value]));
  const { values, errors } = validateNumbers(raw);
  const lines = new Map(); // error line id → first message for it
  for (const name of Object.keys(NUMBER_LIMITS)) {
    const err = errors[name];
    f.elements[name].setAttribute('aria-invalid', String(!!err));
    if (err && !lines.has(errLineOf(name))) lines.set(errLineOf(name), tr(err.key, err.vars));
  }
  for (const id of new Set(Object.keys(NUMBER_LIMITS).map(errLineOf))) {
    $(id).textContent = lines.get(id) ?? '';
    $(id).hidden = !lines.has(id);
  }
  return { values, errors };
}

function renderWatchState(words = cache.watchWords) {
  $('watch-state').textContent = words.length ? tr('watch_on', { w: words.join(', ') }) : tr('watch_all');
  replay($('watch-state'));
}

function setupWatch(words) {
  const input = $('watch-words');
  input.placeholder = tr('watch_placeholder');
  input.value = words.join(', ');
  renderWatchState(words);
  const save = async () => {
    const parsed = parseWatchWords(input.value);
    input.value = parsed.join(', ');
    cache.watchWords = parsed;
    await saveSettings({ watchWords: parsed });
    renderWatchState(parsed);
    renderUpdates(cache.updates);
  };
  input.addEventListener('change', save);
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); // don't submit the whole settings form
    save();
  });
}

function loadForm(s) {
  renderServiceChoices(s.muteServices);
  setupWatch(s.watchWords);
  const f = $('settings');
  for (const [k, v] of Object.entries(s)) {
    const input = f.elements[k];
    if (!input || k === 'lang') continue;
    if (input.type === 'checkbox') input.checked = v;
    else input.value = v;
  }
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    f.dataset.checked = '1'; // from now on, errors update live while typing
    const { values, errors } = checkNumbers(f);
    const bad = Object.keys(NUMBER_LIMITS).find((k) => errors[k]);
    if (bad) {
      Object.keys(errors).forEach((k) => replay(f.elements[k])); // nudge every wrong box again
      f.elements[bad].focus();
      return;
    }
    // "Open as" takes effect on Save. The side panel must be opened before any await (Chrome only
    // allows it inside the click); the popup closes once the save is done. Switching to popup from the
    // side panel closes the panel via the storage listener once the save lands.
    const openIn = openChoice;
    const saved = saveNow({
      openIn,
      dailySummary: f.elements.dailySummary.checked,
      weeklySummary: f.elements.weeklySummary.checked,
      ssdAlerts: f.elements.ssdAlerts.checked,
      crowdAlerts: f.elements.crowdAlerts.checked,
      updateAlerts: f.elements.updateAlerts.checked,
      releaseReminders: f.elements.releaseReminders.checked,
      bigText: f.elements.bigText.checked,
      ...values
    });
    if (openIn !== savedOpenIn && openIn === 'panel' && isPopup) {
      chrome.storage.local.set({ switchedTo: 'panel' });
      openPanelNow(saved);
    }
    await saved;
    savedOpenIn = openIn;
    $('saved').textContent = tr('saved');
    setTimeout(() => ($('saved').textContent = ''), 1600);
    renderCrowd(cache.bulletin, cache.history, { quiet: true });
  });
  // After a failed save, re-check as the pilgrim types so the message goes away once it's fixed
  for (const k of Object.keys(NUMBER_LIMITS))
    f.elements[k].addEventListener('input', () => {
      if (f.dataset.checked) checkNumbers(f);
    });
  // Large text applies instantly
  $('bigText').addEventListener('change', async (e) => {
    applyBigText(e.target.checked);
    await saveSettings({ bigText: e.target.checked });
  });
  document.querySelectorAll('#theme-ctl button').forEach((b) =>
    b.addEventListener('click', async () => {
      applyTheme(b.dataset.theme);
      await saveSettings({ theme: b.dataset.theme });
    })
  );
  $('lang').addEventListener('change', (e) => setLang(e.target.value));
  $('lang-quick').addEventListener('change', (e) => setLang(e.target.value));
}

/* ---------- First-run welcome (#5) ---------- */
function showWelcome() {
  $('welcome').hidden = false;
  $('welcome-start').addEventListener('click', async () => {
    const dailySummary = $('w-daily').checked;
    const crowdAlerts = $('w-crowd').checked;
    const openIn = openChoice;
    const saved = saveNow({ onboarded: true, dailySummary, crowdAlerts, lang, openIn });
    if (openIn === 'panel') openPanelNow(saved); // before any await, while it still counts as the click
    await saved;
    $('settings').elements.dailySummary.checked = dailySummary;
    $('settings').elements.crowdAlerts.checked = crowdAlerts;
    $('welcome').hidden = true;
  });
}

/* ---------- Contact & Support sheets ---------- */
function openSheet(id) {
  $(id).hidden = false;
}
function closeSheets() {
  document.querySelectorAll('.sheet').forEach((el) => (el.hidden = true));
}

function setupContactSupport() {
  $('dev-link').href = 'https://github.com/srinath-yadav';
  $('linkedin-link').href = LINKEDIN;
  $('contact-email').href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('TTD Sahayak — feedback')}`;
  $('contact-email-addr').textContent = CONTACT_EMAIL;
  $('contact-github').href = `${GITHUB_REPO}/issues/new`;

  $('upi-id').textContent = UPI_ID;
  const qr = $('upi-qr');
  qr.addEventListener('error', () => {
    qr.hidden = true;
    $('qr-missing').hidden = false;
  });
  qr.src = UPI_QR_IMAGE;

  $('copy-upi').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
    } catch {
      /* clipboard blocked: text is still selectable */
    }
    $('copy-upi').textContent = tr('copied');
    setTimeout(() => ($('copy-upi').textContent = tr('copy')), 1500);
  });

  $('open-contact').addEventListener('click', async () => {
    // Pre-fill a problem report with diagnostics only (version, language, which TTD sources worked)
    const { health, fillHealth } = await chrome.storage.local.get(['health', 'fillHealth']);
    const r = buildReport({
      version: chrome.runtime.getManifest().version,
      lang,
      health,
      fillHealth,
      browser: navigator.userAgent
    });
    $('contact-rate').href = reviewsUrl(STORE_URL);
    $('contact-rate').onclick = () =>
      chrome.storage.local.get('rate').then(({ rate }) => chrome.storage.local.set({ rate: { ...rate, done: true } }));
    $('contact-report').href =
      `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(r.subject)}&body=${encodeURIComponent(r.body)}`;
    openSheet('sheet-contact');
  });
  $('open-support').addEventListener('click', () => openSheet('sheet-support'));
  document.querySelectorAll('.sheet').forEach((sheet) =>
    sheet.addEventListener('click', (e) => {
      if (e.target === sheet || e.target.closest('[data-close]')) closeSheets();
    })
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheets();
  });
}

/* ---------- Start ---------- */
async function refreshAll() {
  if (!navigator.onLine) {
    renderOffline(); // nothing to fetch — saved data stays on screen
    return;
  }
  $('refresh').classList.add('spin');
  await Promise.allSettled([refreshCrowd(false), refreshUpdates(), refreshSsd(), refreshFestivals()]);
  $('refresh').classList.remove('spin');
}

$('open-pilgrims').addEventListener('click', () => chrome.runtime.openOptionsPage());

/* ---------- Header button: switch between popup and side panel ---------- */
// In the popup it moves to the side panel; in the side panel it goes back to the popup.
// Either way the choice is remembered, so the toolbar icon opens the same view next time.
let panelWindowId = null;
const viewBtn = $('open-panel');
if (isPopup && chrome.sidePanel?.open) {
  // Look the window up now: Chrome only opens a side panel straight from a click, with no awaits before it
  chrome.windows.getCurrent().then((w) => {
    panelWindowId = w.id;
    viewBtn.hidden = false;
  });
  viewBtn.addEventListener('click', () => {
    chrome.storage.local.set({ switchedTo: 'panel' }); // the panel shows a one-time "how to go back" tip
    openPanelNow(saveNow({ openIn: 'panel' })); // write first: Chrome closes the popup as the panel opens
  });
} else if (!isPopup && chrome.sidePanel?.open) {
  viewBtn.hidden = false;
  viewBtn.querySelector('use').setAttribute('href', '#i-popup');
  viewBtn.addEventListener('click', async () => {
    // The background saves, lets this panel close, then opens the popup (see switchToPopup)
    const w = await chrome.windows.getCurrent().catch(() => null);
    chrome.runtime.sendMessage({ type: 'switch-to-popup', windowId: w?.id });
  });
}
/* Open as popup or side panel — asked on the welcome screen, changeable in Settings */
const canPanel = !!chrome.sidePanel?.open;
let openChoice = 'popup';
let savedOpenIn = 'popup'; // what is stored; openChoice is what is marked on screen
let liveSettings = null; // latest stored settings, kept fresh by the storage listener below
// Save without reading first (see saveSettingsFrom) — safe even if the popup is closed right after
function saveNow(partial) {
  if (!liveSettings) return saveSettings(partial);
  liveSettings = { ...liveSettings, ...partial };
  return saveSettingsFrom(liveSettings, partial);
}
function markOpenChoice(mode) {
  openChoice = mode;
  document.querySelectorAll('[data-open]').forEach((b) => {
    b.classList.toggle('on', b.dataset.open === mode);
    b.setAttribute('aria-checked', String(b.dataset.open === mode));
  });
}
// Switching to the side panel from the popup opens it right away (must happen inside the click,
// before any await). Callers hand the settings write to Chrome first (saveNow), because Chrome may
// close the popup the moment the panel opens.
function openPanelNow(saved = Promise.resolve()) {
  if (!isPopup || !canPanel || panelWindowId == null) return;
  chrome.sidePanel
    .open({ windowId: panelWindowId })
    .then(() => saved)
    .then(() => window.close())
    .catch((e) => console.warn('[TTD Sahayak] side panel', e));
}
// Keep every open view in step with the stored "Open as" choice. The side panel opened from the
// popup's Save can load before that save lands, so it would otherwise show (and re-save) the old value.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.settings?.newValue) liveSettings = changes.settings.newValue;
  if (!isPopup && switchedToPopup(changes, area)) return window.close(); // switched to popup → panel closes
  const openIn = area === 'sync' && changes.settings?.newValue?.openIn;
  if (openIn && openIn !== savedOpenIn) {
    savedOpenIn = openIn;
    markOpenChoice(openIn);
  }
});
function setupOpenChoice(current) {
  savedOpenIn = current;
  document.querySelectorAll('.open-row').forEach((el) => (el.hidden = !canPanel));
  markOpenChoice(current);
  document.querySelectorAll('#open-ctl [data-open]').forEach(
    (b) => b.addEventListener('click', () => markOpenChoice(b.dataset.open)) // applied only when Save is pressed
  );
  document
    .querySelectorAll('#w-open [data-open]')
    .forEach((b) => b.addEventListener('click', () => markOpenChoice(b.dataset.open)));
}

/* ---------- Keyboard shortcut (manifest command: opens TTD Sahayak from any page) ---------- */
async function renderShortcut() {
  const cmd = (await chrome.commands?.getAll?.())?.find((c) => c.name === '_execute_action');
  if (!cmd) return;
  $('shortcut-row').hidden = false;
  $('shortcut-btn').textContent = cmd.shortcut || tr('shortcut_set');
  $('shortcut-btn').title = tr('shortcut_change');
}
$('shortcut-btn').addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));

function labelPanelButton() {
  const label = tr(isPopup ? 'open_panel' : 'open_popup_now');
  $('open-panel').title = label;
  $('open-panel').setAttribute('aria-label', label);
}
$('helper-btn').addEventListener('click', () => chrome.runtime.openOptionsPage());

/* ---------- Weather at Tirumala ---------- */
/* ---------- What to pack (from today's weather) ---------- */
// The same checklist (and the same ticks) on the Info tab and on the darshan-day card
async function packItems(w) {
  const { packed = {} } = await chrome.storage.local.get('packed');
  return packingList(w).map((it) => {
    const box = h('input', { type: 'checkbox', checked: !!packed[it.key] });
    box.addEventListener('change', async () => {
      const { packed: now = {} } = await chrome.storage.local.get('packed');
      await chrome.storage.local.set({ packed: { ...now, [it.key]: box.checked } });
    });
    const text = h('span', { className: it.why ? 'wx' : '', textContent: tr(it.key, { lo: w?.min, hi: w?.max }) });
    return h('li', {}, h('label', {}, box, text));
  });
}
async function renderPacking(w = cache.weather) {
  $('pack-sub').hidden = !w;
  $('pack').replaceChildren(...(await packItems(w)));
  if (!$('day-card').hidden) $('day-check').replaceChildren(...(await packItems(w)));
}
$('pack-reset').addEventListener('click', async () => {
  await chrome.storage.local.set({ packed: {} });
  renderPacking();
});

async function renderWeather() {
  const w = await getWeather();
  cache.weather = w;
  renderPacking(w);
  const card = $('weather-card');
  if (!w) {
    card.hidden = true;
    return;
  }
  card.hidden = false;
  const info = weatherInfo(w.code);
  $('wx-icon').textContent = info.icon;
  $('wx-temp').textContent = `${w.temp}°C`;
  $('wx-cond').textContent = tr(info.key);
  $('wx-range').textContent = tr('wx_range', { hi: w.max, lo: w.min });
  // Only nudge about warm clothes when the low is genuinely cold (hill mornings)
  $('wx-note').textContent = w.min < COLD_BELOW ? tr('wx_cold') : '';
}

/* ---------- Next darshan ticket ---------- */
/* ---------- Darshan-day mode: on the ticket's day, a day plan leads the Crowd tab ---------- */
let dayTimer = null;
async function renderDayPlan() {
  const { tickets = [] } = await chrome.storage.local.get('tickets');
  const day = darshanDay(tickets);
  const card = $('day-card');
  const wasHidden = card.hidden;
  card.hidden = !day;
  card.dataset.phase = day?.phase ?? '';
  clearInterval(dayTimer);
  if (!day) return false;
  const { ticket: t, phase, msLeft } = day;
  tripTicket = t;
  $('day-share').hidden = phase === 'after';
  $('day-qr').hidden = !t.qr || phase === 'after';
  const time = new Date(t.at).toLocaleTimeString(localeFor(lang), {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata'
  });
  $('day-service').textContent = t.service || t.no;
  if (phase === 'before') {
    const { h: hh, m } = countdownParts(msLeft);
    $('day-count').textContent = hh ? tr('dd_hm', { h: hh, m }) : tr('dd_m', { m: Math.max(1, m) });
    $('day-count-label').textContent = tr('dd_to_report');
  } else {
    $('day-count').textContent = tr(phase === 'now' ? 'dd_time' : 'dd_after_title');
    $('day-count-label').textContent = phase === 'now' ? '' : tr('dd_after');
  }
  $('day-where').textContent = [
    time,
    t.place && tr('tk_report_at', { p: t.place }),
    t.pilgrims && tr('dd_people', { n: t.pilgrims })
  ]
    .filter(Boolean)
    .join(' · ');
  $('day-map').hidden = !t.place;
  if (t.place) $('day-map').href = mapsUrl(`${t.place}, Tirumala`);
  $('day-ticket').textContent = tr(phase === 'after' ? 'dd_visit' : 'dd_ticket');
  if (wasHidden) {
    $('day-check').replaceChildren(...(await packItems(cache.weather)));
    $('day-check-box').open = phase === 'before';
  }
  dayTimer = setInterval(renderDayPlan, 30_000);
  return true;
}
$('day-ticket').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'open-tickets' }));

// Share trip: the plan for a ticket, for family (no ticket number or names)
let tripTicket = null;
function shareTrip() {
  const m = tripTicket && tripMessage(tripTicket, { tr, locale: localeFor(lang), link: SHARE_URL });
  if (m) openShare(m);
}
$('day-share').addEventListener('click', shareTrip);

// The ticket's QR photo, full screen on white (scanners need contrast), for the gate
$('day-qr').addEventListener('click', () => {
  const t = tripTicket;
  if (!t?.qr) return;
  const o = h(
    'div',
    { className: 'qr-overlay', role: 'dialog' },
    h(
      'div',
      { className: 'qr-card' },
      h('strong', { textContent: t.service || t.no }),
      h('small', { textContent: tr('tk_qr_tip') }),
      h('img', { src: t.qr, alt: tr('dd_qr'), className: 'qr-img' }),
      h('button', { type: 'button', className: 'primary', textContent: tr('tk_qr_done') })
    )
  );
  const close = () => o.remove();
  o.addEventListener('click', (e) => (e.target === o || e.target.tagName === 'BUTTON') && close());
  document.body.append(o);
});
$('tk-share').addEventListener('click', shareTrip);

async function renderTicket() {
  if (await renderDayPlan()) {
    $('ticket-card').hidden = true; // the day plan already shows today's ticket
    $('tk-share').hidden = true;
    return;
  }
  const { tickets = [] } = await chrome.storage.local.get('tickets');
  const now = Date.now();
  const next = tickets.filter((t) => t.at > now - 6 * 3600_000).sort((a, b) => a.at - b.at)[0];
  $('ticket-card').hidden = !next;
  $('tk-share').hidden = !next;
  $('tk-share').title = tr('trip_share');
  $('tk-share').setAttribute('aria-label', tr('trip_share'));
  if (!next) return;
  tripTicket = next;
  const d = new Date(next.at);
  const opt = (o) => d.toLocaleString('en-IN', { ...o, timeZone: 'Asia/Kolkata' });
  $('tk-day').textContent = opt({ day: 'numeric' });
  $('tk-mon').textContent = opt({ month: 'short' });
  $('tk-title').textContent = next.service || next.no;
  $('tk-sub').textContent = [
    opt({ hour: 'numeric', minute: '2-digit' }),
    next.place && tr('tk_report_at', { p: next.place })
  ]
    .filter(Boolean)
    .join(' · ');
  const days = Math.round((new Date(next.at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
  $('tk-when').textContent =
    days <= 0 ? tr('tk_today') : days === 1 ? tr('tk_tomorrow') : tr('tk_in_days', { n: days });
}
$('ticket-card').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'open-tickets' }));

/* ---------- Quick copy: tap a saved detail to copy it, then paste into TTD's app or website ---------- */
// Clipboard API first; the old execCommand way for in-app browsers (WhatsApp, Instagram…) that block it
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = h('textarea', { value: text, readOnly: true });
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}
let qcWho = null;
let qcOpened = false;
async function renderQuickCopy() {
  const { booking } = await chrome.storage.local.get('booking');
  const pilgrims = booking?.pilgrims ?? [];
  const contact = booking?.contact ?? {};
  const people = [
    ...(hasContact(contact) ? [{ id: 'contact', label: tr('qc_general') }] : []),
    ...pilgrims.map((p, i) => ({ id: p.id, label: `${i + 1} · ${p.name}` })) // numbered like TTD's Pilgrim 1, 2…
  ];
  if (!people.some((x) => x.id === qcWho)) qcWho = people[0]?.id ?? null;
  // On the phone (no auto-fill there) the card starts open
  if (!qcOpened && document.body.classList.contains('web')) $('quick-copy').open = true;
  qcOpened = true;
  $('qc-empty').hidden = people.length > 0;
  $('qc-people').replaceChildren(
    ...people.map((person) => {
      const b = h('button', { type: 'button', className: person.id === qcWho ? 'on' : '', textContent: person.label });
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(person.id === qcWho));
      b.addEventListener('click', () => {
        qcWho = person.id;
        renderQuickCopy();
      });
      return b;
    })
  );
  const all = qcWho === 'contact' ? contactChips(contact) : pilgrimChips(pilgrims.find((p) => p.id === qcWho));
  const chips = all.filter((c) => !c.pick);
  // Dropdown fields (gender, ID type): one reference line — TTD wants them picked from its list
  const picks = all.filter((c) => c.pick);
  const pickEl = $('qc-pick') ?? {};
  pickEl.hidden = !picks.length;
  pickEl.textContent = picks.length
    ? `${picks.map((c) => `${tr(c.label)}: ${c.i18n ? tr(c.i18n) : c.value}`).join(' · ')} — ${tr('qc_pick')}`
    : '';
  // "Next pilgrim" so a family of 10 is one smooth pass: Name → Age → ID → next
  const idx = people.findIndex((x) => x.id === qcWho);
  const next = people[idx + 1];
  const nextEl = $('qc-next') ?? {};
  nextEl.hidden = !next;
  if (next) {
    nextEl.textContent = tr('qc_next', { name: next.label });
    nextEl.onclick = () => {
      qcWho = next.id;
      renderQuickCopy();
      $('quick-copy').scrollIntoView({ block: 'start', behavior: 'smooth' });
    };
  }
  $('qc-fields').classList.toggle('contact', qcWho === 'contact'); // compact 2-column tiles
  $('qc-fields').replaceChildren(
    ...chips.map((c) => {
      const label = h('small', { textContent: tr(c.label, { n: '' }).replace(/\s*\(.*\)$/, '') });
      const act = h('span', { className: 'qc-act', textContent: tr('qc_copy_btn') });
      const b = h(
        'button',
        { type: 'button', className: 'qc-chip' },
        h('span', { className: 'qc-txt' }, label, h('b', { textContent: c.show || (c.i18n ? tr(c.i18n) : c.value) })),
        act
      );
      b.addEventListener('click', async () => {
        if (!(await copyText(c.value))) return toast(tr('qc_blocked'), 4000);
        $('qc-fields')
          .querySelectorAll('.qc-chip.done')
          .forEach((x) => {
            x.classList.remove('done');
            x.querySelector('.qc-act').textContent = tr('qc_copy_btn');
          });
        b.classList.add('done');
        act.textContent = tr('qc_copied_short');
        toast(tr('qc_copied'), 4500);
        navigator.vibrate?.(30);
      });
      return b;
    })
  );
}
$('qc-manage').addEventListener('click', () => chrome.runtime.openOptionsPage());

/* ---------- Release-day readiness ---------- */
async function renderReady() {
  const { ttdLogin, booking } = await chrome.storage.local.get(['ttdLogin', 'booking']);
  const fresh = ttdLogin && Date.now() - ttdLogin.at < 30 * 60_000;
  const n = booking?.pilgrims?.length ?? 0;
  const row = (ok, text, action) => {
    const li = h('li', {}, h('span', { textContent: ok ? '✓' : '⚠' }), h('span', { textContent: text }));
    if (action) {
      const a = h('a', { href: '#', textContent: action.label });
      a.addEventListener('click', (e) => {
        e.preventDefault();
        action.run();
      });
      li.append(' ', a);
    }
    return li;
  };
  $('ready').replaceChildren(
    fresh && ttdLogin.loggedIn
      ? row(true, tr('rd_login_ok'))
      : row(false, tr(fresh ? 'rd_login_no' : 'rd_login_unknown'), {
          label: tr('rd_open_ttd'),
          run: () =>
            chrome.runtime.sendMessage({ type: 'open-ttd', url: 'https://ttdevasthanams.ap.gov.in/home/dashboard' })
        }),
    n
      ? row(true, tr('rd_pilgrims', { n }))
      : row(false, tr('rd_no_pilgrims'), { label: tr('helper_add'), run: () => chrome.runtime.openOptionsPage() }),
    row(true, tr('rd_tip'))
  );
}

/* ---------- Booking helper card ---------- */
async function renderHelper() {
  const { booking } = await chrome.storage.local.get('booking');
  const n = booking?.pilgrims?.length ?? 0;
  $('helper-sub').textContent = n ? tr('helper_count', { n }) : tr('helper_none');
  $('helper-btn').textContent = tr(n ? 'helper_manage' : 'helper_add');
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.booking) {
    renderHelper();
    renderReady();
    renderQuickCopy();
  }
  if (changes.tickets) renderTicket();
  if (changes.ttdLogin) renderReady();
  if (changes.weather) renderWeather();
});
$('refresh').addEventListener('click', async () => {
  await refreshAll();
  if (navigator.onLine && !lastFetchFailed) toast(tr('refreshed'));
});
$('test').addEventListener('click', () => {
  petalsShown = false;
  refreshCrowd(true);
});
setInterval(tickCountdown, 1000);
$('next-open').addEventListener('click', () => {
  if (!nextLink) return;
  chrome.runtime.sendMessage({ type: 'open-ttd', url: nextLink });
  closeIfPopup();
});

const settings = await getSettings();
liveSettings = settings;
if (!isPopup) {
  chrome.storage.local.get('switchedTo').then(({ switchedTo }) => {
    if (switchedTo !== 'panel') return;
    chrome.storage.local.set({ switchedTo: null });
    setTimeout(() => toast(tr('switched_panel'), 5000), 900);
  });
}
lang = resolveLang(settings.lang);
applyBigText(settings.bigText);
applyTheme(settings.theme);
fillLangPickers();
applyStaticText();
loadForm(settings);
setupOpenChoice(settings.openIn);
setupContactSupport();
if (!settings.onboarded) showWelcome();

const stored = await chrome.storage.local.get(['bulletin', 'history', 'updates', 'ssd', 'festivals', 'checkedAt']);
cache.checkedAt = stored.checkedAt ?? null;
cache.watchWords = settings.watchWords ?? [];
cache.festivals = stored.festivals ?? [];
if (stored.bulletin) renderCrowd(stored.bulletin, stored.history);
renderUpdates(stored.updates);
renderSsd(stored.ssd);
renderFestival();
renderHelper();
renderTicket();
renderReady();
renderWeather();
renderPlaces();
renderGuides();
renderListen();
renderShortcut();
renderQuickCopy();
await maybeShowWhatsNew();
maybeShowRate();
refreshAll();
