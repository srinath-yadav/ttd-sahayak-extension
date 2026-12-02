import assert from 'node:assert/strict';
import { actionConfig, OPEN_MODES, POPUP_PAGE } from '../src/lib/openmode.js';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../src/lib/settings.js';
import { STORE_URL, SHARE_URL } from '../src/config.js';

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
