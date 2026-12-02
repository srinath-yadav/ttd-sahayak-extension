// "TTD Fill" for mobile Chrome (no extensions there). The pilgrim's "TTD Fill" bookmark loads this
// file into TTD's own page; it then runs the extension's real form helper (src/content/fill.js) with a
// small stand-in for the extension APIs. Saved pilgrims come from the TTD Sahayak web app through a
// short-lived tab (app/handoff.html) that sends them ONLY to TTD's website and closes itself; they are
// brought in before the slot is chosen and kept in that TTD tab's session storage until it is closed. Like the extension, it never presses Continue/Pay and never touches
// captcha or OTP.

(() => {
  const BASE = 'https://srinath-yadav.github.io/ttd-sahayak-extension/';
  const APP_ORIGIN = 'https://srinath-yadav.github.io';
  const me = document.currentScript;
  const lang = new URL(me?.src || location.href).searchParams.get('l') || '';

  // One message at a time, at the bottom of the screen
  const toast = (msg, { ok = false, ms = 6000, action = null } = {}) => {
    document.getElementById('ttds-toast')?.remove();
    const t = document.createElement('div');
    t.id = 'ttds-toast';
    t.textContent = msg;
    t.style.cssText =
      'position:fixed;left:12px;right:12px;bottom:16px;z-index:2147483647;padding:12px 14px;border-radius:12px;' +
      `background:${ok ? '#1b7a3a' : '#1d1712'};color:#fff;font:600 14px/1.4 system-ui,sans-serif;` +
      'box-shadow:0 8px 24px rgba(0,0,0,.35)';
    if (action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = action[0];
      b.style.cssText =
        'display:block;width:100%;margin-top:10px;padding:12px;border:0;border-radius:10px;background:#e8590c;' +
        'color:#fff;font:700 16px/1.2 system-ui,sans-serif';
      b.onclick = action[1];
      t.append(b);
    }
    document.body.append(t);
    if (ms) setTimeout(() => t.remove(), ms);
  };
  const NOT_FORM = {
    en: 'TTD Sahayak: open TTD’s pilgrim details page (after choosing your seva/darshan and slot), then tap ttdfill again.',
    te: 'TTD సహాయక్: TTD యాత్రికుల వివరాల పేజీ తెరవండి (సేవ/దర్శనం, స్లాట్ ఎంచుకున్నాక), తర్వాత మళ్లీ ttdfill నొక్కండి.',
    ta: 'TTD சகாயக்: TTD பக்தர் விவரப் பக்கத்தைத் திறக்கவும் (சேவை/தரிசனம், ஸ்லாட் தேர்ந்தெடுத்த பின்), பிறகு மீண்டும் ttdfill அழுத்தவும்.',
    hi: 'TTD सहायक: TTD का यात्री विवरण पेज खोलें (सेवा/दर्शन और स्लॉट चुनने के बाद), फिर ttdfill दोबारा दबाएँ।',
    kn: 'TTD ಸಹಾಯಕ್: TTD ಯಾತ್ರಿಕರ ವಿವರ ಪುಟ ತೆರೆಯಿರಿ (ಸೇವೆ/ದರ್ಶನ, ಸ್ಲಾಟ್ ಆಯ್ಕೆಮಾಡಿದ ನಂತರ), ನಂತರ ಮತ್ತೆ ttdfill ಒತ್ತಿ.'
  };
  const say = (m) => m[lang] || m[(navigator.language || 'en').slice(0, 2)] || m.en;

  // Paused: auto-fill didn't work reliably on TTD's real booking flow. Bookmarks already saved on
  // phones only show this note. Set PAUSED = false (and TTD_FILL in app/index.html) to bring it back.
  const PAUSED = true;
  if (PAUSED) {
    toast(
      say({
        en: 'TTD Fill is paused for now. Please use Quick copy in the TTD Sahayak app, or type the details yourself. You can delete the ttdfill bookmark.',
        te: 'TTD Fill ప్రస్తుతం నిలిపివేయబడింది. TTD సహాయక్ యాప్‌లోని క్విక్ కాపీ వాడండి లేదా వివరాలు మీరే టైప్ చేయండి. ttdfill బుక్‌మార్క్‌ను తొలగించవచ్చు.',
        ta: 'TTD Fill தற்போது நிறுத்தப்பட்டுள்ளது. TTD சகாயக் செயலியில் விரைவு நகலைப் பயன்படுத்தவும் அல்லது விவரங்களை நீங்களே தட்டச்சு செய்யவும். ttdfill புக்மார்க்கை நீக்கலாம்.',
        hi: 'TTD Fill अभी रोका गया है। TTD सहायक ऐप में क्विक कॉपी इस्तेमाल करें या विवरण खुद टाइप करें। ttdfill बुकमार्क हटा सकते हैं।',
        kn: 'TTD Fill ಸದ್ಯಕ್ಕೆ ನಿಲ್ಲಿಸಲಾಗಿದೆ. TTD ಸಹಾಯಕ್ ಆ್ಯಪ್‌ನ ಕ್ವಿಕ್ ಕಾಪಿ ಬಳಸಿ ಅಥವಾ ವಿವರಗಳನ್ನು ನೀವೇ ಟೈಪ್ ಮಾಡಿ. ttdfill ಬುಕ್‌ಮಾರ್ಕ್ ಅಳಿಸಬಹುದು.'
      }),
      { ms: 12000 }
    );
    return;
  }

  const WORKS = {
    en: '✓ TTD Fill works! Now open TTD’s pilgrim details page in Chrome and tap ttdfill there.',
    te: '✓ TTD Fill పనిచేస్తోంది! ఇప్పుడు Chrome లో TTD యాత్రికుల వివరాల పేజీ తెరిచి అక్కడ ttdfill నొక్కండి.',
    ta: '✓ TTD Fill வேலை செய்கிறது! இப்போது Chrome-இல் TTD பக்தர் விவரப் பக்கத்தைத் திறந்து அங்கே ttdfill தொடவும்.',
    hi: '✓ TTD Fill काम कर रहा है! अब Chrome में TTD का यात्री विवरण पेज खोलें और वहाँ ttdfill दबाएँ।',
    kn: '✓ TTD Fill ಕೆಲಸ ಮಾಡುತ್ತಿದೆ! ಈಗ Chrome ನಲ್ಲಿ TTD ಯಾತ್ರಿಕರ ವಿವರ ಪುಟ ತೆರೆದು ಅಲ್ಲಿ ttdfill ಒತ್ತಿ.'
  };
  const LOADING = {
    en: 'TTD Sahayak: loading…',
    te: 'TTD సహాయక్: లోడ్ అవుతోంది…',
    ta: 'TTD சகாயக்: ஏற்றுகிறது…',
    hi: 'TTD सहायक: लोड हो रहा है…',
    kn: 'TTD ಸಹಾಯಕ್: ಲೋಡ್ ಆಗುತ್ತಿದೆ…'
  };

  const LOAD = {
    en: 'Step 1: bring your saved pilgrims into this TTD tab. Do it now, BEFORE choosing your slot — a TTD Sahayak tab opens for a second.',
    te: 'దశ 1: మీ యాత్రికుల వివరాలను ఈ TTD ట్యాబ్‌లోకి తెండి. స్లాట్ ఎంచుకునే ముందే ఇప్పుడే చేయండి — TTD సహాయక్ ట్యాబ్ ఒక్క క్షణం తెరుచుకుంటుంది.',
    ta: 'படி 1: உங்கள் பக்தர் விவரங்களை இந்த TTD தாவலுக்குக் கொண்டுவரவும். ஸ்லாட் தேர்வு செய்யும் முன் இப்போதே — TTD சகாயக் தாவல் ஒரு கணம் திறக்கும்.',
    hi: 'चरण 1: अपने सहेजे यात्री इस TTD टैब में लाएँ। स्लॉट चुनने से पहले अभी करें — TTD सहायक टैब एक पल के लिए खुलेगा।',
    kn: 'ಹಂತ 1: ನಿಮ್ಮ ಯಾತ್ರಿಕರ ವಿವರಗಳನ್ನು ಈ TTD ಟ್ಯಾಬ್‌ಗೆ ತನ್ನಿ. ಸ್ಲಾಟ್ ಆಯ್ಕೆಗೆ ಮೊದಲೇ ಈಗಲೇ ಮಾಡಿ — TTD ಸಹಾಯಕ್ ಟ್ಯಾಬ್ ಒಂದು ಕ್ಷಣ ತೆರೆಯುತ್ತದೆ.'
  };
  const LOAD_BTN = {
    en: '📥 Bring my pilgrims',
    te: '📥 నా యాత్రికులను తే',
    ta: '📥 என் பக்தர்களைக் கொண்டுவா',
    hi: '📥 मेरे यात्री लाएँ',
    kn: '📥 ನನ್ನ ಯಾತ್ರಿಕರನ್ನು ತನ್ನಿ'
  };
  const READY = {
    en: '✓ {n} pilgrim(s) ready in this tab. Now choose your darshan/seva and slot. On the pilgrim details page, tap ttdfill again.',
    te: '✓ {n} యాత్రికులు ఈ ట్యాబ్‌లో సిద్ధం. ఇప్పుడు దర్శనం/సేవ, స్లాట్ ఎంచుకోండి. యాత్రికుల వివరాల పేజీలో మళ్లీ ttdfill నొక్కండి.',
    ta: '✓ {n} பக்தர்(கள்) இந்தத் தாவலில் தயார். இப்போது தரிசனம்/சேவை, ஸ்லாட் தேர்வு செய்யவும். பக்தர் விவரப் பக்கத்தில் மீண்டும் ttdfill தொடவும்.',
    hi: '✓ {n} यात्री इस टैब में तैयार। अब दर्शन/सेवा और स्लॉट चुनें। यात्री विवरण पेज पर फिर से ttdfill दबाएँ।',
    kn: '✓ {n} ಯಾತ್ರಿಕರು ಈ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಸಿದ್ಧ. ಈಗ ದರ್ಶನ/ಸೇವೆ, ಸ್ಲಾಟ್ ಆಯ್ಕೆಮಾಡಿ. ಯಾತ್ರಿಕರ ವಿವರ ಪುಟದಲ್ಲಿ ಮತ್ತೆ ttdfill ಒತ್ತಿ.'
  };
  const NONE = {
    en: 'No pilgrims are saved in the TTD Sahayak app on this phone. Add them there (Updates → Quick copy → Add pilgrims), then try again.',
    te: 'ఈ ఫోన్‌లోని TTD సహాయక్ యాప్‌లో యాత్రికులు సేవ్ కాలేదు. ముందు అక్కడ జోడించి (Updates → క్విక్ కాపీ), మళ్లీ ప్రయత్నించండి.',
    ta: 'இந்தத் தொலைபேசியின் TTD சகாயக் செயலியில் பக்தர்கள் சேமிக்கப்படவில்லை. முதலில் அங்கே சேர்த்து (Updates → விரைவு நகல்), மீண்டும் முயலவும்.',
    hi: 'इस फ़ोन के TTD सहायक ऐप में कोई यात्री सहेजा नहीं है। पहले वहाँ जोड़ें (Updates → क्विक कॉपी), फिर दोबारा कोशिश करें।',
    kn: 'ಈ ಫೋನ್‌ನ TTD ಸಹಾಯಕ್ ಆ್ಯಪ್‌ನಲ್ಲಿ ಯಾತ್ರಿಕರು ಉಳಿಸಿಲ್ಲ. ಮೊದಲು ಅಲ್ಲಿ ಸೇರಿಸಿ (Updates → ಕ್ವಿಕ್ ಕಾಪಿ), ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
  };

  if (!/(^|\.)ttdevasthanams\.ap\.gov\.in$/.test(location.hostname)) {
    // The "test it here" step on the TTD Sahayak page, or any other site
    if (location.origin === APP_ORIGIN) toast(say(WORKS), { ok: true, ms: 10000 });
    else toast('TTD Sahayak: open TTD’s website (ttdevasthanams.ap.gov.in) in Chrome first, then tap ttdfill.');
    return;
  }

  // Saved pilgrims. Fetching them opens a TTD Sahayak tab for a second, and leaving the page can make
  // TTD restart the booking — so they are brought in once, before the slot is chosen, and kept in this
  // TTD tab's session storage (on this phone only; gone when the tab is closed).
  const KEY = 'ttds-booking';
  let saved = null;
  try {
    const b = JSON.parse(sessionStorage.getItem(KEY));
    if (b?.pilgrims?.length) saved = { booking: b };
  } catch {
    // storage blocked: keep pilgrims in memory only
  }
  const count = () => saved?.booking?.pilgrims?.length || 0;

  let asking = null;
  function fromApp() {
    if (saved) return Promise.resolve(saved);
    if (asking) return asking;
    asking = new Promise((resolve) => {
      const onMsg = (e) => {
        if (e.origin !== APP_ORIGIN || e.data?.type !== 'ttds-booking') return;
        removeEventListener('message', onMsg);
        const booking = e.data.booking || null;
        if (booking?.pilgrims?.length) {
          saved = { booking };
          try {
            sessionStorage.setItem(KEY, JSON.stringify(booking));
          } catch {
            // storage blocked: keep pilgrims in memory only
          }
        }
        asking = null;
        resolve(saved || { booking });
      };
      addEventListener('message', onMsg);
      // Opened straight from a tap, so Chrome allows it
      window.open(`${BASE}app/handoff.html`, 'ttds-handoff');
      setTimeout(() => {
        asking = null;
        resolve(saved || { booking: null });
      }, 30000);
    });
    return asking;
  }

  const formOpen = () => !!document.getElementById('ttd-sahayak-fill-host');
  function askToLoad() {
    toast(say(LOAD), {
      ms: 0,
      action: [
        say(LOAD_BTN),
        () =>
          fromApp().then(() => {
            if (!count()) return toast(say(NONE), { ms: 10000 });
            if (formOpen()) document.getElementById('ttds-toast')?.remove();
            else toast(say(READY).replace('{n}', count()), { ok: true, ms: 15000 });
          })
      ]
    });
  }
  const afterStart = () => {
    if (!count()) askToLoad();
    else if (formOpen()) document.getElementById('ttds-toast')?.remove();
    else toast(say(READY).replace('{n}', count()), { ok: true, ms: 10000 });
  };

  // Already loaded on this page: open the panel again, or say what to do
  if (window.__ttdSahayakFill) {
    const fab = document.getElementById('ttd-sahayak-fill-host')?.shadowRoot?.querySelector('.fab');
    if (fab && count()) fab.click();
    else if (!count()) askToLoad();
    else toast(say(NOT_FORM));
    return;
  }
  toast(say(LOADING), { ms: 0 });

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
      setTimeout(afterStart, 2500);
    })
    .catch(() => toast('TTD Sahayak: could not load — check your internet and tap ttdfill again.'));
})();
