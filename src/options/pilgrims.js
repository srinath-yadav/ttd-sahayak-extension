import { getSettings } from '../lib/settings.js';
import { resolveLang, t } from '../lib/i18n.js';
import { loadBooking, saveBooking, validatePilgrim, validateContact, ageFrom, maskId } from '../lib/pilgrims.js';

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
  for (const k of ['email', 'city', 'state', 'country', 'pincode']) f.elements[k].value = data.contact[k] ?? '';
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
  if (p) for (const k of ['name', 'dob', 'gender', 'idType', 'idNumber']) f.elements[k].value = p[k] ?? '';
  f.hidden = false;
  f.elements.name.focus();
  f.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

$('add').addEventListener('click', () => openEditor());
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

/* ---------- Start ---------- */
const settings = await getSettings();
lang = resolveLang(settings.lang);
document.documentElement.dataset.theme = settings.theme || 'auto';
applyText();
data = await loadBooking();
loadContact();
renderList();
if (new URLSearchParams(location.search).has('add')) openEditor();
