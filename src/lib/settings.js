export const DEFAULT_SETTINGS = {
  dailySummary: true, // one morning summary notification
  crowdAlerts: true,
  maxCompartments: 10, // alert when waiting compartments are at or below this
  minHours: 4, // alert when Sarva Darshan time falls in [minHours, maxHours)
  maxHours: 6,
  pollMinutes: 30,
  updateAlerts: true, // notify when TTD posts a new or changed update
  releaseReminders: true, // remind before a quota opens
  leadMinutes: 15, // how long before release to remind
  bigText: false,
  theme: "auto", // auto | light | dark          // large text mode
  onboarded: false, // first-run welcome screen shown?
  lang: "", // '' = follow browser language; en | te | ta | hi | kn
};

export async function getSettings() {
  const { settings } = await chrome.storage.sync.get("settings");
  return { ...DEFAULT_SETTINGS, ...(settings || {}) };
}

export async function saveSettings(partial) {
  const merged = { ...(await getSettings()), ...partial };
  await chrome.storage.sync.set({ settings: merged });
  return merged;
}
