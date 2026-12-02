// Share today's crowd status: one link per app, each sending what that app accepts.
// text: the full message (ends with the store link); plain: the same without the link; url: store page

export function shareTargets({ text, plain, url, subject }) {
  const e = encodeURIComponent;
  const targets = [
    { key: 'whatsapp', href: `https://wa.me/?text=${e(text)}` },
    { key: 'telegram', href: url ? `https://t.me/share/url?url=${e(url)}&text=${e(plain)}` : null },
    { key: 'x', href: `https://x.com/intent/tweet?text=${e(plain)}${url ? `&url=${e(url)}` : ''}` },
    { key: 'facebook', href: url ? `https://www.facebook.com/sharer/sharer.php?u=${e(url)}` : null },
    { key: 'email', href: `mailto:?subject=${e(subject)}&body=${e(text)}` }
  ];
  return targets.filter((t) => t.href); // Telegram & Facebook need a link to share
}

// Brand logos for the share buttons (24×24, brand colours). Constant markup — never user data.
const circle = (fill) => `<circle cx="12" cy="12" r="12" fill="${fill}"/>`;
export const SHARE_ICONS = {
  whatsapp: `<svg viewBox="0 0 24 24" aria-hidden="true">${circle('#25D366')}<path fill="#fff" d="M12 5.2a6.8 6.8 0 0 0-5.85 10.27L5.2 18.8l3.42-.9A6.8 6.8 0 1 0 12 5.2Zm0 12.36a5.6 5.6 0 0 1-2.86-.78l-.2-.12-2.03.53.54-1.98-.13-.2A5.57 5.57 0 1 1 12 17.56Zm3.06-4.17c-.17-.08-.99-.49-1.14-.54-.15-.06-.27-.08-.38.08-.11.17-.43.54-.53.66-.1.11-.2.12-.36.04a4.57 4.57 0 0 1-2.27-1.98c-.17-.3.17-.28.49-.92.05-.11.03-.21-.02-.29-.04-.08-.38-.91-.52-1.25-.14-.33-.28-.28-.38-.29h-.33a.63.63 0 0 0-.46.21 1.92 1.92 0 0 0-.6 1.43c0 .84.62 1.66.7 1.77.09.11 1.21 1.85 2.94 2.6 1.09.47 1.52.51 2.06.43.33-.05 1-.41 1.15-.81.14-.4.14-.74.1-.81-.05-.08-.16-.12-.33-.2Z"/></svg>`,
  telegram: `<svg viewBox="0 0 24 24" aria-hidden="true">${circle('#229ED9')}<path fill="#fff" d="M5.43 11.87 16.6 7.56c.52-.19.97.12.8.9l-1.9 8.97c-.14.64-.52.8-1.06.5l-2.9-2.15-1.4 1.35c-.16.16-.29.29-.6.29l.21-2.96 5.38-4.86c.24-.2-.05-.32-.36-.12l-6.65 4.19-2.87-.9c-.62-.19-.64-.62.13-.92Z"/></svg>`,
  x: `<svg viewBox="0 0 24 24" aria-hidden="true">${circle('#000')}<path fill="#fff" d="M13.3 11.06 17.96 5.8h-1.1l-4.05 4.57L9.58 5.8H5.85l4.89 6.94-4.89 5.46h1.1l4.28-4.78 3.42 4.78h3.73l-5.08-7.14Zm-1.51 1.69-.5-.68-3.94-5.5h1.7l3.18 4.44.49.69 4.14 5.78h-1.7l-3.37-4.73Z"/></svg>`,
  facebook: `<svg viewBox="0 0 24 24" aria-hidden="true">${circle('#1877F2')}<path fill="#fff" d="M13.4 19.9v-5.6h1.9l.3-2.2h-2.2v-1.4c0-.64.18-1.07 1.1-1.07h1.17V7.66a15.6 15.6 0 0 0-1.7-.09c-1.69 0-2.84 1.03-2.84 2.92v1.62H9.2v2.2h1.93v5.6"/></svg>`,
  email: `<svg viewBox="0 0 24 24" aria-hidden="true">${circle('#e8590c')}<rect x="6" y="8" width="12" height="8.5" rx="1.3" fill="none" stroke="#fff" stroke-width="1.5"/><path d="m6.6 8.8 5.4 4.2 5.4-4.2" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>`
};
