// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
export function el(tag, cls, value) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (value !== undefined) node.textContent = value;
  return node;
}
export function button(label, glyph, fn) {
  const b = el("button", "wb-button", glyph || label);
  b.type = "button";
  b.title = label;
  b.setAttribute("aria-label", label);
  b.addEventListener("click", fn);
  return b;
}
export function select(label, entries, value, fn) {
  const s = el("select", "wb-select");
  s.setAttribute("aria-label", label);
  s.title = label;
  for (const [key, caption] of entries) {
    const o = el("option", "", caption);
    o.value = key;
    s.add(o);
  }
  s.value = value;
  s.addEventListener("change", () => fn(s.value));
  return s;
}
export function input(label, type = "text") {
  const i = el("input", "wb-input");
  i.type = type;
  i.setAttribute("aria-label", label);
  i.placeholder = label;
  return i;
}
export function ribbonGroup(label, ...controls) {
  const group = el("div", "wb-group");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  const row = el("div", "wb-group-row");
  row.append(...controls);
  group.append(row, el("small", "wb-group-label", label));
  return group;
}
export function separator() {
  const s = el("span", "wb-divider");
  s.setAttribute("aria-hidden", "true");
  return s;
}
export function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}
const pending = new WeakMap();
export class Draft {
  constructor(storage, kind, status, notify, tr) {
    this.storage = storage;
    this.key = "workbench.v1." + kind;
    this.status = status;
    this.notify = notify;
    this.tr = tr;
    if (!pending.has(storage)) pending.set(storage, new Map());
    this.recovery = pending.get(storage);
    this.dirty = false;
    this.value = null;
    this.timer = 0;
    this.originalRaw = null;
  }
  load(initial) {
    if (this.recovery.has(this.key)) {
      this.value = this.recovery.get(this.key);
      this.dirty = true;
      return this.value;
    }
    try {
      this.originalRaw = this.storage.getItem(this.key);
      if (this.originalRaw != null) {
        const v = JSON.parse(this.originalRaw);
        if (v?.version !== 1 || !v.data || typeof v.data !== "object")
          throw Error("schema");
        this.value = v.data;
        return this.value;
      }
    } catch {
      this.backup();
    }
    this.value = initial();
    return this.value;
  }
  backup() {
    try {
      if (this.originalRaw !== null) {
        this.storage.setItem(
          this.key + ".backup." + Date.now(),
          this.originalRaw,
        );
        this.originalRaw = null;
        this.notify(this.tr("recovered"));
      }
    } catch {
      this.protect = true;
      this.notify(this.tr("storageError"));
    }
  }
  change(value) {
    this.value = value;
    this.dirty = true;
    this.recovery.set(this.key, value);
    this.status("saving");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 180);
  }
  flush() {
    clearTimeout(this.timer);
    if (!this.dirty) return true;
    try {
      if (this.protect) throw Error("backup");
      this.storage.setItem(
        this.key,
        JSON.stringify({ version: 1, data: this.value }),
      );
      this.dirty = false;
      this.notified = false;
      this.recovery.delete(this.key);
      this.status("saved");
      return true;
    } catch {
      this.status("unsaved");
      if (!this.notified) {
        this.notify(this.tr("storageError"));
        this.notified = true;
      }
      return false;
    }
  }
}
export class History {
  constructor(snapshot, restore) {
    this.snapshot = snapshot;
    this.restore = restore;
    this.past = [];
    this.future = [];
    this.group = null;
    this.stamp = 0;
  }
  before(group = null) {
    const now = Date.now();
    if (group && this.group === group && now - this.stamp < 900) {
      this.stamp = now;
      return;
    }
    const entry = JSON.stringify(this.snapshot());
    if (entry !== this.past.at(-1)) this.past.push(entry);
    while (
      this.past.length > 40 ||
      (this.past.length > 1 &&
        this.past.reduce((n, s) => n + s.length, 0) > 1500000)
    )
      this.past.shift();
    this.future = [];
    this.group = group;
    this.stamp = now;
  }
  travel(back) {
    const from = back ? this.past : this.future,
      to = back ? this.future : this.past;
    if (!from.length) return false;
    this.group = null;
    to.push(JSON.stringify(this.snapshot()));
    this.restore(JSON.parse(from.pop()));
    return true;
  }
}
export function hotkey(e, key) {
  return (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === key;
}
export function setPressed(b, active) {
  b.setAttribute("aria-pressed", String(!!active));
}
export function findFrom(text, query, start, reverse = false) {
  if (!query) return null;
  const escaped = query.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g, "\\$&");
  const matches = Array.from(text.matchAll(new RegExp(escaped, "giu")));
  const match = reverse
    ? (matches.filter((m) => m.index + m[0].length <= start).at(-1) ??
      matches.at(-1))
    : (matches.find((m) => m.index >= start) ?? matches[0]);
  return match
    ? { from: match.index, to: match.index + match[0].length }
    : null;
}
export function searchBar(tr, withReplace, callbacks) {
  const row = el("div", "wb-search");
  row.hidden = true;
  const q = input(tr("searchText")),
    r = input(tr("replacement")),
    result = el("span", "wb-find-result");
  result.setAttribute("role", "status");
  const run = (rev) => {
    result.textContent = callbacks.next(q.value, rev) ? "" : tr("noMatch");
  };
  const close = () => {
    row.hidden = true;
    callbacks.focus();
  };
  row.append(
    q,
    button(tr("previous"), "↑", () => run(true)),
    button(tr("next"), "↓", () => run(false)),
  );
  if (withReplace)
    row.append(
      r,
      button(tr("replace"), null, () => callbacks.replace(q.value, r.value)),
      button(tr("replaceAll"), null, () =>
        callbacks.replaceAll(q.value, r.value),
      ),
    );
  row.append(result, button(tr("close"), "×", close));
  row.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      run(e.shiftKey);
    }
  });
  return {
    row,
    open() {
      row.hidden = false;
      q.focus();
      q.select();
    },
    close,
  };
}
