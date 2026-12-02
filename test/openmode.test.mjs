import assert from 'node:assert/strict';
import { actionConfig, OPEN_MODES, POPUP_PAGE, switchedToPopup } from '../src/lib/openmode.js';
import { DEFAULT_SETTINGS, sanitizeSettings, saveSettingsFrom } from '../src/lib/settings.js';
import { STORE_URL, SHARE_URL } from '../src/config.js';

// An open side panel closes itself only when the choice changes to popup
const ch = (o, n) => ({ settings: { oldValue: o && { openIn: o }, newValue: n && { openIn: n } } });
assert.equal(switchedToPopup(ch('panel', 'popup'), 'sync'), true);
assert.equal(switchedToPopup(ch(undefined, 'popup'), 'sync'), true);
assert.equal(switchedToPopup(ch('popup', 'popup'), 'sync'), false); // other settings saved
assert.equal(switchedToPopup(ch('popup', 'panel'), 'sync'), false);
assert.equal(switchedToPopup(ch('panel', 'popup'), 'local'), false);
assert.equal(switchedToPopup({ tickets: {} }, 'sync'), false);

assert.deepEqual(actionConfig('popup'), { popup: POPUP_PAGE, openPanelOnActionClick: false });
assert.deepEqual(actionConfig('panel'), { popup: '', openPanelOnActionClick: true });
// Chrome without side-panel support always falls back to the popup
assert.deepEqual(actionConfig('panel', false), { popup: POPUP_PAGE, openPanelOnActionClick: false });
// Unknown / missing value → popup
assert.deepEqual(actionConfig(undefined), actionConfig('popup'));

// Default is the side panel; a bad stored value falls back to it
assert.equal(DEFAULT_SETTINGS.openIn, 'panel');
assert.ok(OPEN_MODES.includes(DEFAULT_SETTINGS.openIn));
assert.equal(sanitizeSettings({ openIn: 'window' }).openIn, 'panel');
assert.equal(sanitizeSettings({}).openIn, 'panel');
// Someone who chose the popup keeps it
assert.equal(sanitizeSettings({ openIn: 'popup' }).openIn, 'popup');

// Published: the store link is set (enables "Rate us" and the link in shared messages)
assert.match(
  STORE_URL,
  /^https:\/\/chromewebstore\.google\.com\/detail\/ttd-sahayak\/kjdedlkkjoncpjppkecldbcnjiccbncb$/
);
assert.equal(SHARE_URL, STORE_URL);

console.log('all open-mode / store-link tests passed');

// saveSettingsFrom hands the write to Chrome synchronously (no read first), so it survives the popup closing
{
  const writes = [];
  globalThis.chrome = { storage: { sync: { set: (o) => (writes.push(o), Promise.resolve()) } } };
  const p = saveSettingsFrom({ ...DEFAULT_SETTINGS, openIn: 'popup', lang: 'te' }, { openIn: 'panel' });
  assert.equal(writes.length, 1); // already written before any await
  assert.equal(writes[0].settings.openIn, 'panel');
  assert.equal(writes[0].settings.lang, 'te'); // other settings kept
  assert.equal((await p).openIn, 'panel');
  delete globalThis.chrome;
}
console.log('saveSettingsFrom tests passed');
