// "TTD Fill" for mobile Chrome (no extensions there). The pilgrim's "TTD Fill" bookmark loads this
// file into TTD's own page; it then runs the extension's real form helper (src/content/fill.js) with a
// small stand-in for the extension APIs. Saved pilgrims come from the TTD Sahayak web app through a
// short-lived tab (app/handoff.html) that sends them ONLY to TTD's website and closes itself; they are
// kept in this tab's memory only. Like the extension, it never presses Continue/Pay and never touches
// captcha or OTP.

(() => {
  const BASE = 'https://srinath-yadav.github.io/ttd-sahayak-extension/';
  const APP_ORIGIN = 'https://srinath-yadav.github.io';
  const me = document.currentScript;
  const lang = new URL(me?.src || location.href).searchParams.get('l') || '';

  const toast = (msg) => {
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText =
      'position:fixed;left:12px;right:12px;bottom:16px;z-index:2147483647;padding:12px 14px;border-radius:12px;' +
      'background:#1d1712;color:#fff;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35)';
    document.body.append(t);
    setTimeout(() => t.remove(), 5000);
  };
  const NOT_FORM = {
    en: 'TTD Sahayak: open TTD’s pilgrim details page (after choosing your seva/darshan and slot), then tap “TTD Fill” again.',
    te: 'TTD సహాయక్: TTD యాత్రికుల వివరాల పేజీ తెరవండి (సేవ/దర్శనం, స్లాట్ ఎంచుకున్నాక), తర్వాత మళ్లీ “TTD Fill” నొక్కండి.',
    ta: 'TTD சகாயக்: TTD பக்தர் விவரப் பக்கத்தைத் திறக்கவும் (சேவை/தரிசனம், ஸ்லாட் தேர்ந்தெடுத்த பின்), பிறகு மீண்டும் “TTD Fill” அழுத்தவும்.',
    hi: 'TTD सहायक: TTD का यात्री विवरण पेज खोलें (सेवा/दर्शन और स्लॉट चुनने के बाद), फिर “TTD Fill” दोबारा दबाएँ।',
    kn: 'TTD ಸಹಾಯಕ್: TTD ಯಾತ್ರಿಕರ ವಿವರ ಪುಟ ತೆರೆಯಿರಿ (ಸೇವೆ/ದರ್ಶನ, ಸ್ಲಾಟ್ ಆಯ್ಕೆಮಾಡಿದ ನಂತರ), ನಂತರ ಮತ್ತೆ “TTD Fill” ಒತ್ತಿ.'
  };
  const say = (m) => m[lang] || m[(navigator.language || 'en').slice(0, 2)] || m.en;

  if (!/(^|\.)ttdevasthanams\.ap\.gov\.in$/.test(location.hostname)) {
    toast('TTD Sahayak: open TTD’s website (ttdevasthanams.ap.gov.in) first, then tap “TTD Fill”.');
    return;
  }
  // Already loaded on this page: just open the panel again
  if (window.__ttdSahayakFill) {
    document.getElementById('ttd-sahayak-fill-host')?.shadowRoot?.querySelector('.fab')?.click();
    return;
  }

  // Saved pilgrims, fetched once per page from the web app (kept in memory only)
  let saved = null;
  function fromApp() {
    if (saved) return Promise.resolve(saved);
    return new Promise((resolve) => {
      const onMsg = (e) => {
        if (e.origin !== APP_ORIGIN || e.data?.type !== 'ttds-booking') return;
        removeEventListener('message', onMsg);
        saved = { booking: e.data.booking || null };
        resolve(saved);
      };
      addEventListener('message', onMsg);
      // Opened straight from the tap on "Fill with TTD Sahayak", so Chrome allows it
      window.open(`${BASE}app/handoff.html`, 'ttds-handoff');
      setTimeout(() => resolve(saved || { booking: null }), 30000);
    });
  }
  const memory = {};
  const shim = {
    storage: {
      local: {
        get(keys) {
          const list = [].concat(keys);
          if (list.includes('booking')) return fromApp(); // must start synchronously inside the tap
          return Promise.resolve(Object.fromEntries(list.filter((k) => k in memory).map((k) => [k, memory[k]])));
        },
        set(obj) {
          Object.assign(memory, obj);
          return Promise.resolve();
        }
      },
      sync: { get: () => Promise.resolve({ settings: { lang } }) }
    },
    runtime: {
      getURL: (p) => BASE + p,
      sendMessage(m) {
        if (m?.type === 'open-pilgrims') window.open(`${BASE}app/pilgrims.html`, '_blank');
        return Promise.resolve({});
      }
    }
  };

  Promise.all(['src/lib/form-health.js', 'src/content/fill.js'].map((p) => fetch(BASE + p).then((r) => r.text())))
    .then(([health, fill]) => {
      new Function(health)(); // sets globalThis.TTDSahayakFormHealth
      new Function('chrome', fill)(shim); // the extension's form helper, with the stand-in APIs
      setTimeout(() => {
        if (!document.getElementById('ttd-sahayak-fill-host')) toast(say(NOT_FORM));
      }, 2500);
    })
    .catch(() => toast('TTD Sahayak: could not load — check your internet and tap “TTD Fill” again.'));
})();
