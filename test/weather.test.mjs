import assert from 'node:assert/strict';
import { weatherInfo, normalizeWeather, COLD_BELOW } from '../src/lib/weather.js';

// WMO code mapping
assert.equal(weatherInfo(0).key, 'wx_clear');
assert.equal(weatherInfo(2).key, 'wx_partly');
assert.equal(weatherInfo(3).key, 'wx_cloudy');
assert.equal(weatherInfo(45).key, 'wx_fog');
assert.equal(weatherInfo(63).key, 'wx_rain');
assert.equal(weatherInfo(95).key, 'wx_storm');
assert.ok(weatherInfo(0).icon);

// Normalize rounds and keeps the fields the card needs
const w = normalizeWeather({
  current: { temperature_2m: 19.8, relative_humidity_2m: 84.3, weather_code: 0 },
  daily: { temperature_2m_max: [24.4], temperature_2m_min: [15.9], weather_code: [3] }
});
assert.equal(w.temp, 20);
assert.equal(w.humidity, 84);
assert.equal(w.max, 24);
assert.equal(w.min, 16);
assert.equal(w.code, 0);
assert.equal(w.dayCode, 3); // the day's overall weather, for the packing list
assert.ok(typeof w.at === 'number');

// Missing data → null, not a crash
assert.equal(normalizeWeather({}), null);
assert.equal(normalizeWeather(null), null);

// Cold-morning threshold is sane for a hill shrine
assert.ok(COLD_BELOW >= 15 && COLD_BELOW <= 20);

console.log('all weather tests passed');
