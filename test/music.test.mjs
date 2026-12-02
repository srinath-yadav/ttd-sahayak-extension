import assert from 'node:assert/strict';
import { LIVE, TRACKS, PLAYER_PAGE, isValidSrc, playerUrl, youtubeUrl, findTrack } from '../src/lib/music.js';

assert.ok(PLAYER_PAGE.startsWith('https://'));
assert.ok(TRACKS.length >= 4 && TRACKS.every((t) => t.key.startsWith('song_') && isValidSrc(t.src)));
assert.ok(isValidSrc(LIVE.src));

// Only YouTube-shaped ids get through (the player page checks the same)
assert.equal(isValidSrc('v:mKJC0NUXNiA'), true);
assert.equal(isValidSrc('list:PLjhrDIztP9pcFuBgYWlU5CSeL_tFl5oTE'), true);
for (const bad of [
  '',
  null,
  'v:short',
  'v:mKJC0NUXNiA&x=1',
  'list:<script>',
  'javascript:alert(1)',
  'https://evil.example'
])
  assert.equal(isValidSrc(bad), false, bad);

assert.equal(playerUrl('live'), `${PLAYER_PAGE}?src=live`);
assert.equal(playerUrl('v:mKJC0NUXNiA'), `${PLAYER_PAGE}?src=v%3AmKJC0NUXNiA`);
assert.equal(playerUrl('nope'), null);

assert.equal(youtubeUrl('live'), 'https://www.youtube.com/channel/UCS2Y83GD-fc7qqgNW5uj41g/live');
assert.equal(youtubeUrl('v:mKJC0NUXNiA'), 'https://www.youtube.com/watch?v=mKJC0NUXNiA');
assert.equal(
  youtubeUrl('list:PLjhrDIztP9pcFuBgYWlU5CSeL_tFl5oTE'),
  'https://www.youtube.com/playlist?list=PLjhrDIztP9pcFuBgYWlU5CSeL_tFl5oTE'
);
assert.equal(youtubeUrl('x'), null);

assert.equal(findTrack('live').key, LIVE.key);
assert.equal(findTrack('v:mKJC0NUXNiA').key, 'song_govinda');
assert.equal(findTrack('v:zzzzzzzzzzz'), null);

// Songs follow the language; English and unknown → Telugu
{
  const { musicFor, CHANNELS } = await import('../src/lib/music.js');
  assert.equal(musicFor('en'), CHANNELS.te);
  assert.equal(musicFor('xx'), CHANNELS.te);
  assert.equal(musicFor('ta').name, 'SVBC2 Tamil');
  for (const [lang, c] of Object.entries(CHANNELS)) {
    assert.ok(isValidSrc(c.live), lang);
    assert.ok(/^UC[A-Za-z0-9_-]{22}$/.test(c.channel), lang);
    assert.ok(c.tracks.length >= 3 && c.tracks.every((t) => isValidSrc(t.src) && t.key.startsWith('song_')), lang);
    assert.ok(findTrack(c.live)); // every live stream can be continued
  }
  assert.equal(findTrack('v:i6KDO79D4WQ').key, 'song_ta_tara');
}
// Changing language while playing switches to that language
{
  const { switchForLang, CHANNELS } = await import('../src/lib/music.js');
  assert.equal(switchForLang('live', 'ta'), CHANNELS.ta.live); // Telugu live → Tamil live
  assert.equal(switchForLang(CHANNELS.ta.live, 'kn'), CHANNELS.kn.live); // Tamil live → Kannada live
  assert.equal(switchForLang(CHANNELS.kn.live, 'en'), 'live'); // → Telugu live
  assert.equal(switchForLang('live', 'hi'), 'live'); // Hindi uses SVBC live: no change
  const suprabhatam = CHANNELS.te.tracks[0].src;
  assert.equal(switchForLang(suprabhatam, 'ta'), suprabhatam); // shared Sanskrit chant keeps playing
  assert.equal(switchForLang('v:S-pe5Ftjm8Q', 'ta'), CHANNELS.ta.tracks[0].src); // Telugu-only song → Tamil first song
  assert.equal(switchForLang('v:i6KDO79D4WQ', 'te'), CHANNELS.te.tracks[0].src); // Tamil song → Telugu first song
  assert.equal(switchForLang(null, 'ta'), null);
}
console.log('music tests passed');
