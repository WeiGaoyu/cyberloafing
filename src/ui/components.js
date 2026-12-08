// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key === "class") node.className = value;
    else if (key === "checked" || key === "value" || key === "disabled")
      node[key] = value;
    else node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of children.flat(Infinity))
    if (child !== undefined && child !== null) node.append(child);
  return node;
}
const paths = {
  content: "M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z",
  chevron: "m7 10 5 5 5-5",
  right: "m9 6 6 6-6 6",
  close: "m6 6 12 12 M18 6 6 18",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 11v6 M12 7h.01",
  folder: "M3 6h7l2 2h9v12H3z",
  license: "M6 3h10l3 3v15H6z M9 10h7 M9 14h7",
  update: "M20 11a8 8 0 1 0-2 6 M20 4v6h-6",
  download: "M12 3v12m-5-5 5 5 5-5 M4 16v4h16v-4",
  document: "M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 15h8 M8 18h5",
  sheet: "M3 4h18v16H3z M3 9h18 M3 14h18 M9 4v16 M15 9v11",
  slides: "M3 4h18v13H3z M12 17v4 M8 21l4-3 4 3",
  code: "m8 7-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16",
  home: "M3 10 12 3l9 7v10h-6v-7H9v7H3z",
  web: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M3 12h18 M12 3c5 5 5 13 0 18-5-5-5-13 0-18z",
  novel:
    "M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1z M12 6v14",
  comic: "M4 3h16v18H4z M4 11h7V3 M11 11h9 M13 12v9",
  workbench: "M3 7h18v14H3z M8 7V4h8v3 M3 12h18 M10 12v2h4v-2",
  settings: "M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6",
  hide: "M3 3l18 18 M10 5c5-1 9 3 12 7l-3 3 M5 7l-4 5c3 4 7 7 11 7 2 0 3 0 5-1",
  back: "M15 5l-7 7 7 7",
  forward: "M9 5l7 7-7 7",
  reload: "M20 11a8 8 0 1 0-1 6 M20 3v7h-7",
  more: "M4 12h2 M11 12h2 M18 12h2",
  go: "M4 12h15 M14 6l6 6-6 6",
  restore: "M10 6 4 12l6 6 M4 12h10c4 0 6-2 6-6",
  repository:
    "M9 20c-4 1-4-2-6-3 M15 22v-4c0-1 0-2-1-2 4-1 6-2 6-6 0-2-1-3-2-4 0-1 0-2-1-3-2 0-3 1-4 2h-3C9 4 7 3 6 3 5 4 5 5 5 6c-1 1-2 2-2 4 0 4 3 5 6 6-1 1-1 2-1 3v3",
};
export function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", paths[name] || paths.more);
  svg.append(p);
  return svg;
}
export function button(label, fn, opts = {}) {
  return el(
    "button",
    {
      type: "button",
      title: label,
      "aria-label": label,
      class: opts.class || "",
      onclick: fn,
      ...opts.attrs,
    },
    opts.icon ? icon(opts.icon) : null,
    opts.only ? null : el("span", {}, label),
  );
}
export function select(items, value, fn, label) {
  const s = el("select", {
    "aria-label": label,
    title: label,
    onchange: (e) => fn(e.target.value),
  });
  for (const [v, name] of items) s.append(el("option", { value: v }, name));
  s.value = String(value);
  return s;
}
export const send = (cmd, arg) =>
  window.chrome.webview.postMessage({ cmd, arg: arg ?? null });
export function mirror(scope, initial) {
  const values = new Map(Object.entries(initial || {}));
  let used = [...values.values()].reduce((sum, v) => sum + v.length, 0);
  return {
    get length() {
      return values.size;
    },
    key(i) {
      return [...values.keys()][i] ?? null;
    },
    getItem(k) {
      return values.get(String(k)) ?? null;
    },
    setItem(k, v) {
      k = String(k);
      v = String(v);
      const prior = values.get(k);
      if (prior === v) return;
      const next = used - (prior?.length ?? 0) + v.length;
      if (
        !k.length ||
        k.length > 220 ||
        v.length > 4_500_000 ||
        next > 6_000_000
      )
        throw new DOMException("Storage limit", "QuotaExceededError");
      send("store", { scope, key: k, value: v });
      values.set(k, v);
      used = next;
    },
    removeItem(k) {
      k = String(k);
      if (!values.has(k)) return;
      send("store", { scope, key: k, value: null });
      used -= values.get(k).length;
      values.delete(k);
    },
    clear() {
      for (const k of [...values.keys()]) this.removeItem(k);
    },
  };
}
export function read(store, k, fallback) {
  try {
    const value = JSON.parse(store.getItem(k));
    if (k === "shell.recent")
      return Array.isArray(value)
        ? value
            .filter(
              (r) =>
                r &&
                typeof r.id === "string" &&
                typeof r.title === "string" &&
                [
                  "web",
                  "novel",
                  "comic",
                  "document",
                  "sheet",
                  "slides",
                  "code",
                ].includes(r.kind) &&
                (r.kind !== "web" || validUrl(r.id)),
            )
            .slice(0, 20)
        : [];
    if (k === "shell.favorites")
      return Array.isArray(value)
        ? value
            .filter((s) => typeof s === "string" && validUrl(s))
            .slice(0, 150)
        : [];
    return value ?? fallback;
  } catch {
    return fallback;
  }
}
export const validUrl = (str) => {
  try {
    const u = new URL(str);
    return ["https:", "http:"].includes(u.protocol) &&
      !u.username &&
      !u.password &&
      u.href.length <= 4096
      ? u.href
      : null;
  } catch {
    return null;
  }
};
