import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Chrome's own limits for what the store and chrome://extensions show
const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));
const locales = readdirSync('_locales');
assert.deepEqual(locales.sort(), ['en', 'hi', 'kn', 'ta', 'te']);
assert.equal(manifest.default_locale, 'en');

const used = JSON.stringify(manifest)
  .match(/__MSG_(\w+)__/g)
  .map((m) => m.slice(6, -2));
for (const loc of locales) {
  const msgs = JSON.parse(readFileSync(`_locales/${loc}/messages.json`, 'utf8'));
  for (const key of used) assert.ok(msgs[key]?.message, `${loc}: ${key} missing`);
  const name = msgs.extName.message;
  const desc = msgs.extDesc.message;
  assert.ok(name.length <= 75, `${loc} name ${name.length} > 75`);
  assert.ok(msgs.extShortName.message.length <= 12, `${loc} short name too long`);
  assert.ok(desc.length <= 132, `${loc} description ${desc.length} > 132`);
  // Searchable everywhere: the Latin brand + "TTD" stay in every language
  assert.match(name, /^TTD Sahayak – /, loc);
  assert.match(desc, /TTD/, loc);
}

// The store zip must ship the translations
assert.match(JSON.parse(readFileSync('package.json', 'utf8')).scripts.zip, / _locales /);

console.log('all locale / manifest-limit tests passed');
