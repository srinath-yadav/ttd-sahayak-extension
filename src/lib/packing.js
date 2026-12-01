// What to pack, from today's weather at Tirumala. General travel items only —
// no temple rules here beyond what the Info tab already says (dress code, original ID).

import { COLD_BELOW } from './weather.js';

export const HOT_FROM = 32; // °C — carry water for long queues and travel

const isRain = (code) => {
  const c = Number(code);
  return (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
};

// → [{ key, why? }] ; `why` is 'cold' | 'rain' | 'hot' for weather-driven items
export function packingList(weather) {
  const items = [{ key: 'pk_id' }, { key: 'pk_booking' }, { key: 'pk_dress' }, { key: 'pk_meds' }];
  if (!weather) return items;
  if (weather.min < COLD_BELOW) items.push({ key: 'pk_warm', why: 'cold' });
  if (isRain(weather.code) || isRain(weather.dayCode)) items.push({ key: 'pk_rain', why: 'rain' });
  if (weather.max >= HOT_FROM) items.push({ key: 'pk_water', why: 'hot' });
  return items;
}
