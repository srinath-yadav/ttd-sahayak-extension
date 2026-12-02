// Shared loader for the web app's pages: puts an extension page's markup into this page and runs
// its own script, so the phone app always shows the same screens as the extension.
// (bridge.js has already stood in for the chrome.* APIs.)

import { getSettings } from '../src/lib/settings.js';
import { resolveLang, t } from '../src/lib/i18n.js';
import { loadTickets, saveTickets } from '../src/lib/tickets.js';
import { decodeTickets, importCodeFrom } from '../src/lib/transfer.js';

export async function mount({ page, script, bodyClass = '', extras }) {
  const [html, manifest] = await Promise.all([
    fetch(page).then((r) => r.text()),
    fetch('../manifest.json')
      .then((r) => r.json())
      .catch(() => ({}))
  ]);
  window.TTD_SAHAYAK_VERSION = manifest.version || '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, link[rel="stylesheet"]').forEach((el) => el.remove());
  doc
    .querySelectorAll('[src^="../../assets/"]')
    .forEach((el) => el.setAttribute('src', el.getAttribute('src').replace('../../assets/', '../assets/')));
  extras?.(doc);
  document.body.className = `${doc.body.className} web ${bodyClass}`.trim();
  document.body.prepend(...doc.body.childNodes);
  await import(script);
}

// Opened from the extension's "Send to phone" QR code: …/app/#import=… → add those tickets here
export async function importFromLink() {
  const code = importCodeFrom(location.hash);
  if (!code) return 0;
  history.replaceState(null, '', location.pathname + location.search); // don't import twice on reload
  const incoming = decodeTickets(code);
  if (!incoming.length) return 0;
  const lang = resolveLang((await getSettings()).lang);
  if (!confirm(t(lang, 'imp_confirm', { n: incoming.length }))) return 0;
  const mine = await loadTickets();
  const byNo = new Map(mine.map((x) => [x.no, x]));
  for (const tk of incoming) byNo.set(tk.no, { ...byNo.get(tk.no), ...tk, qr: byNo.get(tk.no)?.qr });
  await saveTickets([...byNo.values()]);
  return incoming.length;
}

// The app may already be open when the QR link arrives: then only the #fragment changes
addEventListener('hashchange', async () => {
  if (await importFromLink()) location.reload();
});
