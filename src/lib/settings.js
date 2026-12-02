import { hoursRangeError } from './rules.js';

export const DEFAULT_SETTINGS = {
  dailySummary: true, // one morning summary notification
  openIn: 'panel', // toolbar icon opens the side 'panel' (default) or the 'popup' — asked on first run
  weeklySummary: true, // Sunday-evening digest: last week's crowd + next week's releases
  crowdAlerts: true,
  maxCompartments: 10, // alert when waiting compartments are at or below this
  minHours: 4, // alert when Sarva Darshan time falls in [minHours, maxHours)
  maxHours: 6,
  pollMinutes: 30,
  updateAlerts: true, // notify when TTD posts a new or changed update
  releaseReminders: true, // remind before a quota opens
  ssdAlerts: true, // free SSD tokens: started being issued / running out
  leadMinutes: 15, // how long before release to remind
  muteServices: [], // services (see SERVICES in updates.js) the pilgrim doesn't want alerts for
  watchWords: [], // optional: only alert for announcements containing one of these words
  bigText: false,
  theme: 'auto', // auto | light | dark          // large text mode
  onboarded: false, // first-run welcome screen shown?
  lang: '' // '' = follow browser language; en | te | ta | hi | kn
};

// Allowed range for every number box in Settings (whole numbers only)
export const NUMBER_LIMITS = {
  maxCompartments: [0, 40],
  minHours: [0, 48],
  maxHours: [0, 48],
  leadMinutes: [1, 180],
  pollMinutes: [15, 240] // not more often than every 15 min, to go easy on TTD's servers
};

const inRange = (name, v) => {
  const [lo, hi] = NUMBER_LIMITS[name];
  return Number.isInteger(v) && v >= lo && v <= hi;
};

// raw: { field: string typed in the box } → { values, errors: { field: { key, vars } } }
export function validateNumbers(raw) {
  const values = {};
  const errors = {};
  for (const name of Object.keys(NUMBER_LIMITS)) {
    const text = String(raw[name] ?? '').trim();
    const v = text === '' ? NaN : Number(text);
    values[name] = v;
    if (!inRange(name, v)) {
      const [min, max] = NUMBER_LIMITS[name];
      errors[name] = { key: 'err_range', vars: { min, max } };
    }
  }
  if (!errors.minHours && !errors.maxHours && hoursRangeError(values.minHours, values.maxHours)) {
    errors.minHours = errors.maxHours = { key: 'err_hours_order', vars: {} };
  }
  return { values, errors };
}

export async function getSettings() {
  const { settings } = await chrome.storage.sync.get('settings');
  return sanitizeSettings(settings);
}

// Bad saved numbers fall back to the defaults: a reversed hours window (e.g. 41–16) would alert
// on almost every bulletin, and a 1-minute poll would hammer TTD's servers.
export function sanitizeSettings(stored) {
  const s = { ...DEFAULT_SETTINGS, ...(stored || {}) };
  for (const name of Object.keys(NUMBER_LIMITS)) if (!inRange(name, s[name])) s[name] = DEFAULT_SETTINGS[name];
  for (const list of ['muteServices', 'watchWords']) if (!Array.isArray(s[list])) s[list] = [];
  if (!['popup', 'panel'].includes(s.openIn)) s.openIn = DEFAULT_SETTINGS.openIn;
  if (hoursRangeError(s.minHours, s.maxHours)) {
    s.minHours = DEFAULT_SETTINGS.minHours;
    s.maxHours = DEFAULT_SETTINGS.maxHours;
  }
  return s;
}

// Writes straight away from a copy we already hold — no read first, so the write reaches Chrome inside
// the click itself. Needed when the page is about to close: opening the side panel makes Chrome close
// the popup at once, which would cut a read-then-write save in half and lose the choice.
export function saveSettingsFrom(current, partial) {
  const merged = sanitizeSettings({ ...current, ...partial });
  return chrome.storage.sync.set({ settings: merged }).then(() => merged);
}

export async function saveSettings(partial) {
  const merged = { ...(await getSettings()), ...partial };
  await chrome.storage.sync.set({ settings: merged });
  return merged;
}
