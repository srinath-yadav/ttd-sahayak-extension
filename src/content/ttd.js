// TTD Sahayak — helpers on every page of ttdevasthanams.ap.gov.in (read-only: never types, clicks or submits)
//
//  • Login check: remembers whether the TTD header shows "Log Out", for the release-day readiness check.
//  • Ticket wallet: on Booking History, adds "Save to TTD Sahayak" to successful bookings that have a darshan date.
//  • Slot summary: on slot calendars, lists which dates are Available / Filling fast / Not released yet.

(async () => {
  if (window.__ttdSahayakPages) return;
  window.__ttdSahayakPages = true;

  const STR = {
    en: {
      save: '🎫 Save to TTD Sahayak',
      saved: '✓ Saved in TTD Sahayak — we’ll remind you',
      expand: 'Open booking details to save this ticket',
      slots: 'Slot summary',
      available: 'Available',
      fast: 'Filling fast',
      notYet: 'Not released yet',
      full: 'Full',
      none: 'none',
      tapDate: 'Tap a date to find it in the calendar',
      hide: 'Hide',
      show: 'Slots'
    },
    te: {
      save: '🎫 TTD సహాయక్‌లో సేవ్ చేయండి',
      saved: '✓ TTD సహాయక్‌లో సేవ్ అయింది — గుర్తు చేస్తాం',
      expand: 'ఈ టికెట్ సేవ్ చేయడానికి బుకింగ్ వివరాలు తెరవండి',
      slots: 'స్లాట్ల సారాంశం',
      available: 'అందుబాటులో',
      fast: 'వేగంగా నిండుతోంది',
      notYet: 'ఇంకా విడుదల కాలేదు',
      full: 'నిండిపోయింది',
      none: 'లేవు',
      tapDate: 'క్యాలెండర్‌లో చూడటానికి తేదీ నొక్కండి',
      hide: 'దాచు',
      show: 'స్లాట్లు'
    },
    ta: {
      save: '🎫 TTD சகாயக்கில் சேமி',
      saved: '✓ TTD சகாயக்கில் சேமிக்கப்பட்டது — நினைவூட்டுவோம்',
      expand: 'இந்த டிக்கெட்டைச் சேமிக்க முன்பதிவு விவரங்களைத் திறக்கவும்',
      slots: 'ஸ்லாட் சுருக்கம்',
      available: 'கிடைக்கிறது',
      fast: 'வேகமாக நிரம்புகிறது',
      notYet: 'இன்னும் வெளியிடப்படவில்லை',
      full: 'நிரம்பியது',
      none: 'இல்லை',
      tapDate: 'நாட்காட்டியில் காண தேதியைத் தட்டவும்',
      hide: 'மறை',
      show: 'ஸ்லாட்கள்'
    },
    hi: {
      save: '🎫 TTD सहायक में सेव करें',
      saved: '✓ TTD सहायक में सेव — हम याद दिलाएँगे',
      expand: 'यह टिकट सेव करने के लिए बुकिंग विवरण खोलें',
      slots: 'स्लॉट सारांश',
      available: 'उपलब्ध',
      fast: 'तेज़ी से भर रहा',
      notYet: 'अभी जारी नहीं',
      full: 'भर गया',
      none: 'कोई नहीं',
      tapDate: 'कैलेंडर में देखने के लिए तारीख़ दबाएँ',
      hide: 'छिपाएँ',
      show: 'स्लॉट'
    },
    kn: {
      save: '🎫 TTD ಸಹಾಯಕ್‌ನಲ್ಲಿ ಉಳಿಸಿ',
      saved: '✓ TTD ಸಹಾಯಕ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ — ನೆನಪಿಸುತ್ತೇವೆ',
      expand: 'ಈ ಟಿಕೆಟ್ ಉಳಿಸಲು ಬುಕಿಂಗ್ ವಿವರಗಳನ್ನು ತೆರೆಯಿರಿ',
      slots: 'ಸ್ಲಾಟ್ ಸಾರಾಂಶ',
      available: 'ಲಭ್ಯವಿದೆ',
      fast: 'ವೇಗವಾಗಿ ತುಂಬುತ್ತಿದೆ',
      notYet: 'ಇನ್ನೂ ಬಿಡುಗಡೆಯಾಗಿಲ್ಲ',
      full: 'ತುಂಬಿದೆ',
      none: 'ಇಲ್ಲ',
      tapDate: 'ಕ್ಯಾಲೆಂಡರ್‌ನಲ್ಲಿ ನೋಡಲು ದಿನಾಂಕ ಒತ್ತಿ',
      hide: 'ಮರೆಮಾಡಿ',
      show: 'ಸ್ಲಾಟ್‌ಗಳು'
    }
  };
  const { settings } = await chrome.storage.sync.get('settings');
  const want = settings?.lang || (navigator.language || 'en').slice(0, 2);
  const lang = STR[want] ? want : 'en';
  const tr = (k) => STR[lang][k] ?? STR.en[k];

  const { parseBookingCard, addTicket, loadTickets } = await import(chrome.runtime.getURL('src/lib/tickets.js'));

  const FONT = `Inter, system-ui, -apple-system, "Segoe UI", "Noto Sans Telugu", "Nirmala UI", sans-serif`;
  // Innermost elements whose whole text matches (works even when an icon sits inside the label)
  const leaves = (re) =>
    [...document.querySelectorAll('body *')].filter(
      (e) =>
        e.textContent.length < 60 &&
        re.test(e.textContent.trim()) &&
        ![...e.children].some((c) => re.test(c.textContent.trim()))
    );

  /* ---------------- 1. Login check ---------------- */
  let lastLogin = null;
  function checkLogin() {
    const out = leaves(/^log\s*-?\s*out$/i).length > 0;
    const inBtn = leaves(/^(log\s*-?\s*in|sign\s*in)$/i).length > 0;
    const loggedIn = out ? true : inBtn ? false : null;
    if (loggedIn === null || loggedIn === lastLogin) return;
    lastLogin = loggedIn;
    chrome.storage.local.set({ ttdLogin: { loggedIn, at: Date.now() } });
  }
  // Refresh the "seen logged in" time every few minutes while a TTD tab is open
  setInterval(() => {
    lastLogin = null;
    checkLogin();
  }, 5 * 60_000);

  /* ---------------- 2. Ticket wallet on Booking History ---------------- */
  function bookingCards() {
    const cards = new Set();
    for (const label of leaves(/^booking\s*no\.?$/i)) {
      let card = label;
      while (card.parentElement && (card.parentElement.innerText.match(/booking\s*no/gi) || []).length === 1) {
        card = card.parentElement;
      }
      cards.add(card);
    }
    return [...cards];
  }

  async function decorateCards() {
    const saved = new Set((await loadTickets()).map((t) => t.no));
    for (const card of bookingCards()) {
      const b = parseBookingCard(card.innerText);
      let host = card.querySelector(':scope > .ttd-sahayak-save');
      if (!b || b.status !== 'SUCCESS' || (b.at && b.at < Date.now() - 6 * 3600_000)) {
        host?.remove();
        continue;
      }
      if (!host) {
        host = document.createElement('div');
        host.className = 'ttd-sahayak-save';
        host.style.cssText = 'margin:8px 0 4px;';
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = `<style>
          button{font:700 13px ${FONT};padding:8px 14px;border:0;border-radius:999px;cursor:pointer;color:#fff;
            background:linear-gradient(135deg,#e8590c,#b9400a);box-shadow:0 0 0 2px #f6c453}
          button[disabled]{cursor:default;color:#15803d;background:#ecfdf3;box-shadow:0 0 0 1px #86efac}
          span{font:600 12.5px ${FONT};color:#7d7268}</style><button type="button"></button><span></span>`;
        root.querySelector('button').addEventListener('click', async () => {
          const now = parseBookingCard(card.innerText);
          if (!now?.at) return;
          await addTicket({
            no: now.no,
            service: now.service,
            at: now.at,
            place: now.place,
            pilgrims: now.pilgrims,
            addedAt: Date.now()
          });
          decorateCards();
        });
        card.append(host);
      }
      const btn = host.shadowRoot.querySelector('button');
      const hint = host.shadowRoot.querySelector('span');
      if (!b.at) {
        btn.hidden = true;
        hint.textContent = '🎫 ' + tr('expand');
      } else {
        btn.hidden = false;
        hint.textContent = '';
        btn.disabled = saved.has(b.no);
        btn.textContent = saved.has(b.no) ? tr('saved') : tr('save');
      }
    }
  }

  /* ---------------- 3. Slot summary on slot calendars ---------------- */
  const LEGEND = {
    available: /^available$/i,
    fast: /^filling\s*fast$/i,
    notYet: /^quota\s*not\s*released$/i,
    full: /^quota\s*(is\s*)?full$/i,
    na: /^slot\s*not\s*available$/i
  };
  const MONTHS = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december'
  ];
  const rgb = (c) => (c.match(/\d+(\.\d+)?/g) || []).map(Number);
  const solid = (c) => {
    const [r, g, b, a = 1] = rgb(c);
    return a > 0.5 && !(r > 245 && g > 245 && b > 245) ? [r, g, b] : null;
  };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  function legendColors() {
    const out = {};
    for (const [key, re] of Object.entries(LEGEND)) {
      // Prefer the label that sits inside the legend (next to the other legend words), not a seva list's "Available"
      const all = leaves(re);
      const inLegend = (el) => {
        for (let p = el.parentElement, i = 0; p && i < 4; p = p.parentElement, i++) {
          if (/quota\s*not\s*released/i.test(p.textContent) && /filling\s*fast/i.test(p.textContent)) return true;
        }
        return false;
      };
      const label = all.find(inLegend) || all[0];
      for (let p = label?.parentElement, i = 0; p && i < 3 && !out[key]; p = p.parentElement, i++) {
        for (const e of p.querySelectorAll('*')) {
          const c = solid(getComputedStyle(e).backgroundColor);
          if (c) {
            out[key] = c;
            break;
          }
        }
      }
    }
    return out;
  }

  function readCalendar() {
    const legend = legendColors();
    if (Object.keys(legend).length < 3) return null;
    // Month headings like "December 2026" → year for each month
    const years = {};
    for (const h of leaves(/^[A-Za-z]+\s+\d{4}$/)) {
      const [name, y] = h.textContent.trim().split(/\s+/);
      const m = MONTHS.indexOf(name.toLowerCase());
      if (m >= 0) years[m] = +y;
    }
    const dates = [];
    for (const td of document.querySelectorAll('td')) {
      const day = Number(td.innerText.trim());
      if (!day) continue;
      const c = solid(getComputedStyle(td).backgroundColor);
      if (!c) continue;
      let best = null;
      let bestD = 1e9;
      for (const [key, lc] of Object.entries(legend)) {
        const d = dist(c, lc);
        if (d < bestD) [best, bestD] = [key, d];
      }
      if (bestD > 125) continue; // e.g. the purple "selected" date
      // TTD gives each cell an id like "4/11" (day / month counted from 0)
      const idm = td.id.match(/^(\d{1,2})\/(\d{1,2})$/);
      const month = idm ? +idm[2] : null;
      dates.push({ td, day, month, year: month != null ? years[month] : null, status: best });
    }
    return dates.length ? dates : null;
  }

  let slotHost = null;
  let collapsed = false;
  function renderSlots() {
    const dates = readCalendar();
    if (!dates) {
      slotHost?.remove();
      slotHost = null;
      return;
    }
    if (!slotHost?.isConnected) {
      slotHost = document.createElement('div');
      slotHost.id = 'ttd-sahayak-slots';
      slotHost.attachShadow({ mode: 'open' });
      document.documentElement.append(slotHost);
    }
    const root = slotHost.shadowRoot;
    const label = (d) =>
      d.month != null
        ? new Date(Date.UTC(d.year || 2000, d.month, d.day)).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            timeZone: 'UTC'
          })
        : String(d.day);
    const group = (key, color) => {
      const list = dates.filter((d) => d.status === key);
      // Long lists: first 10 dates, then "+N more"
      const chips =
        list
          .slice(0, 10)
          .map((d) => `<button class="chip" data-i="${dates.indexOf(d)}" style="--c:${color}">${label(d)}</button>`)
          .join('') + (list.length > 10 ? `<span class="none">+${list.length - 10}</span>` : '');
      return `<div class="g"><b><i style="background:${color}"></i>${tr(key)} <em>${list.length}</em></b>
        <div class="chips">${list.length ? chips : `<span class="none">${tr('none')}</span>`}</div></div>`;
    };
    const notYet = dates.filter((d) => d.status === 'notYet');
    root.innerHTML = `<style>
      *{box-sizing:border-box;font-family:${FONT}}
      .card{position:fixed;left:18px;bottom:18px;z-index:2147483645;width:330px;max-height:60vh;overflow:auto;
        background:#fffaf3;color:#1d1712;border-radius:16px;box-shadow:0 18px 44px rgba(0,0,0,.25),0 0 0 2px #f6c453}
      .hd{display:flex;align-items:center;gap:8px;padding:10px 14px;color:#fff;border-radius:16px 16px 0 0;position:sticky;top:0;
        background:linear-gradient(135deg,#e8590c,#6e1414)}
      .hd b{flex:1;font-size:14px}
      .hd button,.pill{border:0;border-radius:999px;cursor:pointer;font-weight:700;font-size:12px}
      .hd button{background:rgba(255,255,255,.2);color:#fff;padding:4px 10px}
      .bd{padding:10px 14px 12px;font-size:12.5px}
      .g{margin-bottom:10px}.g b{display:flex;align-items:center;gap:6px;font-size:13px}
      .g i{width:10px;height:10px;border-radius:3px;display:inline-block}
      .g em{font-style:normal;color:#7d7268;font-weight:600}
      .chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
      .chip{border:1px solid color-mix(in srgb,var(--c) 60%,#fff);background:color-mix(in srgb,var(--c) 14%,#fff);
        color:#1d1712;border-radius:8px;padding:3px 8px;font-size:12px;font-weight:700;cursor:pointer}
      .chip:hover{background:color-mix(in srgb,var(--c) 30%,#fff)}
      .none{color:#7d7268}.tip{color:#7d7268;font-size:11.5px;margin:0}
      .range{color:#7d7268;font-size:12px;margin-top:4px}
      .pill{position:fixed;left:18px;bottom:18px;z-index:2147483645;padding:9px 14px;color:#fff;
        background:linear-gradient(135deg,#e8590c,#6e1414);box-shadow:0 0 0 2px #f6c453,0 8px 20px rgba(0,0,0,.25)}
    </style>
    ${
      collapsed
        ? `<button class="pill show">🗓 ${tr('show')}</button>`
        : `<div class="card"><div class="hd"><b>🗓 ${tr('slots')}</b><button class="hide">${tr('hide')}</button></div>
      <div class="bd">${group('available', '#2f9e44')}${group('fast', '#f0a500')}
      <div class="g"><b><i style="background:#0dade8"></i>${tr('notYet')} <em>${notYet.length}</em></b>
        ${notYet.length ? `<div class="range">${label(notYet[0])} – ${label(notYet[notYet.length - 1])}</div>` : ''}</div>
      <p class="tip">${tr('tapDate')}</p></div></div>`
    }`;
    root.querySelector('.hide')?.addEventListener('click', () => {
      collapsed = true;
      renderSlots();
    });
    root.querySelector('.show')?.addEventListener('click', () => {
      collapsed = false;
      renderSlots();
    });
    root.querySelectorAll('.chip').forEach((chip) =>
      chip.addEventListener('click', () => {
        const td = dates[+chip.dataset.i]?.td;
        if (!td) return;
        td.scrollIntoView({ block: 'center', behavior: 'smooth' });
        td.animate(
          [
            { boxShadow: '0 0 0 0 rgba(232,89,12,0)' },
            { boxShadow: '0 0 0 5px rgba(232,89,12,.9)' },
            { boxShadow: '0 0 0 0 rgba(232,89,12,0)' }
          ],
          { duration: 700, iterations: 3 }
        );
      })
    );
  }

  /* ---------------- Run on load and whenever the single-page app changes ---------------- */
  let timer = null;
  let lastSig = '';
  function run() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      checkLogin();
      decorateCards();
      // Only redraw the slot card when the calendar actually changed
      const sig = [...document.querySelectorAll('td')].map((td) => getComputedStyle(td).backgroundColor).join('|');
      if (sig !== lastSig) {
        lastSig = sig;
        renderSlots();
      }
    }, 500);
  }
  run();
  new MutationObserver((muts) => {
    if (muts.every((m) => m.target.closest?.('#ttd-sahayak-slots, .ttd-sahayak-save'))) return;
    run();
  }).observe(document.body, { childList: true, subtree: true });
  chrome.storage.onChanged.addListener((c, area) => area === 'local' && c.tickets && decorateCards());
})();
