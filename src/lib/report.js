// "Report a problem": a pre-filled email with diagnostics only — app version, language,
// and whether each TTD source / the form helper worked last time. Never pilgrim data.

export const SOURCES = ['crowd', 'updates', 'ssd', 'festivals'];

const ago = (ms) => {
  const m = Math.round(ms / 60_000);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
};

// One line per source, e.g. "updates: FAILED (HTTP 500), 2 h ago"
export function healthLines(health = {}, now = Date.now()) {
  return SOURCES.map((s) => {
    const h = health[s];
    if (!h) return `${s}: not checked yet`;
    return `${s}: ${h.ok ? 'ok' : `FAILED (${String(h.error ?? '').slice(0, 120)})`}, ${ago(now - h.at)}`;
  });
}

export function buildReport({ version, lang, health, fillHealth, browser, now = Date.now() }) {
  const lines = [
    'Describe what went wrong (and on which TTD page):',
    '',
    '',
    '— Diagnostics (no personal details) —',
    `TTD Sahayak ${version} · language ${lang}`,
    `Browser: ${String(browser ?? '').slice(0, 160)}`,
    ...healthLines(health, now)
  ];
  if (fillHealth) {
    lines.push(
      fillHealth.ok
        ? `form helper: ok on ${fillHealth.path}, ${ago(now - fillHealth.at)}`
        : `form helper: COULD NOT READ FORM on ${fillHealth.path} (${fillHealth.inputs} inputs, ${fillHealth.found} recognised), ${ago(now - fillHealth.at)}`
    );
  }
  return { subject: `TTD Sahayak ${version} — problem report`, body: lines.join('\n') };
}
