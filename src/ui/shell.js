// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {
  el,
  icon,
  button,
  select,
  send,
  mirror,
  read,
  validUrl,
} from "./components.js";
import { preferencesPanel } from "./settings.js";
import { PendingSaves } from "./save-state.js";
const pendingSaves = new PendingSaves();
const labels = await (await fetch("./labels.json")).json();
const main = document.querySelector("#main"),
  bar = document.querySelector("#bar"),
  toast = document.querySelector("#toast"),
  dialog = document.querySelector("#dialog");
const editors = ["document", "sheet", "slides", "code"];
let prefs,
  product,
  storage,
  drafts,
  moduleInstance,
  page = "home",
  route,
  at = 0,
  toastTimer,
  paused,
  tab = "general",
  activeUrl = "",
  menuFocus = false;
let findOpen = false,
  findTerm = "",
  findSent = "",
  findResult = null,
  findTimer;
const t = (key) => labels[key]?.[prefs?.language === "zh-CN" ? 0 : 1] ?? key;
const go = (page, recent) => send("go", { page, recent });
const notify = (message) => {
  clearTimeout(toastTimer);
  toast.replaceChildren(
    icon("info"),
    el("span", {}, String(message)),
    el("i", { class: "toastTime", "aria-hidden": "true" }),
  );
  reportWebHeader();
  toastTimer = setTimeout(() => {
    toast.replaceChildren();
    reportWebHeader();
  }, 2000);
};
function recent(item) {
  if (!item || !item.title || !item.kind || !item.id) return;
  if (item.kind === "web" && !prefs.history) return;
  const rows = read(storage, "shell.recent", []).filter(
    (x) => !(x.kind === item.kind && x.id === item.id),
  );
  rows.unshift({
    kind: item.kind,
    id: String(item.id).slice(0, 4096),
    title: String(item.title).slice(0, 160),
  });
  storage.setItem("shell.recent", JSON.stringify(rows.slice(0, 20)));
}
function openItem(item) {
  if (item.kind === "web") send("navigate", item.id);
  else go(item.kind, item.id);
}
function removeRecent({ id, kind }) {
  storage.setItem(
    "shell.recent",
    JSON.stringify(
      read(storage, "shell.recent", []).filter(
        (item) => item.id !== id || item.kind !== kind,
      ),
    ),
  );
}
function sendInteraction() {
  send("busy", !!(menuFocus || dialog.open || main.querySelector(".r-shade")));
}
function popup(title, content, action) {
  dialog.querySelector("h2").textContent = title;
  dialog.querySelector("pre").textContent = content;
  dialog.querySelector("footer").replaceChildren(
    ...(action ? [action] : []),
    button(t("close"), () => dialog.close()),
  );
  if (!dialog.open) dialog.showModal();
  sendInteraction();
}
dialog.addEventListener("close", sendInteraction);
main.addEventListener("reader-interaction", () =>
  queueMicrotask(sendInteraction),
);
function nav() {
  bar.replaceChildren(
    el("img", { src: "./mascot.png", alt: "", class: "brandIcon" }),
    el("span", { class: "word" }, "cyberloafing"),
  );
  bar.append(
    button(t("home"), () => go("home"), {
      class: "tab homeTab",
      icon: "home",
      attrs: {
        "data-nav": "home",
        "aria-current": page === "home" ? "page" : null,
      },
    }),
  );
  const active = editors.includes(page)
    ? "workbench"
    : page === "webtools"
      ? "web"
      : page;
  const modes = ["web", "novel", "comic", "workbench"];
  const switcher = select(
    [["", t("contentMenu")], ...modes.map((k) => [k, t(k)])],
    modes.includes(active) ? active : "",
    (value) => {
      if (value) go(value === "workbench" ? prefs.workbench : value);
    },
    t("content"),
  );
  switcher.firstElementChild.hidden = true;
  switcher.firstElementChild.disabled = true;
  switcher.dataset.nav = "content";
  bar.append(
    el(
      "label",
      {
        class: "modePicker",
        "data-active": modes.includes(active) ? "true" : "false",
      },
      icon(modes.includes(active) ? active : "content"),
      switcher,
      icon("chevron"),
    ),
  );
  for (const k of ["settings", "hide"])
    bar.append(
      button(t(k), () => (k === "hide" ? send("hide") : go(k)), {
        class: "iconbtn",
        icon: k,
        only: true,
        attrs: { "data-nav": k },
      }),
    );
}
function home() {
  const items = read(storage, "shell.recent", []),
    collapsed = storage.getItem("shell.recentCollapsed") === "true",
    last = items[0];
  function refresh(focus) {
    main.replaceChildren(home());
    if (focus) main.querySelector(focus)?.focus({ preventScroll: true });
  }
  const hero = el(
    "div",
    { class: "hero" },
    el(
      "div",
      {},
      el("h1", {}, t("homeTitle")),
      el("p", {}, (!collapsed && last?.title) || t("brandLine")),
      button(
        last ? t("resumeLink") : t("openWeb"),
        () => (last ? openItem(last) : send("navigate", prefs.defaultSite)),
        { class: "primary" },
      ),
    ),
    el("img", { src: "./mascot.png", alt: "" }),
  );
  const grid = el("div", { class: "grid" });
  for (const [kind, desc] of [
    ["web", "defaultWeb"],
    ["novel", "openBook"],
    ["comic", "openComic"],
    ["workbench", "openWork"],
  ])
    grid.append(
      el(
        "button",
        {
          class: "tile",
          "data-open": kind,
          onclick: () => go(kind === "workbench" ? prefs.workbench : kind),
        },
        el("span", { class: "mark" }, icon(kind)),
        el("span", {}, el("strong", {}, t(kind)), el("small", {}, t(desc))),
      ),
    );
  const list = el("ul", { class: "recentList", id: "recentItems" });
  list.hidden = collapsed;
  for (const item of items) {
    const removeLabel = t("removeRecent").replace("{item}", item.title);
    list.append(
      el(
        "li",
        {},
        el(
          "button",
          { class: "rowbtn", onclick: () => openItem(item) },
          icon(editors.includes(item.kind) ? "workbench" : item.kind),
          el("span", {}, item.title),
          el("small", {}, t(item.kind)),
        ),
        button(
          removeLabel,
          () => {
            removeRecent(item);
            refresh("[data-act=recentToggle]");
          },
          {
            class: "removeRecent",
            icon: "close",
            only: true,
            attrs: { "data-act": "recentRemove" },
          },
        ),
      ),
    );
  }
  const toggle = button(
    t("recent"),
    () => {
      storage.setItem("shell.recentCollapsed", String(!collapsed));
      refresh("[data-act=recentToggle]");
    },
    {
      class: "recentToggle",
      icon: "chevron",
      attrs: {
        "aria-expanded": String(!collapsed),
        "aria-controls": "recentItems",
        "data-act": "recentToggle",
      },
    },
  );
  const recentHead = el("div", { class: "recentHead" }, el("h2", {}, toggle));
  if (items.length && !collapsed)
    recentHead.append(
      button(
        t("clearRecents"),
        () => {
          storage.setItem("shell.recent", "[]");
          refresh("[data-act=recentToggle]");
        },
        { class: "textButton", attrs: { "data-act": "recentsClear" } },
      ),
    );
  return el(
    "div",
    { class: "scroll" },
    el(
      "div",
      { class: "pad" },
      hero,
      grid,
      recentHead,
      list,
      items.length || collapsed
        ? null
        : el("p", { class: "hint" }, t("emptyRecent")),
    ),
  );
}
function siteValue(url) {
  try {
    const h = new URL(url).hostname;
    return (
      prefs.sites.find((s) => {
        const a = new URL(s.url).hostname.replace(/^www\./, "");
        return h === a || h.endsWith("." + a);
      })?.url ?? ""
    );
  } catch {
    return "";
  }
}
function reportWebHeader() {
  const nav = document.querySelector("#webnav");
  if (nav)
    send(
      "header",
      Math.ceil(
        Math.max(
          nav.getBoundingClientRect().bottom,
          toast.childElementCount
            ? toast.getBoundingClientRect().bottom + 2
            : 0,
        ),
      ),
    );
}
function findToolbar() {
  const input = el("input", {
    id: "findTerm",
    type: "text",
    maxlength: 256,
    value: findTerm,
    placeholder: t("find"),
    "aria-label": t("find"),
    autocomplete: "off",
  });
  const result = el(
    "output",
    { id: "findCount", role: "status", "aria-live": "polite" },
    findResultText(),
  );
  const form = el("form", {
    class: "toolbar findToolbar",
    role: "search",
    "aria-label": t("find"),
  });
  const submit = () => {
    clearTimeout(findTimer);
    if (page !== "web" || findSent === findTerm) return false;
    findSent = findTerm;
    send("webFind", findTerm);
    return true;
  };
  const step = (previous) => {
    if (!submit() && findTerm)
      send("webAction", previous ? "findPrevious" : "findNext");
  };
  const close = () => {
    clearTimeout(findTimer);
    findOpen = false;
    findResult = null;
    findTerm = findSent = "";
    send("webFind", "");
    form.remove();
    reportWebHeader();
    document.querySelector("#address")?.focus();
  };
  input.oninput = () => {
    findTerm = input.value;
    findResult = null;
    result.textContent = "";
    clearTimeout(findTimer);
    findTimer = setTimeout(submit, 150);
  };
  input.onkeydown = (event) => {
    if (event.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
    if (event.key === "Enter") {
      event.preventDefault();
      step(event.shiftKey);
    }
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    step(false);
  };
  form.append(
    input,
    result,
    ...[
      ["findPrevious", "↑", () => step(true)],
      ["findNext", "↓", () => step(false)],
      ["close", "×", close],
    ].map(([key, glyph, action]) =>
      button(glyph, action, {
        class: "iconbtn",
        attrs: { "aria-label": t(key), title: t(key) },
      }),
    ),
  );
  if (findSent !== findTerm) findTimer = setTimeout(submit, 150);
  return form;
}
function findResultText() {
  if (!findResult || findResult.term !== findTerm || !findTerm) return "";
  return findResult.total
    ? findResult.current + " / " + findResult.total
    : t("findNone");
}
function openFind() {
  findOpen = true;
  if (page !== "web") {
    go("web");
    return;
  }
  const nav = document.querySelector("#webnav");
  if (!nav) return;
  if (!nav.querySelector(".findToolbar")) nav.append(findToolbar());
  reportWebHeader();
  const input = nav.querySelector("#findTerm");
  input.focus();
  input.select();
}
function web() {
  const form = el("form", { class: "toolbar" }),
    url = activeUrl || prefs.url;
  const sites = select(
    [["", t("custom")], ...prefs.sites.map((s) => [s.url, s.name])],
    siteValue(url),
    (v) => {
      if (v) send("navigate", v);
    },
    t("sites"),
  );
  sites.id = "sites";
  const address = el("input", {
    id: "address",
    type: "text",
    inputmode: "url",
    "aria-label": t("address"),
    value: url,
    style: "min-width:25px;flex:1",
    autocomplete: "off",
    spellcheck: "false",
  });
  let editing = false;
  address.addEventListener("input", () => {
    editing = true;
  });
  address.addEventListener("blur", () => {
    if (!editing && activeUrl) address.value = activeUrl;
  });
  function navigate() {
    let v = address.value.trim();
    if (!/^[a-z][\w+.-]*:/i.test(v)) v = "https://" + v;
    const u = validUrl(v);
    if (u) {
      editing = false;
      address.value = u;
      send("navigate", u);
    } else notify(t("invalidUrl"));
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    navigate();
  };
  form.append(
    sites,
    ...["back", "forward", "reload"].map((k) =>
      button(t(k), () => send("webAction", k), {
        class: "iconbtn secondary",
        icon: k,
        only: true,
      }),
    ),
    address,
    button(t("go"), navigate, { class: "iconbtn", icon: "go", only: true }),
    button(t("more"), () => go("webtools"), {
      class: "iconbtn",
      icon: "more",
      only: true,
    }),
  );
  const nav = el("section", { id: "webnav" }, form);
  if (findOpen) {
    nav.append(findToolbar());
    queueMicrotask(() => nav.querySelector("#findTerm")?.focus());
  }
  return [nav, el("div", { class: "pad muted" }, t("emptyPage"))];
}
function webTools() {
  const url = activeUrl || prefs.url;
  const host = new URL(url).hostname;
  const layout = prefs.siteLayouts[host] || prefs;
  const favorites = read(storage, "shell.favorites", []);
  const zoom = el("input", {
    type: "number",
    min: 25,
    max: 300,
    value: layout.zoom,
    "aria-label": t("zoom"),
  });
  const width = el("input", {
    type: "number",
    min: 0,
    max: 3600,
    value: layout.pageWidth,
    "aria-label": t("pageWidth"),
  });
  const apply = () => {
    send("siteLayout", {
      zoom: Number(zoom.value),
      pageWidth: Number(width.value),
    });
    notify(t("siteSaved"));
  };
  const body = el(
    "div",
    { class: "pad" },
    el("h2", {}, t("webtools")),
    el("p", { class: "hint" }, host),
    el(
      "div",
      { class: "actions" },
      button(t("restore"), () => go("web"), { class: "primary" }),
      ...["back", "forward", "reload", "find", "copy", "external"].map((k) =>
        button(t(k), k === "find" ? openFind : () => send("webAction", k)),
      ),
    ),
    el("label", { class: "field" }, t("zoom"), zoom),
    el("label", { class: "field" }, t("pageWidth"), width),
    el(
      "div",
      { class: "actions" },
      button(t("apply"), apply),
      button(t("resetZoom"), () => {
        zoom.value = 100;
        apply();
      }),
    ),
    el("h3", { class: "section" }, t("favorites")),
  );
  const refresh = () => {
    main.replaceChildren(webTools());
  };
  body.append(
    button(t("fav"), () => {
      if (!favorites.includes(url)) {
        storage.setItem(
          "shell.favorites",
          JSON.stringify([url, ...favorites].slice(0, 150)),
        );
        refresh();
      }
    }),
  );
  if (!favorites.length)
    body.append(el("p", { class: "hint" }, t("noFavorites")));
  for (const f of favorites)
    body.append(
      el(
        "div",
        { class: "siteRow" },
        button(f, () => send("navigate", f)),
        button(t("remove"), () => {
          storage.setItem(
            "shell.favorites",
            JSON.stringify(favorites.filter((v) => v !== f)),
          );
          refresh();
        }),
      ),
    );
  return el("div", { class: "scroll" }, body);
}
function about() {
  const repo = button("GitHub", () => send("repository"), {
    icon: "repository",
    only: true,
    class: "githubIcon",
    attrs: { disabled: !product.repository },
  });
  const action = (id, glyph) =>
    button(t(id), () => send(id), {
      icon: glyph,
      class: "aboutAction",
      attrs: { disabled: !product.repository },
    });
  const licenseFiles = [
    ["LICENSE", "projectLicense"],
    ["NOTICE", "credits"],
    ["THIRD_PARTY_NOTICES.md", "thirdParty"],
    ["ASSET_LICENSES.md", "artCredits"],
  ];
  const legal = el(
    "details",
    { class: "aboutLegal" },
    el("summary", {}, icon("license"), t("license")),
    el(
      "div",
      {},
      ...licenseFiles.map(([file, label]) =>
        button(t(label), () => send("license", file), { class: "legalLink" }),
      ),
    ),
  );
  return el(
    "div",
    { class: "scroll" },
    el(
      "article",
      { class: "aboutPage" },
      el(
        "header",
        { class: "aboutHero" },
        el("img", { src: "./mascot.png", alt: "", class: "aboutMascot" }),
        el(
          "div",
          {},
          el("h1", {}, product.name),
          el("p", { class: "aboutBy" }, product.author, repo),
          el("p", { class: "aboutIntro" }, t("brandLine")),
        ),
      ),
      el(
        "section",
        { class: "aboutCard" },
        el(
          "div",
          { class: "aboutVersion" },
          el("strong", {}, product.displayVersion),
          el("span", {}, t("unsigned")),
        ),
        el(
          "div",
          { class: "aboutActions" },
          action("updates", "update"),
          action("releases", "download"),
        ),
      ),
      el(
        "section",
        { class: "aboutCard" },
        legal,
        el("p", { class: "aboutPrivacy" }, t("aboutLocal")),
        el(
          "div",
          { class: "aboutUtility" },
          button(t("folder"), () => send("folder"), { icon: "folder" }),
          button(t("uninstall"), () => send("uninstall"), {
            class: "uninstallLink",
          }),
        ),
      ),
    ),
  );
}
function settings() {
  return preferencesPanel({
    prefs,
    paused,
    t,
    tab,
    notify,
    onTab: (key) => {
      if (key === "about") go("about");
      else {
        tab = key;
        redrawSettings();
      }
    },
    set: (key, value) => {
      prefs[key] = value;
      send("prefs", prefs);
    },
    clear: () => {
      storage.setItem(
        "shell.recent",
        JSON.stringify(
          read(storage, "shell.recent", []).filter((r) => r.kind !== "web"),
        ),
      );
      send("clearHistory");
    },
  });
}
function redrawSettings() {
  const y = main.querySelector(".fields")?.scrollTop || 0;
  main.replaceChildren(settings());
  main.querySelector(".fields").scrollTop = y;
}
async function render(msg) {
  const turn = ++at;
  if (page === "web") clearTimeout(findTimer);
  const old = moduleInstance;
  moduleInstance = null;
  pendingSaves.flushActive(page, old);
  old?.dispose?.();
  page = msg.page;
  document.body.dataset.page = page;
  document.body.classList.remove("showAppBar");
  route = msg;
  document.body.classList.toggle("autoWorkspace", !!msg.cover);
  nav();
  main.replaceChildren();
  if (page === "home") main.append(home());
  else if (page === "web") main.append(...web());
  else if (page === "settings") main.append(settings());
  else if (page === "about") main.append(about());
  else if (page === "webtools") main.append(webTools());
  else {
    const isEditor = editors.includes(page);
    if (isEditor) {
      const tools = el(
        "div",
        { class: "toolbar workspaceTitle", "data-kind": page },
        page === "code" || msg.cover
          ? el("span", { class: "workspaceMark" }, icon(page))
          : button(
              t("contentMenu"),
              () => {
                const shown = document.body.classList.toggle("showAppBar");
                tools
                  .querySelector(".workspaceMark")
                  .setAttribute("aria-expanded", String(shown));
              },
              {
                class: "workspaceMark",
                icon: "content",
                only: true,
                attrs: { "aria-expanded": "false" },
              },
            ),
        page === "code" ? null : el("div", { class: "wb-quick" }),
        select(
          editors.map((k) => [k, t(k)]),
          page,
          go,
          t("editors"),
        ),
        el(
          "span",
          { class: "workspaceFilename", id: "workFileName" },
          t("localDraft"),
        ),
        el("span", { class: "fill" }),
        button(t("restore"), () => send("restore"), {
          class: "returnButton",
          icon: "restore",
          attrs: { "data-act": "restore" },
        }),
      );
      main.append(tools);
    }
    const root = el("section", { class: "module", "aria-label": t(page) });
    main.append(root);
    try {
      const mod = await (isEditor
        ? import("./workbench/index.js")
        : import("./readers/index.js"));
      if (turn !== at) return;
      const instance = await mod.mount(root, {
        kind: page,
        lang: prefs.language,
        t,
        storage: isEditor ? drafts : storage,
        notify,
        quickAccess: main.querySelector(".wb-quick"),
        onTitle: (title) => {
          const name = document.querySelector("#workFileName");
          if (name) {
            name.textContent = title;
            name.title = title;
          }
        },
        onRecent: recent,
        onRemoveRecent: removeRecent,
        recentId: msg.recentId ?? undefined,
      });
      if (turn !== at) {
        instance?.dispose?.();
        return;
      }
      moduleInstance = instance;
      if (isEditor) recent({ id: page, kind: page, title: t(page) });
    } catch (err) {
      if (turn === at) {
        root.replaceChildren(el("p", { class: "pad" }, t("actionError")));
        console.error("module", err.name);
      }
    }
  }
  if (turn === at)
    send("ready", {
      token: msg.token,
      header: Math.ceil(
        document.querySelector("#webnav")?.getBoundingClientRect().bottom || 52,
      ),
    });
}
window.cyberFlush = (ack = false) => {
  const ok = pendingSaves.flushAll(page, moduleInstance);
  if (ack) send("flushed", ok);
};
window.addEventListener("pagehide", () => window.cyberFlush());
window.addEventListener("resize", reportWebHeader);
document.addEventListener("keydown", (event) => {
  if (
    page === "web" &&
    event.ctrlKey &&
    !event.altKey &&
    event.key.toLowerCase() === "f"
  ) {
    event.preventDefault();
    openFind();
  }
});
document.addEventListener(
  "pointerdown",
  (e) => {
    if (e.target.closest("select,input[type=file]")) {
      menuFocus = true;
      send("busy", true);
    }
  },
  true,
);
document.addEventListener(
  "click",
  (e) => {
    if (e.target.matches("input[type=file]")) {
      menuFocus = true;
      send("busy", true);
    }
  },
  true,
);
for (const event of ["change", "cancel", "focusout", "keyup"])
  document.addEventListener(
    event,
    () => {
      if (menuFocus) {
        menuFocus = false;
        sendInteraction();
      }
    },
    true,
  );
window.addEventListener("focus", () => {
  if (menuFocus)
    setTimeout(() => {
      menuFocus = false;
      sendInteraction();
    }, 200);
});
window.chrome.webview.addEventListener("message", async ({ data: m }) => {
  if (m.type === "init") {
    prefs = m.prefs;
    product = m.product;
    activeUrl = prefs.url;
    paused = m.paused;
    storage = mirror("ui", m.ui);
    drafts = mirror("draft", m.drafts);
    document.documentElement.lang = prefs.language;
  } else if (m.type === "route") await render(m);
  else if (m.type === "prefs") {
    const old = prefs.language;
    prefs = m.prefs;
    paused = m.paused;
    document.documentElement.lang = prefs.language;
    nav();
    if (page === "settings") redrawSettings();
    else if (old !== prefs.language && route) await render(route);
  } else if (m.type === "url") {
    activeUrl = m.url;
    prefs.url = m.url;
    const a = document.querySelector("#address"),
      s = document.querySelector("#sites");
    if (a && document.activeElement !== a) a.value = m.url;
    if (s) s.value = siteValue(m.url);
    if (prefs.history)
      recent({
        kind: "web",
        id: m.url,
        title: new URL(m.url).hostname + new URL(m.url).pathname,
      });
  } else if (m.type === "webFind") {
    const count = document.querySelector("#findCount");
    if (m.term === findTerm) {
      findResult = m;
      if (count) count.textContent = findResultText();
    }
  } else if (m.type === "notice") notify(t(m.key));
  else if (m.type === "legal") popup(m.title, m.content);
  else if (m.type === "importHint") notify(t("readingImportHint"));
  else if (m.type === "update")
    popup(
      t(m.newer ? "newRelease" : "upToDate") + " " + m.tag,
      m.notes,
      button(t("releases"), () => send("releases")),
    );
});
send("hello");
