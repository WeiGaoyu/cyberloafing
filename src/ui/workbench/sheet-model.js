// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
export const MAX_ROWS = 200,
  MAX_COLS = 52;
export function colName(c) {
  let s = '';
  for (let i = c + 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
}
export function address(r, c) {
  return colName(c) + (r + 1);
}
export function coords(s) {
  const m = /^([A-Z]{1,2})([1-9]\d{0,2})$/i.exec(String(s).trim());
  if (!m) return;
  let c = 0;
  for (const ch of m[1].toUpperCase()) c = c * 26 + ch.charCodeAt(0) - 64;
  const r = Number(m[2]);
  return r <= MAX_ROWS && c <= MAX_COLS ? [r - 1, c - 1] : undefined;
}
export function bounds(a, b) {
  return {
    r0: Math.min(a[0], b[0]),
    r1: Math.max(a[0], b[0]),
    c0: Math.min(a[1], b[1]),
    c1: Math.max(a[1], b[1]),
  };
}
function fail(s) {
  throw Error(s);
}
function number(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) fail('#VALUE!');
  return n;
}
function expression(text, resolve, rows, cols) {
  if (text.length > 1024) fail('#LIMIT!');
  const tokens =
    text
      .toUpperCase()
      .match(/\d*\.?\d+(?:E[+-]?\d+)?|[A-Z]+[0-9]*|\s+|./g)
      ?.filter((v) => v.trim()) || [];
  if (tokens.length > 256) fail('#LIMIT!');
  let n = 0,
    depth = 0;
  const peek = () => tokens[n],
    take = (s) => tokens[n] === s && ++n > 0;
  function cell(id) {
    const rc = coords(id);
    if (!rc || rc[0] >= rows || rc[1] >= cols) fail('#REF!');
    return rc;
  }
  function atom() {
    if (++depth > 48) fail('#LIMIT!');
    let value;
    const t = peek();
    if (take('+')) value = atom();
    else if (take('-')) value = -atom();
    else if (take('(')) {
      value = sum();
      if (!take(')')) fail('#VALUE!');
    } else if (take('SUM')) {
      if (!take('(')) fail('#VALUE!');
      value = 0;
      if (peek() !== ')')
        do {
          if (/^[A-Z]+\d+$/.test(peek()) && tokens[n + 1] === ':') {
            const a = cell(tokens[n++]);
            n++;
            const b = cell(tokens[n++]);
            const range = bounds(a, b);
            for (let r = range.r0; r <= range.r1; r++)
              for (let c = range.c0; c <= range.c1; c++) {
                const v = resolve(address(r, c));
                if (v !== '' && Number.isFinite(Number(v))) value += Number(v);
              }
          } else value += sum();
        } while (take(','));
      if (!take(')')) fail('#VALUE!');
    } else if (/^[A-Z]+\d+$/.test(t)) {
      cell(t);
      n++;
      value = number(resolve(t));
    } else if (t !== undefined && /^(?:\d|\.)/.test(t)) {
      n++;
      value = number(t);
    } else fail('#VALUE!');
    if (take('%')) value /= 100;
    depth--;
    return value;
  }
  function product() {
    let v = atom();
    while (peek() === '*' || peek() === '/') {
      const op = tokens[n++],
        b = atom();
      if (op === '/' && b === 0) fail('#DIV/0!');
      v = op === '*' ? v * b : v / b;
    }
    return v;
  }
  function sum() {
    let v = product();
    while (peek() === '+' || peek() === '-') {
      const op = tokens[n++],
        b = product();
      v = op === '+' ? v + b : v - b;
    }
    return v;
  }
  const answer = sum();
  if (n !== tokens.length || !Number.isFinite(answer)) fail('#VALUE!');
  return answer;
}
export function evaluator(model) {
  const cache = new Map(),
    visiting = new Set();
  let budget = 250000;
  function raw(id) {
    if (--budget < 0) fail('#LIMIT!');
    if (cache.has(id)) {
      const entry = cache.get(id);
      if (entry.error) fail(entry.error);
      return entry.value;
    }
    if (visiting.has(id)) fail('#CYCLE!');
    if (visiting.size > 100) fail('#LIMIT!');
    visiting.add(id);
    try {
      const source = model.cells[id]?.v ?? '';
      const value =
        typeof source === 'string' && source.startsWith('=')
          ? expression(source.slice(1), raw, model.rows, model.cols)
          : source;
      cache.set(id, { value });
      return value;
    } catch (e) {
      cache.set(id, { error: e.message });
      throw e;
    } finally {
      visiting.delete(id);
    }
  }
  return (id) => {
    try {
      return raw(id);
    } catch (e) {
      return e.message;
    }
  };
}
export function format(value, cell, lang) {
  if (value === '' || !Number.isFinite(Number(value))) return String(value);
  const style = cell?.format;
  if (style === 'percent')
    return new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 2 }).format(value);
  if (style === 'currency')
    return new Intl.NumberFormat(lang, {
      style: 'currency',
      currency: 'CNY',
      currencyDisplay: 'narrowSymbol',
    }).format(value);
  if (style === 'number')
    return new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  return typeof value === 'number' ? String(Number(value.toPrecision(12))) : String(value);
}
export function writeCell(data, id, props) {
  const cell = { ...data.cells[id], ...props };
  for (const [key, val] of Object.entries(cell))
    if (!val || val === 'general' || val === 'none') delete cell[key];
  if (Object.keys(cell).length) data.cells[id] = cell;
  else delete data.cells[id];
}
export function pasteTSV(data, origin, text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  if (lines.length > 1 && lines.at(-1) === '') lines.pop();
  let bottom = origin[0],
    right = origin[1];
  for (let ri = 0; ri < lines.length && origin[0] + ri < MAX_ROWS; ri++) {
    const row = origin[0] + ri,
      cols = lines[ri].split('\t');
    bottom = row;
    for (let ci = 0; ci < cols.length && origin[1] + ci < MAX_COLS; ci++) {
      const col = origin[1] + ci;
      right = Math.max(right, col);
      writeCell(data, address(row, col), { v: cols[ci].slice(0, 32768) });
    }
  }
  data.rows = Math.max(data.rows, bottom + 1);
  data.cols = Math.max(data.cols, right + 1);
  return [bottom, right];
}
