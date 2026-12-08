// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ROWS,
  MAX_COLS,
  coords,
  address,
  evaluator,
  pasteTSV,
  format,
  writeCell,
} from '../../src/ui/workbench/sheet-model.js';
import { History, Draft, findFrom } from '../../src/ui/workbench/shared.js';
import { localeKeys, translate } from '../../src/ui/workbench/words.js';
const sheet = () => ({ rows: 12, cols: 10, cells: {} });
function input(s, map) {
  for (const [k, v] of Object.entries(map)) writeCell(s, k, { v });
}
test('formula precedence, unary operators, references, SUM and format', () => {
  const s = sheet();
  input(s, { A1: '10', A2: 'blue', A3: '5', B1: '=SUM(A1:A3, 1+2)*2', B2: '=-(B1-3)/3+20%', B3: '1' });
  const ev = evaluator(s);
  assert.equal(ev('B1'), 36);
  assert.equal(ev('B2'), -10.8);
  assert.equal(format(0.125, { format: 'percent' }, 'en-US'), '12.5%');
  assert.equal(format('001', {}, 'en-US'), '001');
});
test('cycles propagate through a range and invalid expressions never execute', () => {
  const s = sheet();
  input(s, {
    A1: '=SUM(B1:C1)',
    B1: '=A1',
    D1: '=1/0',
    E1: '=Z99',
    F1: '=fetch("x")',
    G1: '=1 2',
    H1: '=((((1))))',
  });
  const ev = evaluator(s);
  for (const x of ['A1', 'B1']) assert.equal(ev(x), '#CYCLE!');
  assert.equal(ev('D1'), '#DIV/0!');
  assert.equal(ev('E1'), '#REF!');
  assert.equal(ev('F1'), '#VALUE!');
  assert.equal(ev('G1'), '#VALUE!');
  assert.equal(ev('H1'), 1);
});
test('bounded dependencies and ranged paste preserve zero values', () => {
  const s = sheet();
  s.rows = MAX_ROWS;
  s.cols = MAX_COLS;
  input(s, { A1: '=' + '('.repeat(120) + '1' + ')'.repeat(120) });
  assert.equal(evaluator(s)('A1'), '#LIMIT!');
  assert.deepEqual(pasteTSV(s, [199, 51], '0\t2\n3\t4'), [199, 51]);
  assert.equal(s.cells.AZ200.v, '0');
  assert.deepEqual(coords('AZ200'), [199, 51]);
  for (const val of ['BA1', 'C0', 'A201', '__proto__']) assert.equal(coords(val), undefined);
  for (let c = 0; c < 52; c++) assert.deepEqual(coords(address(123, c)), [123, c]);
});
test('paste expands the grid and formula dependencies reflect new values', () => {
  const s = sheet();
  const p = pasteTSV(s, [11, 9], '10\t2\r\n3\t=J12+J13\r\n');
  assert.deepEqual(p, [12, 10]);
  assert.equal(s.rows, 13);
  assert.equal(s.cols, 11);
  assert.equal(evaluator(s)('K13'), 13);
});
test('undo / redo restores prior edits and discards future after a new edit', () => {
  let s = { value: 1 };
  const history = new History(
    () => s,
    (x) => (s = x),
  );
  history.before();
  s.value = 2;
  history.before();
  s.value = 3;
  history.travel(true);
  assert.equal(s.value, 2);
  history.travel(false);
  assert.equal(s.value, 3);
  history.travel(true);
  history.before();
  s.value = 8;
  assert.equal(history.travel(false), false);
});
test('draft flush is synchronous, failed writes retain latest draft', () => {
  const values = new Map(),
    statuses = [],
    messages = [];
  let allow = false;
  const storage = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => {
      if (!allow) throw Error('quota');
      values.set(k, v);
    },
  };
  const make = () =>
    new Draft(
      storage,
      'sheet',
      (s) => statuses.push(s),
      (s) => messages.push(s),
      (s) => s,
    );
  const draft = make();
  draft.load(() => ({ x: 1 }));
  draft.change({ x: 3 });
  assert.equal(draft.flush(), false);
  assert.equal(statuses.at(-1), 'unsaved');
  assert.equal(messages.at(-1), 'storageError');
  const reopened = make();
  assert.deepEqual(
    reopened.load(() => ({})),
    { x: 3 },
  );
  allow = true;
  assert.equal(reopened.flush(), true);
  assert.deepEqual(JSON.parse(values.get('workbench.v1.sheet')).data, { x: 3 });
});
test('unknown draft versions are backed up before replacing and changes debounce', async () => {
  const values = new Map([['workbench.v1.code', '{"version":99,"data":{}}']]);
  const storage = { getItem: (k) => values.get(k), setItem: (k, v) => values.set(k, v) };
  const d = new Draft(
    storage,
    'code',
    () => {},
    () => {},
    (s) => s,
  );
  assert.deepEqual(
    d.load(() => ({ fresh: true })),
    { fresh: true },
  );
  assert.ok([...values.keys()].some((k) => k.includes('.backup.')));
  d.change({ x: 1 });
  d.change({ x: 2 });
  await new Promise((r) => setTimeout(r, 250));
  assert.equal(JSON.parse(values.get('workbench.v1.code')).data.x, 2);
});
test('both locales and literal search support punctuation and backward wrapping', () => {
  for (const [key, v] of Object.entries(localeKeys))
    for (const lang of ['zh-CN', 'en-US']) assert.ok(translate(lang)(key) && v.length === 2, key);
  assert.deepEqual(findFrom('a.b + a.B', 'a.b', 1), { from: 6, to: 9 });
  assert.deepEqual(findFrom('1{} 2{}', '{}', 0, true), { from: 5, to: 7 });
  assert.equal(findFrom('abc', '.', 0), null);
});
