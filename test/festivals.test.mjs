import assert from 'node:assert/strict';
import { parseFestivalPost, htmlToLines } from '../src/lib/festivals.js';

// Real TTD post text (published 29 Sep 2026)
const oct = parseFestivalPost(
  `Tirumala, 29 September 2026: The following are the details ... during the month of October 2026:
•  October 11: Ankurarpanam for the Srivari Navaratri Brahmotsavams.
•  October 16: Brahmotsava Garuda Seva
•  October 21: Boodattalwar Varsha Thiru Nakshatram.
ISSUED BY THE TTD CHIEF PUBLIC RELATIONS OFFICER
•  అక్టోబర్ 11న శ్రీవారి నవరాత్రి బ్రహ్మోత్సవాలకు అంకురార్పణ.
•  అక్టోబర్ 16న శ్రీవారి బ్రహ్మోత్సవ గరుడ సేవ`,
  '2026-09-29T10:00:00'
);
assert.equal(oct.length, 3);
assert.deepEqual(oct[1], {
  date: '2026-10-16',
  title: 'Brahmotsava Garuda Seva',
  big: true,
  titleTe: 'శ్రీవారి బ్రహ్మోత్సవ గరుడ సేవ'
});
assert.equal(oct[2].big, false); // Varsha Thiru Nakshatram is not a rush day

// A January list published in late December rolls over to the next year
const jan = parseFestivalPost('• January 15: Makara Sankranti\n• January 25: Ratha Sapthami', '2026-12-28T10:00:00');
assert.equal(jan[0].date, '2027-01-15');
assert.equal(jan[1].big, true);

// WordPress HTML: last item must not swallow the footer or the Telugu heading
const html =
  '<p>• October 20: Chakra Snanam.<br />• October 26: Pournami Garuda Seva.<br />ISSUED BY THE TTD CHIEF PUBLIC RELATIONS OFFICER</p><p>అక్టోబర్ నెలలో</p><p>• అక్టోబర్ 26న పౌర్ణమి గరుడ సేవ</p>';
const last = parseFestivalPost(htmlToLines(html), '2026-09-29T10:00:00');
assert.equal(last[1].title, 'Pournami Garuda Seva');
assert.equal(last[1].titleTe, 'పౌర్ణమి గరుడ సేవ');
// Same line, no <br>: still stops at ISSUED BY
assert.equal(
  parseFestivalPost('• October 26: Pournami Garuda Seva. ISSUED BY THE TTD CPRO', '2026-09-29')[0].title,
  'Pournami Garuda Seva'
);

// Telugu date styles used by TTD: "15న", "2వ తేదిన", "19 వ తేదిన"
const nov = parseFestivalPost(
  `• November 2: Commencement of the Tirumala Nambi Utsavam.
• November 15: Ankurarpanam for the annual Srivari Pushpayagam.
• November 19: Yagnavalkya Jayanti.
• నవంబర్ 2వ తేదిన తిరుమల నంబి ఉత్సవారంభం.
• నవంబర్ 15న శ్రీవారి పుష్ప యాగానికి అంకురార్పణ.
• నవంబర్ 19 వ తేదిన యాజ్ఞవల్క్య జయంతి.`,
  '2026-10-27T10:00:00'
);
assert.deepEqual(
  nov.map((e) => e.titleTe),
  ['తిరుమల నంబి ఉత్సవారంభం', 'శ్రీవారి పుష్ప యాగానికి అంకురార్పణ', 'యాజ్ఞవల్క్య జయంతి']
);

console.log('all festival tests passed');

// Festival → Google Calendar (all-day; month/year roll-over)
{
  const { festivalCalendarUrl } = await import('../src/lib/festivals.js');
  const u = new URL(festivalCalendarUrl({ date: '2026-12-31' }, { title: 'Vaikunta Ekadasi', details: 'Heavy rush' }));
  assert.equal(u.searchParams.get('dates'), '20261231/20270101');
  assert.equal(u.searchParams.get('text'), 'Vaikunta Ekadasi');
  assert.equal(u.searchParams.get('location'), 'Tirumala');
  assert.equal(festivalCalendarUrl({ date: 'soon' }, { title: 'x', details: '' }), null);
  console.log('festival calendar tests passed');
}
