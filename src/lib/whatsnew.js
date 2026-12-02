// "What's new" card in the popup after the extension updates.
// Notes are i18n keys per version; a fresh install sees the welcome screen instead.

export const NOTES = {
  '1.4.1': ['wn_141_1', 'wn_141_2', 'wn_141_3', 'wn_141_4', 'wn_141_5', 'wn_141_6', 'wn_141_7', 'wn_141_8'],
  '1.4.0': ['wn_140_1', 'wn_140_2', 'wn_140_3', 'wn_140_4', 'wn_140_5', 'wn_140_6', 'wn_140_7']
};

export function cmpVersion(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

// Notes newer than what the pilgrim last saw, up to the installed version — newest first
export function notesSince(seen, current, notes = NOTES) {
  if (!seen) return [];
  return Object.keys(notes)
    .filter((v) => cmpVersion(v, seen) > 0 && cmpVersion(v, current) <= 0)
    .sort((a, b) => cmpVersion(b, a))
    .map((v) => ({ version: v, keys: notes[v] }));
}
