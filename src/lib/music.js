// "Listen" card: Sri Venkateswara devotional music from TTD's own SVBC channel, played inside TTD Sahayak.
// SVBC = Sri Venkateswara Bhakthi Channel. tirumala.org links to svbcttd.com, and the YouTube channel
// below ("SVBC TTD", verified) links back to svbcttd.com. Every item was checked to play when embedded.
//
// YouTube refuses embeds on pages without a normal website referrer (extension pages: "Error 153"),
// so the card shows our small player page on GitHub Pages (player/index.html), which embeds YouTube.

export const SVBC_CHANNEL = 'UCS2Y83GD-fc7qqgNW5uj41g';
export const PLAYER_PAGE = 'https://srinath-yadav.github.io/ttd-sahayak-extension/player/';

// src: 'live' | 'v:<videoId>' | 'list:<playlistId>' — the same format player/index.html accepts
export const LIVE = { key: 'listen_live', src: 'live' };
export const TRACKS = [
  { key: 'song_suprabhatam', src: 'list:PLjhrDIztP9pend-2Lveo5_Y2xPewuBNqx' },
  { key: 'song_govinda', src: 'v:mKJC0NUXNiA' },
  { key: 'song_annamayya', src: 'list:PLjhrDIztP9pcFuBgYWlU5CSeL_tFl5oTE' },
  { key: 'song_vishnu', src: 'v:ymoFs_AhaxM' },
  { key: 'song_govindham', src: 'v:S-pe5Ftjm8Q' }
];

const VALID = /^(live|v:[A-Za-z0-9_-]{11}|list:[A-Za-z0-9_-]{10,64})$/;
export const isValidSrc = (src) => VALID.test(String(src ?? ''));

export const playerUrl = (src) => (isValidSrc(src) ? `${PLAYER_PAGE}?src=${encodeURIComponent(src)}` : null);

// "Open on YouTube" for the same item (full screen, comments, etc.)
export function youtubeUrl(src) {
  if (!isValidSrc(src)) return null;
  if (src === 'live') return `https://www.youtube.com/channel/${SVBC_CHANNEL}/live`;
  if (src.startsWith('v:')) return `https://www.youtube.com/watch?v=${src.slice(2)}`;
  return `https://www.youtube.com/playlist?list=${src.slice(5)}`;
}

export const findTrack = (src) => [LIVE, ...TRACKS].find((t) => t.src === src) ?? null;
