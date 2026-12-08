// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import { el, button, select, send, validUrl } from "./components.js";
export function preferencesPanel({
  prefs: p,
  paused,
  t,
  tab,
  notify,
  onTab,
  set,
  clear,
}) {
  const groups = [
    "general",
    "window",
    "media",
    "trayTitle",
    "privacy",
    "about",
  ];
  const side = el(
    "nav",
    { class: "side", "aria-label": t("settings") },
    ...groups.map((k) =>
      button(t(k), () => onTab(k), {
        class: tab === k ? "active" : "",
        attrs: { "data-section": k },
      }),
    ),
  );
  const f = el("section", { class: "fields" }, el("h2", {}, t(tab)));
  const field = (key, c) =>
    el("label", { class: "field" }, el("span", {}, t(key)), c);
  const check = (key, prop = key) =>
    field(
      key,
      el("input", {
        type: "checkbox",
        checked: p[prop],
        onchange: (e) => set(prop, e.target.checked),
        "aria-label": t(key),
      }),
    );
  const number = (key, prop, min, max) =>
    field(
      key,
      el("input", {
        type: "number",
        min,
        max,
        value: p[prop],
        "aria-label": t(key),
        onchange: (e) =>
          set(
            prop,
            Math.min(max, Math.max(min, Math.round(Number(e.target.value)))),
          ),
      }),
    );
  const opts = (key, prop, choices) =>
    field(
      key,
      select(
        choices,
        p[prop],
        (v) => set(prop, typeof p[prop] === "number" ? Number(v) : v),
        t(key),
      ),
    );
  const actions = (...a) => el("div", { class: "actions" }, ...a);
  const cmd = (key, id = key) => button(t(key), () => send(id));
  const hint = (key) => el("p", { class: "hint" }, t(key));
  if (tab === "general")
    f.append(
      opts("language", "language", [
        ["zh-CN", "简体中文"],
        ["en-US", "English"],
      ]),
      check("startup"),
      check("closeToTray"),
      hint("readSettings"),
      actions(cmd("reset")),
    );
  if (tab === "window") {
    f.append(
      check("always", "alwaysVisible"),
      check("top", "topmost"),
      check("fixed", "fixedPosition"),
      opts(
        "placement",
        "placement",
        ["free", "center", "topCenter", "tl", "tr", "bl", "br"].map((k, i) => [
          i,
          t(k),
        ]),
      ),
      check("follow"),
      actions(cmd("region", "pick"), cmd("resetRegion")),
      number("delay", "delay", 0, 5000),
      opts(
        "hideMode",
        "hiddenMode",
        ["hide", "opacity", "workbench", "edit"].map((v) => [
          v,
          t("mode." + v),
        ]),
      ),
      number("opacity", "hiddenOpacity", 0, 100),
      opts(
        "defaultWork",
        "workbench",
        ["document", "sheet", "slides", "code"].map((k) => [k, t(k)]),
      ),
      el(
        "p",
        { class: "hint" },
        t("lockHelp").replace("{shortcut}", p.editorHotkey),
      ),
    );
    if (p.region)
      f.append(
        el(
          "p",
          { class: "hint" },
          t("currentArea") +
            "  " +
            [p.region.x, p.region.y, p.region.width, p.region.height].join(
              ", ",
            ),
        ),
      );
  }
  if (tab === "media") {
    f.append(
      check("resume"),
      hint("muteHelp"),
      el("h3", { class: "section" }, t("sites")),
      opts(
        "defaultSite",
        "defaultSite",
        p.sites.map((s) => [s.url, s.name]),
      ),
    );
    const reorder = (a, b) => {
      let sites = p.sites.slice();
      [sites[a], sites[b]] = [sites[b], sites[a]];
      set("sites", sites);
    };
    p.sites.forEach((s, i) =>
      f.append(
        el(
          "div",
          { class: "siteRow" },
          el("span", {}, s.name, el("br"), el("small", {}, s.url)),
          button("↑", () => reorder(i, i - 1), {
            attrs: {
              disabled: i === 0,
              "aria-label": t("moveUp"),
              title: t("moveUp"),
            },
          }),
          button("↓", () => reorder(i, i + 1), {
            attrs: {
              disabled: i === p.sites.length - 1,
              "aria-label": t("moveDown"),
              title: t("moveDown"),
            },
          }),
          button(t("remove"), () =>
            set(
              "sites",
              p.sites.filter((_, n) => n !== i),
            ),
          ),
        ),
      ),
    );
    const name = el("input", {
        placeholder: t("siteName"),
        "aria-label": t("siteName"),
        maxlength: 80,
      }),
      url = el("input", {
        placeholder: "https://",
        "aria-label": t("address"),
        maxlength: 4096,
      });
    f.append(
      el(
        "div",
        { class: "siteAdd" },
        name,
        url,
        button(t("addSite"), () => {
          const u = validUrl(url.value);
          if (!u || !name.value.trim()) return notify(t("invalidUrl"));
          const sites = p.sites.filter((s) => s.url !== u);
          sites.push({ name: name.value.trim(), url: u });
          set("sites", sites);
        }),
      ),
    );
  }
  if (tab === "trayTitle") {
    const all = [
      "toggle",
      "always",
      "top",
      "pause",
      "content",
      "lock",
      "region",
      "hideMode",
      "import",
      "recent",
      "updates",
      "folder",
    ];
    for (const key of ["hotkey", "editorHotkey", "hideHotkey"])
      f.append(
        field(
          key,
          el("input", {
            value: p[key],
            "aria-label": t(key),
            maxlength: 40,
            onchange: (e) => set(key, e.target.value.trim()),
          }),
        ),
      );
    f.append(
      actions(button((paused ? "✓ " : "") + t("pause"), () => send("pause"))),
    );
    f.append(
      el(
        "div",
        { class: "checks" },
        ...all.map((k) =>
          el(
            "label",
            {},
            el("input", {
              type: "checkbox",
              checked: p.tray.includes(k),
              onchange: (e) =>
                set(
                  "tray",
                  all.filter((id) =>
                    id === k ? e.target.checked : p.tray.includes(id),
                  ),
                ),
            }),
            t(k),
          ),
        ),
      ),
    );
    f.append(
      el("h3", { class: "section" }, t("preview")),
      el(
        "p",
        { class: "hint" },
        [...p.tray, "settings", "about", "exit"].map(t).join(" · "),
      ),
      el(
        "p",
        { class: "hint" },
        t("fixedItems") +
          " · " +
          ["settings", "about", "exit"].map(t).join(" / "),
      ),
    );
  }
  if (tab === "privacy")
    f.append(
      hint("privacyNote"),
      check("history"),
      actions(button(t("clearHistory"), clear)),
      hint("safeExport"),
      actions(cmd("export"), cmd("importPrefs"), cmd("folder")),
    );
  return el("div", { class: "settingsLayout" }, side, f);
}
