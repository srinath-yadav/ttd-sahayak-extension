import assert from 'node:assert/strict';
import { shareTargets, SHARE_ICONS } from '../src/lib/share.js';

const url = 'https://chromewebstore.google.com/detail/ttd-sahayak/kjdedlkkjoncpjppkecldbcnjiccbncb';
const plain = 'Tirumala today\nSarva Darshan: 4–6 hours\n6 compartments';
const text = `${plain}\nVia TTD Sahayak: ${url}`;
const t = shareTargets({ text, plain, url, subject: 'Tirumala today' });
const by = Object.fromEntries(t.map((x) => [x.key, new URL(x.href)]));

assert.deepEqual(
  t.map((x) => x.key),
  ['whatsapp', 'telegram', 'x', 'facebook', 'email']
);
// WhatsApp and email carry the full message (with the link)
assert.equal(by.whatsapp.searchParams.get('text'), text);
assert.equal(by.email.protocol, 'mailto:');
assert.match(decodeURIComponent(by.email.href), /Via TTD Sahayak/);
// Telegram and X take the link separately, so the text has no duplicate link
assert.equal(by.telegram.searchParams.get('url'), url);
assert.equal(by.telegram.searchParams.get('text'), plain);
assert.equal(by.x.searchParams.get('url'), url);
assert.equal(by.x.searchParams.get('text'), plain);
// Facebook shares only the page link
assert.equal(by.facebook.searchParams.get('u'), url);
// Telugu text survives encoding
const te = shareTargets({ text: 'ఈరోజు తిరుమల', plain: 'ఈరోజు తిరుమల', url, subject: 'x' });
assert.equal(new URL(te[0].href).searchParams.get('text'), 'ఈరోజు తిరుమల');
// Without a store link, apps that need one are left out
assert.deepEqual(
  shareTargets({ text: plain, plain, url: '', subject: 's' }).map((x) => x.key),
  ['whatsapp', 'x', 'email']
);

// Every share option has a brand logo (an SVG), and the logos carry no user data
for (const t of shareTargets({ text, plain, url, subject: 's' })) {
  assert.match(SHARE_ICONS[t.key], /^<svg viewBox="0 0 24 24" aria-hidden="true">/, t.key);
  assert.doesNotMatch(SHARE_ICONS[t.key], /<script|on\w+=/i, t.key);
}

console.log('all share tests passed');
