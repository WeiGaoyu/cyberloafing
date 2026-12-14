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
export function row(...controls) {
  const line = el("div", "wb-command-row");
  line.append(...controls);
  return line;
}
export function stack(...lines) {
  const column = el("div", "wb-stack");
  column.append(...lines);
  return column;
}
const art = {
  save: ["M4 3h13l4 4v14H4z M8 3v7h8V3 M8 21v-7h9v7"],
  undo: ["M9 5 3 11l6 6 M4 11h10q7 0 7 8"],
  redo: ["M15 5l6 6-6 6 M20 11H10q-7 0-7 8"],
  find: ["M16 10a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0", "m15 15 6 6"],
  left: ["M3 5h18M3 10h12M3 15h18M3 20h12"],
  center: ["M3 5h18M6 10h12M3 15h18M6 20h12"],
  right: ["M3 5h18M9 10h12M3 15h18M9 20h12"],
  list: ["M8 5h13M8 12h13M8 19h13", "M3 5h1M3 12h1M3 19h1"],
  number: [
    "M9 5h12M9 12h12M9 19h12",
    "M3 3h1v4M2 10q4-2 2 1l-2 3h3M2 17h3l-2 2q4 2-1 2",
  ],
  slide: ["M3 8v12h18V5H9M7 12h10M7 16h7", "M5 2v7M1.5 5.5h7"],
  remove: ["M3 7v13h18V5H10", "M2 2l6 6M8 2 2 8"],
  text: ["M3 4h18v16H3z", "M7 10V8h10v2M12 8v9M10 17h4"],
  shape: ["M3 3h12v12H3z", "M21 15a6 6 0 1 1-12 0 6 6 0 0 1 12 0"],
  row: ["M3 5h18v14H3zM9 5v14", "M3 10h18v4H3z"],
  column: ["M3 5h18v14H3zM3 12h18", "M10 5h4v14h-4z"],
  date: ["M3 5h18v16H3zM3 10h18M7 3v4M17 3v4", "M7 14h3M14 14h3M7 17h3"],
  clock: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", "M12 7v5l4 2"],
  erase: ["M10 19H6l-4-4 12-12 7 7-9 9zM7 10l7 7", "M10 20h12"],
  sum: ["M19 7V4H5l8 8-8 8h14v-3"],
  palette: ["M3 4h18v16H3zM3 9h18M12 9v11", "M6 12h3M6 15h3M15 15h3"],
  font: ["M3 19 10 4l7 15M6 13h8", "M4 22h16"],
};
export function symbol(name) {
  const ns = "http://www.w3.org/2000/svg";
  const graphic = document.createElementNS(ns, "svg");
  graphic.setAttribute("viewBox", "0 0 24 24");
  graphic.setAttribute("aria-hidden", "true");
  for (const d of art[name]) {
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    graphic.append(path);
  }
  return graphic;
}
export function tool(label, name, run, large = false) {
  const control = button(label, null, run);
  control.replaceChildren(symbol(name));
  if (large) {
    control.classList.add("wb-large");
    control.append(el("span", "", label));
  }
  return control;
}
export function alignTools(tr, apply) {
  const keys = ["alignLeft", "alignCenter", "alignRight"];
  const buttons = ["left", "center", "right"].map((value, i) =>
    tool(tr(keys[i]), value, () => apply(value)),
  );
  return {
    buttons,
    update(value) {
      buttons.forEach((b, i) =>
        setPressed(b, ["left", "center", "right"][i] === value),
      );
    },
  };
}
const fonts = [
  "Microsoft YaHei",
  "SimSun",
  "KaiTi",
  "Arial",
  "Calibri",
  "Georgia",
  "Consolas",
];
const sizes = [
  9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 44, 48, 54, 60, 64, 72,
  80, 96,
];
export function fontStyle(family, size) {
  return {
    fontFamily: fonts.includes(family) ? family : "",
    fontSize: sizes.includes(size) ? size + "pt" : "",
  };
}
export function fontPicker(tr, apply) {
  const cn = tr("font") === "字体";
  const face = select(
    tr("typeface"),
    fonts.map((f, i) => [
      f,
      cn ? (["微软雅黑", "宋体", "楷体"][i] ?? f) : i === 0 ? "YaHei" : f,
    ]),
    fonts[0],
    (value) => apply({ family: value }),
  );
  const size = select(
    tr("typeSize"),
    sizes.map((v) => [v, v]),
    12,
    (v) => apply({ size: Number(v) }),
  );
  const step = (delta) => {
    size.selectedIndex = clamp(size.selectedIndex + delta, 0, sizes.length - 1);
    apply({ size: Number(size.value) });
  };
  const controls = row(
    face,
    size,
    button(tr("larger"), "A⁺", () => step(1)),
    button(tr("smaller"), "A⁻", () => step(-1)),
  );
  controls.classList.add("wb-type");
  return {
    controls,
    update(style = {}) {
      face.value = fonts.includes(style.family) ? style.family : fonts[0];
      size.value = sizes.reduce(
        (best, v) =>
          Math.abs(style.size - v) < Math.abs(style.size - best) ? v : best,
        12,
      );
    },
  };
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
