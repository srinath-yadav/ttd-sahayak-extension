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

assert.equal(findTrack('live'), LIVE);
assert.equal(findTrack('v:mKJC0NUXNiA').key, 'song_govinda');
assert.equal(findTrack('v:zzzzzzzzzzz'), null);

console.log('music tests passed');
