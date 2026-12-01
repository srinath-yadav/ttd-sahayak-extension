import assert from "node:assert/strict";
import { parseBulletin, htmlToText } from "../src/lib/bulletin.js";
import { evaluateCrowd } from "../src/lib/rules.js";
import { DEFAULT_SETTINGS as S } from "../src/lib/settings.js";

const a = parseBulletin(
  htmlToText(
    "<p>Total pilgrims who had darshan on 30.11.2026: 72,521 Tonsures: 23,121 Hundi kanukalu: 4.97 CR Laddu sale&#8230;3.84 Lac Annaprasadam&#8230;1.67 Lac Ashwini Hospital&#8230;2,475 Present Situation on 01-11-2026: Waiting Compartments..17 Approx. Darshan time for Sarvadarshanam (without SSD Tokens)&#8230;6-8 H.</p>",
  ),
);
assert.deepEqual(
  [a.pilgrims, a.tonsures, a.hundiCrore, a.ladduLakh, a.compartments],
  [72521, 23121, 4.97, 3.84, 17],
);
assert.deepEqual(a.darshanHours, { min: 6, max: 8 });
assert.deepEqual(evaluateCrowd(a, S), []);

const b = parseBulletin(
  htmlToText(
    "Total pilgrims who had darshan on 29.11.2026: 87,746 Tonsures: 23,135 Hundi kanukalu: 4.55 CR Laddu sale&#8230;4.28 Lac Present Situation on 30-11-2026: Waiting Compartments..15 Approx. Darshan Time for Sarvadarshanam (with out SSD Tokens)&#8230;08 H.",
  ),
);
assert.deepEqual(b.darshanHours, { min: 8, max: 8 });

const c = parseBulletin(
  "Waiting Compartments..6 Approx. Darshan time for Sarvadarshanam (without SSD Tokens)…4-6 H.",
);
assert.equal(evaluateCrowd(c, S).length, 2);

const d = parseBulletin(
  "Compartments are full and queue line outside up to Silathoranam. Darshan time for Sarvadarshanam (without SSD tokens) 18 H",
);
assert.equal(d.compartmentsFull, true);
assert.deepEqual(evaluateCrowd(d, S), []);
// Real formats seen in Nov 2026 bulletins
const full = parseBulletin(
  "Present Situation on 29-11-2026: Waiting Compartments.. outside line at Silathoranam. Approx. Darshan Time for Sarvadarshanam (with out SSD Tokens)...24 H.",
);
assert.equal(full.compartmentsFull, true);
assert.deepEqual(full.darshanHours, { min: 24, max: 24 });
const full2 = parseBulletin(
  "Waiting Compartments..Outside line at Silathoranam. Approx. Darshan Time for Sarvadarshanam (without SSD Tokens)...18-20 H ",
);
assert.equal(full2.compartmentsFull, true);
assert.deepEqual(full2.darshanHours, { min: 18, max: 20 });
const direct = parseBulletin(
  "Present Situation on 24-11-2026: Waiting Compartments..Present Direct Line. Approx. Darshan Time for Sarvadarshanam (without SSD Tokens)...After 8 AM .... 4 H.",
);
assert.equal(direct.directLine, true);
assert.equal(direct.compartments, 0);
assert.deepEqual(direct.darshanHours, { min: 4, max: 4 });
assert.equal(evaluateCrowd(direct, S).length, 2);

console.log("all parser/rule tests passed", c, evaluateCrowd(c, S));
