// Weather at Tirumala (hill shrine — cold mornings matter to pilgrims).
// Source: Open-Meteo (free, no API key, CORS-open). Cached ~30 min in chrome.storage.local.

const TIRUMALA = { lat: 13.6833, lon: 79.3474 };
const URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${TIRUMALA.lat}&longitude=${TIRUMALA.lon}` +
  `&current=temperature_2m,relative_humidity_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code` +
  `&timezone=Asia%2FKolkata&forecast_days=1`;
const KEY = 'weather';
const MAX_AGE = 30 * 60_000;

// WMO weather codes → a short condition key (resolved through i18n) and an emoji
export function weatherInfo(code) {
  const c = Number(code);
  if (c === 0) return { key: 'wx_clear', icon: '☀️' };
  if (c <= 2) return { key: 'wx_partly', icon: '🌤️' };
  if (c === 3) return { key: 'wx_cloudy', icon: '☁️' };
  if (c === 45 || c === 48) return { key: 'wx_fog', icon: '🌫️' };
  if (c >= 51 && c <= 57) return { key: 'wx_drizzle', icon: '🌦️' };
  if (c >= 61 && c <= 67) return { key: 'wx_rain', icon: '🌧️' };
  if (c >= 71 && c <= 77) return { key: 'wx_snow', icon: '🌨️' };
  if (c >= 80 && c <= 82) return { key: 'wx_showers', icon: '🌧️' };
  if (c >= 95) return { key: 'wx_storm', icon: '⛈️' };
  return { key: 'wx_cloudy', icon: '☁️' };
}

// Below this, the morning is cold enough to tell pilgrims to carry something warm
export const COLD_BELOW = 18;

export function normalizeWeather(json) {
  const cur = json?.current;
  const day = json?.daily;
  if (!cur || !day) return null;
  return {
    temp: Math.round(cur.temperature_2m),
    humidity: Math.round(cur.relative_humidity_2m),
    code: cur.weather_code,
    dayCode: day.weather_code?.[0],
    max: Math.round(day.temperature_2m_max?.[0]),
    min: Math.round(day.temperature_2m_min?.[0]),
    at: Date.now()
  };
}

export async function fetchWeather() {
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`Weather fetch failed: HTTP ${res.status}`);
  return normalizeWeather(await res.json());
}

// Return cached weather if fresh, otherwise fetch and cache. Never throws — returns null on failure.
export async function getWeather(force = false) {
  try {
    const { [KEY]: cached } = await chrome.storage.local.get(KEY);
    if (!force && cached && Date.now() - cached.at < MAX_AGE) return cached;
    const w = await fetchWeather();
    if (w) await chrome.storage.local.set({ [KEY]: w });
    return w || cached || null;
  } catch {
    const { [KEY]: cached } = await chrome.storage.local.get(KEY);
    return cached || null;
  }
}
