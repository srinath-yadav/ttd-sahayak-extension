// TTD Sahayak mobile web app — a stand-in for the Chrome extension APIs, so the extension's own
// popup (src/popup/popup.html + popup.js) runs unchanged on any phone browser.
//  • chrome.storage.local / sync  → this browser's localStorage
//  • "refresh-*" messages         → the data feed that GitHub Actions builds every 30 minutes
//    (.github/workflows/data-feed.yml; phone browsers can't read TTD's sites directly)
//  • opening links                → a new browser tab
// Extension-only parts (alerts, booking helper, side panel) are hidden by app.css.

(() => {
  const FEED = 'https://raw.githubusercontent.com/srinath-yadav/ttd-sahayak-extension/feed/data.json';
  const listeners = [];

  const area = (name) => {
    const key = `ttd-sahayak:${name}`;
    const load = () => {
      try {
        return JSON.parse(localStorage.getItem(key)) || {};
      } catch {
        return {};
      }
    };
    return {
      async get(keys) {
        const all = load();
        if (keys == null) return all;
        const defaults = keys && typeof keys === 'object' && !Array.isArray(keys) ? keys : {};
        const list = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
        return Object.fromEntries(
          list.filter((k) => k in all || k in defaults).map((k) => [k, k in all ? all[k] : defaults[k]])
        );
      },
      async set(obj) {
        const all = load();
        const changes = {};
        for (const [k, v] of Object.entries(obj)) {
          changes[k] = { oldValue: all[k], newValue: v };
          all[k] = v;
        }
        try {
          localStorage.setItem(key, JSON.stringify(all));
        } catch {
          /* storage full or blocked (private mode): keep working without saving */
        }
        setTimeout(() => listeners.forEach((f) => f(changes, name)));
      },
      async remove(keys) {
        const all = load();
        for (const k of [].concat(keys)) delete all[k];
        localStorage.setItem(key, JSON.stringify(all));
      }
    };
  };
  const local = area('local');

  // One feed request at a time; reuse it for 5 minutes (the feed itself updates every 30)
  let feedReq = null;
  let feedAt = 0;
  function feed(force = false) {
    if (!feedReq || force || Date.now() - feedAt > 5 * 60_000) {
      feedAt = Date.now();
      feedReq = fetch(force ? `${FEED}?t=${Date.now()}` : FEED, { cache: force ? 'no-store' : 'default' }).then((r) => {
        if (!r.ok) throw new Error(`feed HTTP ${r.status}`);
        return r.json();
      });
      feedReq.catch(() => (feedReq = null));
    }
    return feedReq;
  }

  const open = (url) => url && window.open(url, '_blank', 'noopener');
  const replies = {
    async 'refresh-crowd'(msg) {
      const f = await feed(msg.force);
      await local.set({ bulletin: f.bulletin, history: f.history, checkedAt: f.sources?.crowd?.at ?? f.generatedAt });
      return { ok: !!f.bulletin, bulletin: f.bulletin, history: f.history ?? [] };
    },
    async 'refresh-updates'() {
      const f = await feed();
      await local.set({ updates: f.updates ?? [] });
      return { ok: true, updates: f.updates ?? [] };
    },
    async 'refresh-ssd'() {
      const f = await feed();
      await local.set({ ssd: f.ssd ?? null });
      return { ok: true, ssd: f.ssd ?? null };
    },
    async 'refresh-festivals'() {
      const f = await feed();
      await local.set({ festivals: f.festivals ?? [] });
      return { ok: true, festivals: f.festivals ?? [] };
    },
    async 'open-tickets'() {
      location.href = 'tickets.html'; // the phone's own Tickets page
      return { ok: true };
    },
    async 'open-ttd'(msg) {
      open(msg.url);
      return { ok: true };
    }
  };

  window.chrome = {
    storage: { local, sync: area('sync'), onChanged: { addListener: (f) => listeners.push(f) } },
    runtime: {
      async sendMessage(msg) {
        try {
          return (await replies[msg?.type]?.(msg)) ?? { ok: true };
        } catch (e) {
          return { ok: false, error: String(e) };
        }
      },
      getManifest: () => ({ version: window.TTD_SAHAYAK_VERSION || '' }),
      getURL: (p) => new URL(`../${p}`, location.href).href,
      openOptionsPage() {
        location.href = 'pilgrims.html'; // the phone's own Pilgrims page (for Quick copy)
      },
      onMessage: { addListener() {} }
    },
    extension: { getViews: () => [] }, // not a toolbar popup: full-width layout, nothing to close
    windows: { getCurrent: async () => ({ id: 0 }) },
    tabs: { create: async ({ url }) => open(url) }
  };
})();
