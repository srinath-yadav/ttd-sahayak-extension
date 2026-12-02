/* global qrcode */ // src/vendor/qrcode/qrcode.js (classic script, loaded first)
import { getSettings } from '../lib/settings.js';
import { resolveLang, t } from '../lib/i18n.js';
import { loadBooking, saveBooking, validatePilgrim, validateContact, ageFrom, maskId } from '../lib/pilgrims.js';
import { loadTickets, saveTickets, validateTicket, ticketCalendarUrl } from '../lib/tickets.js';
import { transferUrl } from '../lib/transfer.js';
import { parseIdText } from '../lib/idscan.js';
import {
  loadVisits,
  saveVisits,
  validateVisit,
  visitFromTicket,
  pendingFromTickets,
  visitStats,
  sortVisits
} from '../lib/visits.js';

const $ = (id) => document.getElementById(id);
let lang = 'en';
const tr = (k, v) => t(lang, k, v);
let data = { contact: {}, pilgrims: [] };
let editingId = null;

/* ---------- i18n + theme ---------- */
function applyText() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = tr(el.dataset.i18n)));
}

/* ---------- Field errors ---------- */
function showErrors(form, errors) {
  form.querySelectorAll('.field').forEach((f) => {
    f.classList.remove('invalid');
    f.querySelector('.err')?.remove();
  });
  for (const [name, key] of Object.entries(errors)) {
    const field = form.elements[name]?.closest('.field');
    if (!field) continue;
    field.classList.add('invalid');
    field.append(Object.assign(document.createElement('span'), { className: 'err', textContent: tr(key) }));
  }
  const first = Object.keys(errors)[0];
  if (first) form.elements[first]?.focus();
}

/* ---------- Contact ---------- */
function loadContact() {
  const f = $('contact-form');
  for (const k of ['email', 'city', 'state', 'country', 'pincode', 'mobile', 'gothram', 'address']) {
    f.elements[k].value = data.contact[k] ?? '';
  }
  if (!f.elements.country.value) f.elements.country.value = 'India';
}

$('contact-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const res = validateContact(Object.fromEntries(new FormData(f)));
  showErrors(f, res.errors);
  if (!res.ok) return;
  data.contact = res.value;
  await saveBooking(data);
  $('contact-saved').textContent = tr('pl_saved');
  setTimeout(() => ($('contact-saved').textContent = ''), 1800);
});

/* ---------- Pilgrim list ---------- */
function renderList() {
  const list = $('list');
  list.replaceChildren(
    ...data.pilgrims.map((p) => {
      const age = ageFrom(p.dob);
      const li = document.createElement('li');
      const avatar = Object.assign(document.createElement('span'), {
        className: 'avatar',
        textContent: p.name.trim().charAt(0).toUpperCase()
      });
      const who = document.createElement('div');
      who.className = 'who';
      who.append(
        Object.assign(document.createElement('strong'), { textContent: p.name }),
        Object.assign(document.createElement('small'), {
          textContent: `${tr('pl_age', { n: age })} · ${tr(genderKey(p.gender))} · ${tr(idKey(p.idType))} ${maskId(p.idType, p.idNumber)}`
        })
      );
      const edit = Object.assign(document.createElement('button'), {
        className: 'btn small',
        type: 'button',
        textContent: tr('pl_edit')
      });
      edit.addEventListener('click', () => openEditor(p));
      const del = Object.assign(document.createElement('button'), {
        className: 'btn small danger',
        type: 'button',
        textContent: tr('pl_delete')
      });
      del.addEventListener('click', async () => {
        if (!confirm(tr('pl_confirm_delete', { name: p.name }))) return;
        data.pilgrims = data.pilgrims.filter((x) => x.id !== p.id);
        await saveBooking(data);
        renderList();
      });
      li.append(avatar, who, edit, del);
      return li;
    })
  );
  $('empty').hidden = data.pilgrims.length > 0;
}

const genderKey = (g) => ({ Male: 'pl_male', Female: 'pl_female', Transgender: 'pl_trans' })[g] ?? 'pl_gender';
const idKey = (t) => ({ Aadhaar: 'pl_aadhaar', Passport: 'pl_passport', 'Voter ID': 'pl_voter' })[t] ?? 'pl_idtype';

/* ---------- Editor ---------- */
function openEditor(p = null) {
  const f = $('pilgrim-form');
  editingId = p?.id ?? null;
  f.reset();
  showErrors(f, {});
  scanMsg('');
  f.querySelectorAll('.scanned').forEach((el) => el.classList.remove('scanned'));
  if (p) for (const k of ['name', 'dob', 'gender', 'idType', 'idNumber']) f.elements[k].value = p[k] ?? '';
  f.hidden = false;
  f.elements.name.focus();
  f.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

$('add').addEventListener('click', () => openEditor());

/* ---------- Scan an ID photo (on-device OCR; the image is never stored or sent) ---------- */
const OCR = (p) => chrome.runtime.getURL(`src/vendor/tesseract/${p}`);
const FIELD_LABEL = { name: 'pl_name', dob: 'pl_dob', gender: 'pl_gender', idNumber: 'pl_idnum' };

function scanMsg(text, kind = '') {
  const el = $('scan-msg');
  el.hidden = !text;
  el.textContent = text;
  el.className = `scan-msg ${kind}`.trim();
}

async function readCard(file) {
  const { default: Tesseract } = await import('../vendor/tesseract/tesseract.esm.min.js');
  const worker = await Tesseract.createWorker('eng', 1, {
    workerPath: OCR('worker.min.js'),
    corePath: OCR('core'),
    langPath: OCR('lang'),
    workerBlobURL: false,
    cacheMethod: 'none', // nothing written to IndexedDB
    logger: (m) => {
      if (m.status === 'recognizing text') scanMsg(tr('scan_loading', { p: Math.round(m.progress * 100) }), 'busy');
    }
  });
  try {
    const { data } = await worker.recognize(file);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

$('scan-btn').addEventListener('click', () => $('scan-file').click());
$('scan-file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = ''; // forget the file; it is never kept
  if (!file) return;
  const f = $('pilgrim-form');
  $('scan-btn').disabled = true;
  scanMsg(tr('scan_loading', { p: 0 }), 'busy');
  let found;
  try {
    found = parseIdText(await readCard(file));
  } catch (err) {
    console.warn('[TTD Sahayak] scan failed', err);
    scanMsg(tr('scan_fail'), 'bad');
    return;
  } finally {
    $('scan-btn').disabled = false;
  }
  // Fill only what was found; the pilgrim checks everything and presses Save
  const filled = [];
  if (found.idType) f.elements.idType.value = found.idType;
  for (const k of ['name', 'dob', 'gender', 'idNumber']) {
    if (!found[k]) continue;
    f.elements[k].value = found[k];
    f.elements[k].closest('.field')?.classList.add('scanned');
    filled.push(tr(FIELD_LABEL[k]));
  }
  const notes = [];
  if (filled.length) notes.push(tr('scan_done', { f: filled.join(', ') }));
  if (found.yob) notes.push(tr('scan_yob', { y: found.yob }));
  scanMsg(notes.join(' ') || tr('scan_none'), filled.length ? 'ok' : 'bad');
});
$('cancel').addEventListener('click', () => {
  $('pilgrim-form').hidden = true;
  editingId = null;
});

$('pilgrim-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const res = validatePilgrim({ ...Object.fromEntries(new FormData(f)), id: editingId ?? undefined });
  showErrors(f, res.errors);
  if (!res.ok) return;
  const i = data.pilgrims.findIndex((x) => x.id === res.value.id);
  if (i >= 0) data.pilgrims[i] = res.value;
  else data.pilgrims.push(res.value);
  await saveBooking(data);
  f.hidden = true;
  editingId = null;
  renderList();
});

/* ---------- Ticket wallet ---------- */
let tickets = [];
const DAY = 86_400_000;

function whenChip(at) {
  const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY);
  if (at < Date.now() - 6 * 3600_000) return tr('tk_past');
  if (days <= 0) return tr('tk_today');
  if (days === 1) return tr('tk_tomorrow');
  return tr('tk_in_days', { n: days });
}

function renderTickets() {
  const now = Date.now();
  const list = [...tickets].sort((a, b) => a.at - b.at);
  $('tk-list').replaceChildren(
    ...list.map((tk) => {
      const li = document.createElement('li');
      if (tk.at < now - 6 * 3600_000) li.className = 'past';
      const d = new Date(tk.at);
      const date = document.createElement('div');
      date.className = 'tk-date';
      date.append(
        Object.assign(document.createElement('b'), {
          textContent: d.toLocaleDateString('en-IN', { day: 'numeric', timeZone: 'Asia/Kolkata' })
        }),
        Object.assign(document.createElement('small'), {
          textContent: d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' })
        })
      );
      const who = document.createElement('div');
      who.className = 'who';
      const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
      who.append(
        Object.assign(document.createElement('strong'), { textContent: tk.service || tk.no }),
        Object.assign(document.createElement('small'), {
          textContent: [
            time,
            tk.place && tr('tk_report_at', { p: tk.place }),
            tk.pilgrims && tr('tk_persons', { n: tk.pilgrims }),
            tk.no
          ]
            .filter(Boolean)
            .join(' · ')
        }),
        document.createElement('br'),
        Object.assign(document.createElement('span'), { className: 'when-chip', textContent: whenChip(tk.at) })
      );
      const del = Object.assign(document.createElement('button'), {
        className: 'btn small danger',
        type: 'button',
        textContent: tr('pl_delete')
      });
      del.addEventListener('click', async () => {
        if (!confirm(tr('pl_confirm_delete', { name: tk.service || tk.no }))) return;
        tickets = tickets.filter((x) => x.no !== tk.no);
        await saveTickets(tickets);
        renderTickets();
      });
      if (tk.at >= now - 6 * 3600_000) {
        const cal = Object.assign(document.createElement('a'), {
          className: 'btn small',
          textContent: tr('tk_cal'),
          target: '_blank',
          rel: 'noopener',
          href: ticketCalendarUrl(tk, {
            title: tr('tk_cal_title', { s: tk.service || 'TTD' }),
            details: tr('tk_cal_details', { no: tk.no })
          })
        });
        li.append(date, who, qrButton(tk), cal, del);
      } else li.append(date, who, del);
      return li;
    })
  );
  $('tk-empty').hidden = tickets.length > 0;
}

$('tk-add').addEventListener('click', () => {
  const f = $('tk-form');
  f.reset();
  showErrors(f, {});
  f.hidden = false;
  f.elements.no.focus();
});
$('tk-cancel').addEventListener('click', () => ($('tk-form').hidden = true));
$('tk-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const res = validateTicket(Object.fromEntries(new FormData(f)));
  showErrors(f, res.errors);
  if (!res.ok) return;
  const old = tickets.find((x) => x.no === res.value.no);
  tickets = [...tickets.filter((x) => x.no !== res.value.no), old?.qr ? { ...res.value, qr: old.qr } : res.value];
  await saveTickets(tickets);
  f.hidden = true;
  renderTickets();
});

/* ---------- Ticket QR photo: kept on this device, shown full screen at the gate ---------- */
const QR_MAX_PX = 1000;
const QR_MAX_BYTES = 900_000;
async function shrinkPhoto(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, QR_MAX_PX / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), {
    width: Math.round(bmp.width * k),
    height: Math.round(bmp.height * k)
  });
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}
function qrButton(tk) {
  const b = Object.assign(document.createElement('button'), {
    className: 'btn small' + (tk.qr ? ' qr-has' : ''),
    type: 'button',
    textContent: tr(tk.qr ? 'tk_qr_show' : 'tk_qr_add')
  });
  b.addEventListener('click', () => (tk.qr ? showQr(tk) : pickQr(tk)));
  return b;
}
function pickQr(tk) {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const qr = await shrinkPhoto(file);
      if (qr.length > QR_MAX_BYTES) return alert(tr('tk_qr_big'));
      tickets = tickets.map((x) => (x.no === tk.no ? { ...x, qr } : x));
      await saveTickets(tickets);
      renderTickets();
      showQr({ ...tk, qr });
    } catch {
      alert(tr('tk_qr_big'));
    }
  });
  input.click();
}
function overlay(id, build) {
  document.getElementById(id)?.remove();
  const o = Object.assign(document.createElement('div'), { id, className: 'qr-overlay' });
  o.setAttribute('role', 'dialog');
  o.setAttribute('aria-modal', 'true');
  build(o);
  const close = () => o.remove();
  o.addEventListener('click', (e) => e.target === o && close());
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') {
      close();
      document.removeEventListener('keydown', esc);
    }
  });
  document.body.append(o);
  return close;
}
function showQr(tk) {
  const close = overlay('qr-view', (o) => {
    const card = Object.assign(document.createElement('div'), { className: 'qr-card' });
    const done = Object.assign(document.createElement('button'), {
      className: 'btn primary',
      type: 'button',
      textContent: tr('tk_qr_done')
    });
    const remove = Object.assign(document.createElement('button'), {
      className: 'btn small danger',
      type: 'button',
      textContent: tr('tk_qr_remove')
    });
    card.append(
      Object.assign(document.createElement('strong'), { textContent: tk.service || tk.no }),
      Object.assign(document.createElement('small'), { textContent: tr('tk_qr_tip') }),
      Object.assign(document.createElement('img'), { src: tk.qr, alt: tr('tk_qr_title'), className: 'qr-img' }),
      Object.assign(document.createElement('div'), { className: 'qr-actions' })
    );
    card.lastChild.append(done, remove);
    done.addEventListener('click', () => close());
    remove.addEventListener('click', async () => {
      tickets = tickets.map((x) => (x.no === tk.no ? { ...x, qr: undefined } : x));
      await saveTickets(tickets);
      renderTickets();
      close();
    });
    o.append(card);
  });
}

/* ---------- Send tickets to my phone (QR code → the web app; nothing is uploaded) ---------- */
$('tk-phone')?.addEventListener('click', () => {
  const url = transferUrl(tickets);
  const close = overlay('phone-view', (o) => {
    const card = Object.assign(document.createElement('div'), { className: 'qr-card' });
    card.append(
      Object.assign(document.createElement('strong'), { textContent: tr(url ? 'tk_phone_title' : 'tk_phone_none') })
    );
    if (url && typeof qrcode === 'function') {
      const q = qrcode(0, 'M');
      q.addData(url);
      q.make();
      const box = Object.assign(document.createElement('div'), { className: 'qr-code' });
      box.innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); // generated SVG (URL-safe data only)
      card.append(
        Object.assign(document.createElement('small'), { textContent: tr('tk_phone_sub') }),
        box,
        Object.assign(document.createElement('small'), { className: 'muted', textContent: tr('tk_phone_photo') })
      );
    }
    const done = Object.assign(document.createElement('button'), {
      className: 'btn primary',
      type: 'button',
      textContent: tr('tk_qr_done')
    });
    done.addEventListener('click', () => close());
    card.append(done);
    o.append(card);
  });
});

/* ---------- My visits (private darshan diary) ---------- */
let visits = [];
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k != null && k !== false));
  return node;
};
const prettyDate = (ymd) =>
  new Date(`${ymd}T12:00:00+05:30`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata'
  });

function renderVisits() {
  const stats = visitStats(visits);
  $('vs-stats').hidden = !stats.count;
  if (stats.count)
    $('vs-stats').textContent = tr('vs_stats', { n: stats.count, y: stats.thisYear, d: prettyDate(stats.last) });

  // Past tickets not yet in the diary: one tap to add
  const pending = pendingFromTickets(tickets, visits).slice(0, 5);
  $('vs-pending').hidden = !pending.length;
  $('vs-pending-list').replaceChildren(
    ...pending.map((tk) => {
      const add = el('button', { className: 'btn small', type: 'button', textContent: tr('vs_add_ticket') });
      add.addEventListener('click', async () => {
        visits = sortVisits([...visits, visitFromTicket(tk)]);
        await saveVisits(visits);
        renderVisits();
      });
      return el(
        'li',
        {},
        el(
          'div',
          { className: 'who' },
          el('strong', { textContent: tk.service || tk.no }),
          el('small', { textContent: prettyDate(visitFromTicket(tk).date) })
        ),
        add
      );
    })
  );

  $('vs-list').replaceChildren(
    ...visits.map((v) => {
      const del = el('button', { className: 'btn small danger', type: 'button', textContent: tr('pl_delete') });
      del.addEventListener('click', async () => {
        if (!confirm(tr('pl_confirm_delete', { name: v.kind || prettyDate(v.date) }))) return;
        visits = visits.filter((x) => x.id !== v.id);
        await saveVisits(visits);
        renderVisits();
      });
      const [y, , d] = v.date.split('-');
      const month = new Date(`${v.date}T12:00:00+05:30`).toLocaleDateString('en-IN', {
        month: 'short',
        timeZone: 'Asia/Kolkata'
      });
      return el(
        'li',
        {},
        el(
          'div',
          { className: 'tk-date' },
          el('b', { textContent: String(Number(d)) }),
          el('small', { textContent: `${month} ${y}` })
        ),
        el(
          'div',
          { className: 'who' },
          el('strong', { textContent: v.kind || '🙏' }),
          el('small', {
            textContent: [v.people && tr('vs_people_n', { n: v.people }), v.note].filter(Boolean).join(' · ')
          })
        ),
        del
      );
    })
  );
  $('vs-empty').hidden = visits.length > 0;
}

$('vs-add').addEventListener('click', () => {
  const f = $('vs-form');
  f.reset();
  showErrors(f, {});
  f.elements.date.max = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  f.hidden = false;
  f.elements.date.focus();
});
$('vs-cancel').addEventListener('click', () => ($('vs-form').hidden = true));
$('vs-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const res = validateVisit(Object.fromEntries(new FormData(f)));
  showErrors(f, res.errors);
  if (!res.ok) return;
  visits = sortVisits([...visits, res.value]);
  await saveVisits(visits);
  f.hidden = true;
  renderVisits();
});

/* ---------- Backup & restore ---------- */
$('bk-export').addEventListener('click', async () => {
  const backup = {
    app: 'ttd-sahayak',
    kind: 'backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    booking: await loadBooking(),
    tickets: await loadTickets()
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), {
    href: url,
    download: `ttd-sahayak-backup-${new Date().toISOString().slice(0, 10)}.json`
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});

$('bk-file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  const msg = $('bk-msg');
  msg.style.color = '';
  let backup;
  try {
    backup = JSON.parse(await file.text());
    if (backup?.app !== 'ttd-sahayak') throw new Error('not ours');
  } catch {
    msg.style.color = 'var(--bad)';
    msg.textContent = tr('bk_bad');
    return;
  }
  const res = mergeBackup(data, tickets, backup);
  data = res.booking;
  tickets = res.tickets;
  await saveBooking(data);
  await saveTickets(tickets);
  loadContact();
  renderList();
  renderTickets();
  msg.textContent = tr('bk_done', { p: res.added.pilgrims, t: res.added.tickets, s: res.skipped });
});

// Adds what is new; never overwrites a pilgrim or ticket that is already saved here
function mergeBackup(booking, currentTickets, backup) {
  const out = { contact: { ...booking.contact }, pilgrims: [...booking.pilgrims] };
  const key = (p) => `${p.name.toLowerCase()}|${p.idNumber}`;
  const have = new Set(out.pilgrims.map(key));
  const added = { pilgrims: 0, tickets: 0 };
  let skipped = 0;
  for (const p of backup.booking?.pilgrims ?? []) {
    const v = validatePilgrim({ ...p, id: undefined });
    if (!v.ok) {
      skipped++;
      continue;
    }
    if (have.has(key(v.value))) continue;
    have.add(key(v.value));
    out.pilgrims.push(v.value);
    added.pilgrims++;
  }
  const c = validateContact(backup.booking?.contact ?? {});
  if (c.ok) for (const [k, v] of Object.entries(c.value)) if (v && !out.contact[k]) out.contact[k] = v;
  const tk = [...currentTickets];
  for (const t of backup.tickets ?? []) {
    const v = validateTicket(t);
    if (!v.ok) {
      skipped++;
      continue;
    }
    if (tk.some((x) => x.no === v.value.no)) continue;
    tk.push(v.value);
    added.tickets++;
  }
  return { booking: out, tickets: tk, added, skipped };
}

chrome.storage.onChanged.addListener(async (c, area) => {
  if (area === 'local' && c.tickets) {
    tickets = await loadTickets();
    renderTickets();
    renderVisits();
  }
});

/* ---------- Start ---------- */
const settings = await getSettings();
lang = resolveLang(settings.lang);
document.documentElement.dataset.theme = settings.theme || 'auto';
applyText();
data = await loadBooking();
loadContact();
renderList();
tickets = await loadTickets();
renderTickets();
visits = await loadVisits();
$('vs-note').placeholder = tr('vs_note_ph');
renderVisits();
if (new URLSearchParams(location.search).has('add')) openEditor();
if (location.hash) document.querySelector(location.hash)?.scrollIntoView({ behavior: 'smooth' });
