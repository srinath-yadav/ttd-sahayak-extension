import { evaluateCrowd } from '../lib/rules.js';
import { getSettings, saveSettings } from '../lib/settings.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => (n == null ? '–' : n.toLocaleString('en-IN'));
const fmtTime = (ts) => new Date(ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
function append(node, kids) { kids.flat().filter(Boolean).forEach((k) => node.append(k)); return node; }

/* ---------- Tabs ---------- */
document.querySelectorAll('.tabs button').forEach((btn) =>
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tabs button, .tab').forEach((n) => n.classList.remove('active'));
    btn.classList.add('active');
    $(`tab-${btn.dataset.tab}`).classList.add('active');
  })
);

/* ---------- Crowd ---------- */
async function renderCrowd(b) {
  if (!b) return;
  const s = await getSettings();
  const h = b.darshanHours;
  $('comps').textContent = b.compartmentsFull ? 'Full' : fmt(b.compartments);
  $('hours').textContent = h ? (h.min === h.max ? `${h.min} h` : `${h.min}-${h.max} h`) : '–';
  $('pilgrims').textContent = fmt(b.pilgrims);
  $('laddu').textContent = b.ladduLakh != null ? `${b.ladduLakh} L` : '–';
  $('updated').textContent = `TTD bulletin · ${fmtTime(b.publishedAt)}`;
  $('source').href = b.link;
  const reasons = evaluateCrowd(b, s);
  $('verdict').textContent = reasons.length ? `✅ ${reasons.join(' • ')}` : 'Rush is normal or heavy right now — no alert.';
  $('verdict').className = 'verdict' + (reasons.length ? ' good' : '');
}

async function refreshCrowd(force = false) {
  const res = await chrome.runtime.sendMessage({ type: 'refresh-crowd', force });
  if (res?.ok) renderCrowd(res.bulletin);
  else $('verdict').textContent = `Could not load bulletin: ${res?.error ?? 'unknown error'}`;
}

/* ---------- Updates ---------- */
function countdown(ms) {
  const m = Math.round(ms / 60_000);
  if (m < 60) return `in ${m} min`;
  const h = Math.round(m / 60);
  return h < 48 ? `in ${h} h` : `in ${Math.round(h / 24)} days`;
}

function updateItem(u, extra) {
  return append(document.createElement('li'), [
    append(Object.assign(document.createElement('a'), { href: u.link, target: '_blank', rel: 'noopener', textContent: u.title }), [extra]),
    Object.assign(document.createElement('p'), { textContent: u.text.length > 160 ? u.text.slice(0, 160) + '…' : u.text })
  ]);
}

const badge = (cls, text) => Object.assign(document.createElement('span'), { className: `badge ${cls}`, textContent: text });

function renderUpdates(updates = []) {
  const now = Date.now();
  const upcoming = [];
  for (const u of updates) {
    if (u.soldOut) continue;
    const opens = u.events.filter((e) => e.kind === 'opens');
    const closes = u.events.find((e) => e.kind === 'closes');
    const next = opens.find((e) => e.at > now);
    if (next) upcoming.push({ u, at: next.at, b: badge('soon', `${countdown(next.at - now)} · ${fmtTime(next.at)}`) });
    else if (closes && closes.at > now) upcoming.push({ u, at: closes.at, b: badge('open', `Open · closes ${fmtTime(closes.at)}`) });
  }
  upcoming.sort((a, b) => a.at - b.at);

  $('upcoming').replaceChildren(
    ...(upcoming.length ? upcoming.map(({ u, b }) => updateItem(u, b))
      : [Object.assign(document.createElement('li'), { className: 'empty', textContent: 'No scheduled releases right now.' })])
  );
  $('all-updates').replaceChildren(...updates.map((u) => updateItem(u, u.soldOut ? badge('done', 'Completed') : null)));
}

async function refreshUpdates() {
  const res = await chrome.runtime.sendMessage({ type: 'refresh-updates' });
  if (res?.ok) renderUpdates(res.updates);
}

/* ---------- Settings ---------- */
async function loadForm() {
  const s = await getSettings();
  const f = $('settings');
  for (const [k, v] of Object.entries(s)) {
    const input = f.elements[k];
    if (!input) continue;
    if (input.type === 'checkbox') input.checked = v; else input.value = v;
  }
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const n = (k) => Number(f.elements[k].value);
    await saveSettings({
      crowdAlerts: f.elements.crowdAlerts.checked,
      maxCompartments: n('maxCompartments'),
      minHours: n('minHours'),
      maxHours: n('maxHours'),
      updateAlerts: f.elements.updateAlerts.checked,
      releaseReminders: f.elements.releaseReminders.checked,
      leadMinutes: Math.max(1, n('leadMinutes')),
      pollMinutes: Math.max(15, n('pollMinutes'))
    });
    $('saved').textContent = 'Saved ✓';
    setTimeout(() => ($('saved').textContent = ''), 1500);
    const { bulletin } = await chrome.storage.local.get('bulletin');
    renderCrowd(bulletin);
  });
}

$('refresh').addEventListener('click', () => refreshCrowd(false));
$('test').addEventListener('click', () => refreshCrowd(true));

const cached = await chrome.storage.local.get(['bulletin', 'updates']);
renderCrowd(cached.bulletin);
renderUpdates(cached.updates);
loadForm();
refreshCrowd(false);
refreshUpdates();
