// Share today's crowd status: one link per app, each sending what that app accepts.
// text: the full message (ends with the store link); plain: the same without the link; url: store page

export function shareTargets({ text, plain, url, subject }) {
  const e = encodeURIComponent;
  const targets = [
    { key: 'whatsapp', icon: '🟢', href: `https://wa.me/?text=${e(text)}` },
    { key: 'telegram', icon: '✈️', href: url ? `https://t.me/share/url?url=${e(url)}&text=${e(plain)}` : null },
    { key: 'x', icon: '𝕏', href: `https://x.com/intent/tweet?text=${e(plain)}${url ? `&url=${e(url)}` : ''}` },
    { key: 'facebook', icon: '📘', href: url ? `https://www.facebook.com/sharer/sharer.php?u=${e(url)}` : null },
    { key: 'email', icon: '✉️', href: `mailto:?subject=${e(subject)}&body=${e(text)}` }
  ];
  return targets.filter((t) => t.href); // Telegram & Facebook need a link to share
}
