// "Share trip": one message for family with the plan for a saved ticket.
// No ticket number or names — just what the family needs to know.

const CARRY = ['pk_id', 'pk_booking', 'pk_dress'];

export function tripMessage(ticket, { tr, locale = 'en-IN', link = '' }) {
  if (!ticket?.at) return null;
  const when = new Date(ticket.at).toLocaleString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata'
  });
  const lines = [
    tr('trip_title'),
    `📅 ${when}`,
    `🎟 ${[ticket.service, ticket.pilgrims && tr('dd_people', { n: ticket.pilgrims })].filter(Boolean).join(' · ')}`,
    ticket.place && `📍 ${tr('tk_report_at', { p: ticket.place })}`,
    `✅ ${tr('trip_carry')}: ${CARRY.map((k) => tr(k)).join('; ')}`
  ].filter(Boolean);
  const plain = lines.join('\n');
  return {
    plain,
    text: link ? `${plain}\n\n${tr('trip_via', { link })}` : plain,
    url: link,
    subject: tr('trip_title')
  };
}
