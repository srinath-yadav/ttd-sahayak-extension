// "Listen" card: Sri Venkateswara devotional music from TTD's own SVBC channels, played inside TTD Sahayak.
// The songs follow the pilgrim's language (English → Telugu). Every channel below is linked from
// svbcttd.com (which tirumala.org links to) and featured by the verified "SVBC TTD" channel.
// Every item was checked to play when embedded: the language channels block embedding on most of
// their own videos, so their live streams come from copies on the main channel, and Sanskrit chants
// (Suprabhatam, Vishnu Sahasranamam) fill in for every language.
//
// YouTube refuses embeds on pages without a normal website referrer (extension pages: "Error 153"),
// so the card shows our small player page on GitHub Pages (player/index.html), which embeds YouTube.

export const SVBC_CHANNEL = 'UCS2Y83GD-fc7qqgNW5uj41g';
export const PLAYER_PAGE = 'https://srinath-yadav.github.io/ttd-sahayak-extension/player/';

// Sanskrit — the same for everyone
const SUPRABHATAM = { key: 'song_suprabhatam', src: 'list:PLjhrDIztP9pend-2Lveo5_Y2xPewuBNqx' };
const VISHNU = { key: 'song_vishnu', src: 'v:GR1gpIzIh8E' };
const GOVINDA = { key: 'song_govinda', src: 'v:mKJC0NUXNiA' };

// src: 'live' | 'v:<videoId>' | 'list:<playlistId>' — the same format player/index.html accepts
export const CHANNELS = {
  te: {
    name: 'SVBC',
    channel: SVBC_CHANNEL,
    live: 'live',
    tracks: [
      SUPRABHATAM,
      GOVINDA,
      { key: 'song_annamayya', src: 'list:PLjhrDIztP9pcFuBgYWlU5CSeL_tFl5oTE' },
      VISHNU,
      { key: 'song_govindham', src: 'v:S-pe5Ftjm8Q' }
    ]
  },
  ta: {
    name: 'SVBC2 Tamil',
    channel: 'UCSGrO4L2Pw_ucROZxm9I3Gw',
    live: 'v:tSz7ISBQ92s', // "SVBC2 Tamil Live Streaming", on the main channel (embeddable)
    tracks: [
      { key: 'song_ta_tara', src: 'v:i6KDO79D4WQ' },
      { key: 'song_ta_brahmo', src: 'v:3tYYLRldNX0' },
      { key: 'song_ta_gomatha', src: 'v:W7j9GLtUng4' },
      SUPRABHATAM,
      VISHNU
    ]
  },
  kn: {
    name: 'SVBC3 Kannada',
    channel: 'UCGa1p3XE8IRtpkPXOe0nFdw',
    live: 'v:5BJjUwAhHqc', // "SVBC3 KANNADA Live Streaming", on the main channel (embeddable)
    limited: true, // SVBC3 lets its own songs play only on YouTube
    tracks: [SUPRABHATAM, VISHNU, GOVINDA]
  },
  hi: {
    name: 'SVBC4 Hindi',
    channel: 'UCPGqsgB2RorfZQ8OkcZxbgQ',
    live: 'live', // SVBC4's own stream can't be embedded → main SVBC live
    limited: true,
    tracks: [{ key: 'song_hi_brahmo', src: 'list:PLjhrDIztP9peC8OihnPH4Ri6ONbWwwJ2G' }, SUPRABHATAM, VISHNU, GOVINDA]
  }
};

// What to play for a language (unknown / English → Telugu SVBC)
export const musicFor = (lang) => CHANNELS[lang] ?? CHANNELS.te;
export const channelUrl = (c) => `https://www.youtube.com/channel/${c.channel}`;

// Kept for older callers: the Telugu lists
export const LIVE = { key: 'listen_live', src: 'live' };
export const TRACKS = CHANNELS.te.tracks;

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

// Any item from any language (for "Continue" after switching language), or a channel's live stream
export function findTrack(src) {
  for (const c of Object.values(CHANNELS)) {
    if (c.live === src) return { key: 'listen_live', src, channel: c.name };
    const t = c.tracks.find((x) => x.src === src);
    if (t) return t;
  }
  return null;
}

// The language changed while something plays → what to play now (the same src = keep playing):
// a live stream → the new language's live stream; a song the new language also has → keep it;
// any other song → the new language's first song.
export function switchForLang(src, lang) {
  if (!isValidSrc(src)) return null;
  const to = musicFor(lang);
  const isLive = Object.values(CHANNELS).some((c) => c.live === src);
  if (isLive) return to.live;
  return to.tracks.some((t) => t.src === src) ? src : to.tracks[0].src;
}
