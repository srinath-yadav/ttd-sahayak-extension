import assert from 'node:assert/strict';
import { parseBulletin, htmlToText } from '../src/lib/bulletin.js';
import { evaluateCrowd, hoursRangeError } from '../src/lib/rules.js';
import { DEFAULT_SETTINGS as S, sanitizeSettings, validateNumbers } from '../src/lib/settings.js';

const a = parseBulletin(
  htmlToText(
    '<p>Total pilgrims who had darshan on 30.11.2026: 72,521 Tonsures: 23,121 Hundi kanukalu: 4.97 CR Laddu sale&#8230;3.84 Lac Annaprasadam&#8230;1.67 Lac Ashwini Hospital&#8230;2,475 Present Situation on 01-11-2026: Waiting Compartments..17 Approx. Darshan time for Sarvadarshanam (without SSD Tokens)&#8230;6-8 H.</p>'
  )
);
assert.deepEqual([a.pilgrims, a.tonsures, a.hundiCrore, a.ladduLakh, a.compartments], [72521, 23121, 4.97, 3.84, 17]);
assert.deepEqual(a.darshanHours, { min: 6, max: 8 });
assert.deepEqual(evaluateCrowd(a, S), []);

const b = parseBulletin(
  htmlToText(
    'Total pilgrims who had darshan on 29.11.2026: 87,746 Tonsures: 23,135 Hundi kanukalu: 4.55 CR Laddu sale&#8230;4.28 Lac Present Situation on 30-11-2026: Waiting Compartments..15 Approx. Darshan Time for Sarvadarshanam (with out SSD Tokens)&#8230;08 H.'
  )
);
assert.deepEqual(b.darshanHours, { min: 8, max: 8 });

const c = parseBulletin('Waiting Compartments..6 Approx. Darshan time for Sarvadarshanam (without SSD Tokens)…4-6 H.');
assert.equal(evaluateCrowd(c, S).length, 2);

const d = parseBulletin(
  'Compartments are full and queue line outside up to Silathoranam. Darshan time for Sarvadarshanam (without SSD tokens) 18 H'
);
assert.equal(d.compartmentsFull, true);
assert.deepEqual(evaluateCrowd(d, S), []);
// Real formats seen in Nov 2026 bulletins
const full = parseBulletin(
  'Present Situation on 29-11-2026: Waiting Compartments.. outside line at Silathoranam. Approx. Darshan Time for Sarvadarshanam (with out SSD Tokens)...24 H.'
);
assert.equal(full.compartmentsFull, true);
assert.deepEqual(full.darshanHours, { min: 24, max: 24 });
const full2 = parseBulletin(
  'Waiting Compartments..Outside line at Silathoranam. Approx. Darshan Time for Sarvadarshanam (without SSD Tokens)...18-20 H '
);
assert.equal(full2.compartmentsFull, true);
assert.deepEqual(full2.darshanHours, { min: 18, max: 20 });
const direct = parseBulletin(
  'Present Situation on 24-11-2026: Waiting Compartments..Present Direct Line. Approx. Darshan Time for Sarvadarshanam (without SSD Tokens)...After 8 AM .... 4 H.'
);
assert.equal(direct.directLine, true);
assert.equal(direct.compartments, 0);
assert.deepEqual(direct.darshanHours, { min: 4, max: 4 });
assert.equal(evaluateCrowd(direct, S).length, 2);

// Alert window "from – to" must be a real range
assert.equal(hoursRangeError(4, 6), null);
assert.equal(hoursRangeError(0, 48), null);
assert.equal(hoursRangeError(41, 16), 'err_hours_order'); // reported bug: reversed range was accepted
assert.equal(hoursRangeError(6, 6), 'err_hours_order'); // [6, 6) can never match
assert.equal(hoursRangeError(4, 60), 'err_range');
assert.equal(hoursRangeError(-1, 6), 'err_range');
assert.equal(hoursRangeError(4.5, 6), 'err_range');
assert.equal(hoursRangeError(NaN, 6), 'err_range');

// A bad range that was already saved falls back to the default window (it would alert on nearly every day)
const fixed = sanitizeSettings({ minHours: 41, maxHours: 16, maxCompartments: 3 });
assert.equal(fixed.minHours, S.minHours);
assert.equal(fixed.maxHours, S.maxHours);
assert.equal(fixed.maxCompartments, 3); // other settings untouched
assert.deepEqual(evaluateCrowd({ darshanHours: { min: 18, max: 20 } }, fixed), []);
assert.equal(sanitizeSettings({ minHours: 2, maxHours: 10 }).minHours, 2); // a valid custom range is kept
assert.equal(sanitizeSettings(undefined).maxHours, S.maxHours);

// Settings form: every number box is checked, with the error tied to its field
const good = { maxCompartments: '10', minHours: '4', maxHours: '6', leadMinutes: '15', pollMinutes: '30' };
const okForm = validateNumbers(good);
assert.deepEqual(okForm.errors, {});
assert.deepEqual(okForm.values, { maxCompartments: 10, minHours: 4, maxHours: 6, leadMinutes: 15, pollMinutes: 30 });

const reversed = validateNumbers({ ...good, minHours: '41', maxHours: '16' });
assert.equal(reversed.errors.minHours.key, 'err_hours_order');
assert.equal(reversed.errors.maxHours.key, 'err_hours_order');

const badForm = validateNumbers({
  maxCompartments: '50',
  minHours: '',
  maxHours: '6',
  leadMinutes: '0',
  pollMinutes: '5'
});
assert.deepEqual(badForm.errors.maxCompartments, { key: 'err_range', vars: { min: 0, max: 40 } });
assert.equal(badForm.errors.minHours.key, 'err_range'); // empty box is an error, not 0
assert.equal(badForm.errors.maxHours, undefined); // no order error while "from" is itself invalid
assert.deepEqual(badForm.errors.leadMinutes, { key: 'err_range', vars: { min: 1, max: 180 } });
assert.deepEqual(badForm.errors.pollMinutes, { key: 'err_range', vars: { min: 15, max: 240 } });
assert.equal(validateNumbers({ ...good, leadMinutes: '2.5' }).errors.leadMinutes.key, 'err_range');

// Bad saved numbers fall back to defaults (a 1-minute poll would hammer TTD)
const fixedNums = sanitizeSettings({ pollMinutes: 1, leadMinutes: 999, maxCompartments: -3 });
assert.equal(fixedNums.pollMinutes, S.pollMinutes);
assert.equal(fixedNums.leadMinutes, S.leadMinutes);
assert.equal(fixedNums.maxCompartments, S.maxCompartments);

// List settings stay lists even if storage holds something odd
assert.deepEqual(sanitizeSettings({ watchWords: 'kalyan', muteServices: null }).watchWords, []);
assert.deepEqual(sanitizeSettings({ muteServices: null }).muteServices, []);
assert.deepEqual(sanitizeSettings({ watchWords: ['kalyan'] }).watchWords, ['kalyan']);

console.log('all parser/rule tests passed', c, evaluateCrowd(c, S));
