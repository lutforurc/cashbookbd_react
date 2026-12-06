/**
 * npm run date:check
 *
 * Node only, no packages. Asserts the branch Date Format rules in
 * src/components/utils/utils-functions/appDateCore.ts (Node strips the types).
 */

import assert from 'node:assert/strict';
import {
  DATE_FORMATS,
  DEFAULT_DATE_FORMAT,
  dayjsPatternFor,
  formatDateAs,
  normalizeDateFormat,
  pickerPatternFor,
} from '../src/components/utils/utils-functions/appDateCore.ts';

let passed = 0;
const check = (name, fn) => {
  try {
    fn();
    passed += 1;
  } catch (error) {
    console.error(`FAIL ${name}\n${error.message}`);
    process.exitCode = 1;
  }
};

const expected = {
  'dd/mm/yyyy': '02/12/2026',
  'dd/mm/yy': '02/12/26',
  'dd-mm-yyyy': '02-12-2026',
  'dd-mm-yy': '02-12-26',
  'dd.mm.yyyy': '02.12.2026',
  'mm/dd/yyyy': '12/02/2026',
  'yyyy-mm-dd': '2026-12-02',
  'dd MMM yyyy': '02 Dec 2026',
};

check('every format is tested', () => assert.deepEqual(Object.keys(expected).sort(), Object.keys(DATE_FORMATS).sort()));
check('default is what the app always showed', () => assert.equal(DEFAULT_DATE_FORMAT, 'dd/mm/yyyy'));

const inputs = [
  '2026-12-02',
  '2026-12-02 23:45:10',
  '2026-12-02T23:45:10',
  '2026-12-02T23:45:10.000000',
  '02/12/2026',
  '2/12/2026',
  '02/12/26',
  '02-12-2026',
  new Date(2026, 11, 2, 23, 45),
];

for (const [format, want] of Object.entries(expected)) {
  for (const input of inputs) {
    check(`${format} <- ${String(input)}`, () => assert.equal(formatDateAs(input, format), want));
  }
}

check('time is kept when asked', () => {
  assert.equal(formatDateAs('2026-12-02 09:05:00', 'dd/mm/yyyy', { time: true }), '02/12/2026 09:05');
  assert.equal(formatDateAs('2026-12-02T09:05', 'yyyy-mm-dd', { time: true }), '2026-12-02 09:05');
  assert.equal(formatDateAs('2026-12-02', 'dd/mm/yyyy', { time: true }), '02/12/2026');
});

check('server d/m/Y text stays byte-identical on the default', () => {
  for (const text of ['02/12/2026', '31/01/2026', '01/01/2000']) assert.equal(formatDateAs(text, 'dd/mm/yyyy'), text);
  assert.equal(formatDateAs('02/12/2026 09:05', 'dd/mm/yyyy', { time: true }), '02/12/2026 09:05');
  assert.equal(formatDateAs('02/12/2026 09:05', 'yyyy-mm-dd', { time: true }), '2026-12-02 09:05');
  assert.equal(formatDateAs('02/12/2026 09:05', 'dd/mm/yyyy'), '02/12/2026');
  // MySQL '%d/%m/%Y %h:%i%p' is not read, so `formatAppDate(x) || x` keeps it as sent.
  assert.equal(formatDateAs('02/12/2026 09:05PM', 'yyyy-mm-dd'), '');
  assert.equal(formatDateAs('-', 'yyyy-mm-dd'), '');
});

// ProductProfitLoss, LedgerPrint and DocumentPrint show `formatAppDate(x) || x`;
// dayjs('02/12/2026') read month-first and gave 12/02/2026, or Invalid past the 12th.
check('report dates sent as d/m/Y read day-first', () => {
  const show = (value, format = DEFAULT_DATE_FORMAT) => formatDateAs(value, format) || value;
  assert.equal(show('02/12/2026'), '02/12/2026');
  assert.equal(show('25/11/2026'), '25/11/2026');
  assert.equal(show('2026-11-25'), '25/11/2026');
  assert.equal(show('25/11/2026', 'yyyy-mm-dd'), '2026-11-25');
  assert.equal(show('Opening'), 'Opening');
});

check('a zoned instant is shown in the local day', () => {
  const instant = '2026-12-02T10:00:00.000000Z';
  const local = new Date(instant);
  const want = `${String(local.getDate()).padStart(2, '0')}/${String(local.getMonth() + 1).padStart(2, '0')}/${local.getFullYear()}`;
  assert.equal(formatDateAs(instant, 'dd/mm/yyyy'), want);
});

check('empty and unreadable are blank', () => {
  for (const bad of [null, undefined, '', 'abc', '2026-13-01', '32/01/2026', new Date('x'), 'Dec 2026']) {
    assert.equal(formatDateAs(bad, 'dd/mm/yyyy'), '', String(bad));
  }
});

check('unknown setting falls back to the default', () => {
  for (const bad of [undefined, null, false, '', 'dd/mm', 'DD/MM/YYYY', 'toString']) {
    assert.equal(normalizeDateFormat(bad), 'dd/mm/yyyy', String(bad));
  }
  assert.equal(formatDateAs('2026-12-02', 'nonsense'), '02/12/2026');
});

check('picker and dayjs patterns', () => {
  assert.equal(pickerPatternFor('dd/mm/yyyy'), 'dd/MM/yyyy');
  assert.equal(pickerPatternFor('dd-mm-yy'), 'dd-MM-yy');
  assert.equal(pickerPatternFor('mm/dd/yyyy'), 'MM/dd/yyyy');
  assert.equal(pickerPatternFor('yyyy-mm-dd'), 'yyyy-MM-dd');
  assert.equal(pickerPatternFor('dd MMM yyyy'), 'dd MMM yyyy');
  assert.equal(dayjsPatternFor(undefined), 'DD/MM/YYYY');
  assert.equal(dayjsPatternFor('dd MMM yyyy'), 'DD MMM YYYY');
});

console.log(process.exitCode ? `date:check FAILED (${passed} passed)` : `date:check OK (${passed} checks)`);
