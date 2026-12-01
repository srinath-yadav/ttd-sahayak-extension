import { evaluateCrowd, rushLevel, hoursLabel } from "../lib/rules.js";
import { getSettings, saveSettings } from "../lib/settings.js";
import {
  LANGS,
  resolveLang,
  t,
  reasonText,
  formatTime,
  localeFor,
} from "../lib/i18n.js";
import {
  CONTACT_EMAIL,
  GITHUB_REPO,
  LINKEDIN,
  UPI_ID,
  UPI_QR_IMAGE,
} from "../config.js";

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  kids
    .flat()
    .filter((k) => k != null && k !== false)
    .forEach((k) => node.append(k));
  return node;
};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

let lang = "en";
const cache = { bulletin: null, history: [], updates: [] };
const tr = (key, vars) => t(lang, key, vars);
const fmt = (n) => (n == null ? "–" : Math.round(n).toLocaleString("en-IN"));
const compact = (n) =>
  n == null ? "–" : (
    new Intl.NumberFormat("en-IN", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(n)
  );

/* ---------- Count-up numbers (#7) ---------- */
function countUp(el, to, format = fmt, ms = 800) {
  if (to == null) {
    el.textContent = "–";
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
  document
    .querySelectorAll("[data-i18n]")
    .forEach((el) => (el.textContent = tr(el.dataset.i18n)));
}

function fillLangPickers() {
  for (const sel of [$("lang"), $("lang-quick")]) {
    sel.replaceChildren(
      ...LANGS.map((l) => h("option", { value: l.code, textContent: l.label })),
    );
    sel.value = lang;
  }
  $("welcome-langs").replaceChildren(
    ...LANGS.map((l) => {
      const b = h("button", {
        type: "button",
        textContent: l.label,
        className: l.code === lang ? "on" : "",
      });
      b.addEventListener("click", () => setLang(l.code));
      return b;
    }),
  );
}

async function setLang(code) {
  lang = resolveLang(code);
  await saveSettings({ lang });
  $("lang").value = $("lang-quick").value = lang;
  [...$("welcome-langs").children].forEach((b, i) =>
    b.classList.toggle("on", LANGS[i].code === lang),
  );
  applyStaticText();
  renderCrowd(cache.bulletin, cache.history, { quiet: true });
  renderUpdates(cache.updates);
}

/* ---------- Tabs ---------- */
document.querySelectorAll(".tabs button").forEach((btn) =>
  btn.addEventListener("click", () => {
    document
      .querySelectorAll(".tabs button, .tab")
      .forEach((n) => n.classList.remove("active"));
    btn.classList.add("active");
    $(`tab-${btn.dataset.tab}`).classList.add("active");
  }),
);

/* ---------- Open TTD pages in the existing TTD tab ---------- */
document.addEventListener("click", (e) => {
  const a = e.target.closest("a.ttd-link");
  if (!a) return;
  e.preventDefault();
  chrome.runtime.sendMessage({
    type: "open-ttd",
    url: a.dataset.url || a.href,
  });
  window.close();
});

/* ---------- Petals on good news (#8) ---------- */
let petalsShown = false;
function petalShower() {
  if (petalsShown || reducedMotion) return;
  petalsShown = true;
  const box = $("petals");
  for (let i = 0; i < 18; i++) {
    const p = h("span", { className: "petal" + (i % 4 === 0 ? " red" : "") });
    p.style.left = `${Math.random() * 100}%`;
    p.style.animationDuration = `${2.6 + Math.random() * 2}s`;
    p.style.animationDelay = `${Math.random() * 1.2}s`;
    p.style.setProperty("--drift", `${(Math.random() - 0.5) * 120}px`);
    p.style.setProperty("--spin", `${(Math.random() - 0.5) * 720}deg`);
    box.append(p);
  }
  setTimeout(() => box.replaceChildren(), 5500);
}

/* ---------- Crowd ---------- */
const VERDICT_ICON = { good: "#i-check", error: "#i-alert", "": "#i-bell" };
function setVerdict(kind, text) {
  $("verdict").className = `verdict ${kind}`.trim();
  $("verdict-ico").setAttribute("href", VERDICT_ICON[kind]);
  $("verdict-text").textContent = text;
}

function renderTrend(b, history) {
  const prev = history?.[1];
  const el = $("trend");
  if (
    !prev ||
    b.compartments == null ||
    prev.compartments == null ||
    b.compartmentsFull ||
    prev.compartmentsFull
  ) {
    el.hidden = true;
    return;
  }
  const diff = b.compartments - prev.compartments;
  el.hidden = false;
  el.className = `trend ${
    diff < 0 ? "down"
    : diff > 0 ? "up"
    : "same"
  }`;
  el.textContent =
    diff < 0 ? tr("trend_less", { n: -diff })
    : diff > 0 ? tr("trend_more", { n: diff })
    : tr("trend_same");
}

function renderWeek(history) {
  const days = (history ?? [])
    .filter((d) => d.darshanHours)
    .slice(0, 7)
    .reverse(); // oldest → newest
  $("week-wrap").hidden = days.length < 3;
  if (days.length < 3) return;

  const maxH = Math.max(...days.map((d) => d.darshanHours.max), 8);
  const dayName = (d) =>
    new Date(d.publishedAt.slice(0, 10) + "T12:00:00+05:30").toLocaleDateString(
      localeFor(lang),
      { weekday: "short", timeZone: "Asia/Kolkata" },
    );

  const dateLabel = (d) =>
    new Date(d.publishedAt.slice(0, 10) + "T12:00:00+05:30").toLocaleDateString(
      localeFor(lang),
      {
        weekday: "long",
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kolkata",
      },
    );
  const compsText = (d) =>
    d.compartmentsFull ? tr("tip_full")
    : d.directLine ? tr("tip_direct")
    : d.compartments != null ? tr("tip_comps", { n: d.compartments })
    : "";

  const cols = days.map((d, i) => {
    const bar = h("div", { className: `bar ${rushLevel(d) ?? ""}` });
    bar.style.transitionDelay = `${i * 70}ms, 0s, 0s`; // staggered grow, instant hover
    const tip = h(
      "div",
      { className: "tip" },
      h("strong", { textContent: dateLabel(d) }),
      h("br"),
      `${tr("hours", { h: hoursLabel(d.darshanHours) })}${compsText(d) ? " · " + compsText(d) : ""}`,
    );
    const col = h(
      "div",
      { className: "col" + (i === days.length - 1 ? " today" : "") },
      tip,
      h("span", {
        className: "val",
        textContent: `${hoursLabel(d.darshanHours)}h`,
      }),
      bar,
      h("span", { className: "day", textContent: dayName(d) }),
    );
    requestAnimationFrame(() =>
      requestAnimationFrame(
        () =>
          (bar.style.height = `${Math.max(6, (d.darshanHours.max / maxH) * 64)}px`),
      ),
    );
    return col;
  });
  $("week").replaceChildren(...cols);

  const quiet = days.reduce((a, d) =>
    d.darshanHours.max < a.darshanHours.max ? d : a,
  );
  $("week-quiet").textContent =
    `🌿 ${tr("week_quiet", { day: `${dayName(quiet)} (${hoursLabel(quiet.darshanHours)}h)` })}`;
}

async function renderCrowd(b, history = cache.history, { quiet = false } = {}) {
  if (!b) return;
  cache.bulletin = b;
  cache.history = history ?? [];
  document.body.classList.remove("loading"); // (#6) stop shimmer

  const s = await getSettings();
  const level = rushLevel(b);

  $("rush").dataset.level = level ?? ""; // needle sweeps via CSS transition (#7)
  $("rush-pill").textContent = tr(`level_${level ?? "unknown"}`);
  $("hours").textContent =
    b.darshanHours ? tr("hours", { h: hoursLabel(b.darshanHours) }) : "–";

  if (b.compartmentsFull) {
    $("comps").textContent = tr("all_full");
    $("comps-label").textContent = "";
  } else if (b.directLine) {
    $("comps").textContent = "0";
    $("comps-label").textContent = tr("direct_line");
  } else {
    countUp($("comps"), b.compartments);
    $("comps-label").textContent = tr("compartments_waiting");
  }

  countUp($("pilgrims"), b.pilgrims, compact);
  countUp($("tonsures"), b.tonsures, compact);
  countUp(
    $("laddu"),
    b.ladduLakh != null ? Math.round(b.ladduLakh * 100000) : null,
    compact,
  );
  countUp($("hundi"), b.hundiCrore, (v) => `₹${v.toFixed(2)} Cr`);

  $("updated").textContent = tr("updated", {
    t: formatTime(lang, b.publishedAt),
  });
  $("source").href = b.link;

  renderTrend(b, cache.history);
  renderWeek(cache.history);

  const reasons = evaluateCrowd(b, s);
  setVerdict(
    reasons.length ? "good" : "",
    reasons.length ?
      tr("verdict_good", {
        reasons: reasons.map((r) => reasonText(lang, r)).join(" · "),
      })
    : tr("verdict_watch", {
        n: s.maxCompartments,
        a: s.minHours,
        b: s.maxHours,
      }),
  );
  if (reasons.length && !quiet) petalShower();
}

async function refreshCrowd(force = false) {
  const res = await chrome.runtime.sendMessage({
    type: "refresh-crowd",
    force,
  });
  if (res?.ok) return renderCrowd(res.bulletin, res.history);
  document.body.classList.remove("loading");
  setVerdict("error", tr("verdict_error"));
}

/* ---------- Updates ---------- */
let nextAt = null;

function splitDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
}
function relative(ms) {
  const { d, h: hr, m } = splitDuration(ms);
  if (d) return tr("rel_days", { d, h: hr });
  if (hr) return tr("rel_hours", { h: hr, m });
  return tr("rel_min", { m });
}

// (#9) In the final hour the card pulses and shows minutes + seconds
function tickCountdown() {
  if (!nextAt) return;
  const left = nextAt - Date.now();
  const { d, h: hr, m, s } = splitDuration(left);
  const cell = (v, l) =>
    h(
      "div",
      {},
      h("b", { textContent: String(v).padStart(2, "0") }),
      h("small", { textContent: tr(l) }),
    );
  const urgent = left > 0 && left < 3_600_000;
  $("next-release").classList.toggle("urgent", urgent);
  $("next-countdown").replaceChildren(
    ...(urgent ?
      [cell(m, "mins"), cell(s, "secs")]
    : [cell(d, "days"), cell(hr, "hrs"), cell(m, "mins")]),
  );
}

function linkFor(u) {
  const a = h("a", {
    className: "ttd-link",
    href: u.link,
    textContent: u.title,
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
    const next = u.events.find((e) => e.kind === "opens" && e.at > now);
    const closes = u.events.find((e) => e.kind === "closes");
    if (next) items.push({ u, at: next.at, open: false });
    else if (closes && closes.at > now)
      items.push({ u, at: closes.at, open: true });
  }
  items.sort((a, b) => Number(b.open) - Number(a.open) || a.at - b.at);

  const soonest = items.filter((i) => !i.open).sort((a, b) => a.at - b.at)[0];
  $("next-release").hidden = !soonest;
  nextAt = soonest?.at ?? null;
  if (soonest) {
    $("next-title").textContent = soonest.u.title;
    $("next-title").href = soonest.u.link;
    $("next-title").dataset.url = soonest.u.link;
    $("next-when").textContent = tr("opens", {
      t: formatTime(lang, soonest.at),
    });
    tickCountdown();
  }

  $("upcoming-count").hidden = !items.length;
  $("upcoming-count").textContent = items.length;

  $("upcoming").replaceChildren(
    ...(items.length ?
      items.map(({ u, at, open }) =>
        h(
          "li",
          { className: open ? "is-open" : "" },
          linkFor(u),
          h(
            "div",
            { className: "when" },
            h("span", {
              className: "muted",
              textContent: tr(open ? "closes" : "opens", {
                t: formatTime(lang, at),
              }),
            }),
            h("span", {
              className: `tag ${open ? "open" : "soon"}`,
              textContent: open ? tr("open_now") : relative(at - now),
            }),
          ),
        ),
      )
    : [h("li", { className: "empty", textContent: tr("no_releases") })]),
  );

  $("all-count").textContent = `(${updates.length})`;
  $("all-updates").replaceChildren(
    ...updates.map((u) =>
      h(
        "li",
        {},
        linkFor(u),
        u.soldOut &&
          h("span", {
            className: "tag done",
            textContent: tr("completed"),
            style: "margin-left:6px",
          }),
        h("p", {
          textContent:
            u.text.length > 150 ? u.text.slice(0, 150) + "…" : u.text,
        }),
      ),
    ),
  );
}

async function refreshUpdates() {
  const res = await chrome.runtime.sendMessage({ type: "refresh-updates" });
  if (res?.ok) renderUpdates(res.updates);
}

/* ---------- Settings ---------- */
function applyBigText(on) {
  document.body.classList.toggle("big", !!on);
} // (#4)

/* Theme: auto (follow system) | light | dark */
function applyTheme(theme = "auto") {
  document.documentElement.dataset.theme = theme;
  document.querySelectorAll("#theme-ctl button").forEach((b) => {
    const on = b.dataset.theme === theme;
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", String(on));
  });
}

function loadForm(s) {
  const f = $("settings");
  for (const [k, v] of Object.entries(s)) {
    const input = f.elements[k];
    if (!input || k === "lang") continue;
    if (input.type === "checkbox") input.checked = v;
    else input.value = v;
  }
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const n = (k) => Number(f.elements[k].value);
    await saveSettings({
      dailySummary: f.elements.dailySummary.checked,
      crowdAlerts: f.elements.crowdAlerts.checked,
      maxCompartments: n("maxCompartments"),
      minHours: n("minHours"),
      maxHours: n("maxHours"),
      updateAlerts: f.elements.updateAlerts.checked,
      releaseReminders: f.elements.releaseReminders.checked,
      leadMinutes: Math.max(1, n("leadMinutes")),
      pollMinutes: Math.max(15, n("pollMinutes")),
      bigText: f.elements.bigText.checked,
    });
    $("saved").textContent = tr("saved");
    setTimeout(() => ($("saved").textContent = ""), 1600);
    renderCrowd(cache.bulletin, cache.history, { quiet: true });
  });
  // Large text applies instantly
  $("bigText").addEventListener("change", async (e) => {
    applyBigText(e.target.checked);
    await saveSettings({ bigText: e.target.checked });
  });
  document.querySelectorAll("#theme-ctl button").forEach((b) =>
    b.addEventListener("click", async () => {
      applyTheme(b.dataset.theme);
      await saveSettings({ theme: b.dataset.theme });
    }),
  );
  $("lang").addEventListener("change", (e) => setLang(e.target.value));
  $("lang-quick").addEventListener("change", (e) => setLang(e.target.value));
}

/* ---------- First-run welcome (#5) ---------- */
function showWelcome() {
  $("welcome").hidden = false;
  $("welcome-start").addEventListener("click", async () => {
    const dailySummary = $("w-daily").checked;
    const crowdAlerts = $("w-crowd").checked;
    await saveSettings({ onboarded: true, dailySummary, crowdAlerts, lang });
    $("settings").elements.dailySummary.checked = dailySummary;
    $("settings").elements.crowdAlerts.checked = crowdAlerts;
    $("welcome").hidden = true;
  });
}

/* ---------- Contact & Support sheets ---------- */
function openSheet(id) {
  $(id).hidden = false;
}
function closeSheets() {
  document.querySelectorAll(".sheet").forEach((el) => (el.hidden = true));
}

function setupContactSupport() {
  $("dev-link").href = "https://github.com/srinath-yadav";
  $("linkedin-link").href = LINKEDIN;
  $("contact-email").href =
    `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("TTD Sahayak — feedback")}`;
  $("contact-email-addr").textContent = CONTACT_EMAIL;
  $("contact-github").href = `${GITHUB_REPO}/issues/new`;

  $("upi-id").textContent = UPI_ID;
  const qr = $("upi-qr");
  qr.addEventListener("error", () => {
    qr.hidden = true;
    $("qr-missing").hidden = false;
  });
  qr.src = UPI_QR_IMAGE;

  $("copy-upi").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
    } catch {
      /* clipboard blocked: text is still selectable */
    }
    $("copy-upi").textContent = tr("copied");
    setTimeout(() => ($("copy-upi").textContent = tr("copy")), 1500);
  });

  $("open-contact").addEventListener("click", () => openSheet("sheet-contact"));
  $("open-support").addEventListener("click", () => openSheet("sheet-support"));
  document.querySelectorAll(".sheet").forEach((sheet) =>
    sheet.addEventListener("click", (e) => {
      if (e.target === sheet || e.target.closest("[data-close]")) closeSheets();
    }),
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSheets();
  });
}

/* ---------- Start ---------- */
async function refreshAll() {
  $("refresh").classList.add("spin");
  await Promise.allSettled([refreshCrowd(false), refreshUpdates()]);
  $("refresh").classList.remove("spin");
}

$("refresh").addEventListener("click", refreshAll);
$("test").addEventListener("click", () => {
  petalsShown = false;
  refreshCrowd(true);
});
setInterval(tickCountdown, 1000);

const settings = await getSettings();
lang = resolveLang(settings.lang);
applyBigText(settings.bigText);
applyTheme(settings.theme);
fillLangPickers();
applyStaticText();
loadForm(settings);
setupContactSupport();
if (!settings.onboarded) showWelcome();

const stored = await chrome.storage.local.get([
  "bulletin",
  "history",
  "updates",
]);
if (stored.bulletin) renderCrowd(stored.bulletin, stored.history);
renderUpdates(stored.updates);
refreshAll();
