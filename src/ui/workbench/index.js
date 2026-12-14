// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import { translate } from "./words.js";
import {
  button,
  Draft,
  el,
  hotkey,
  symbol,
  tool,
  setPressed,
} from "./shared.js";
const modules = {
  document: () => import("./document.js"),
  sheet: () => import("./sheet.js"),
  slides: () => import("./slides.js"),
  code: () => import("./code.js"),
};
let styles;
function readyCSS() {
  if (styles) return styles;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("./workbench.css", import.meta.url).href;
  styles = new Promise((ok, fail) => {
    link.onload = ok;
    link.onerror = () => {
      styles = null;
      link.remove();
      fail(Error("workbench.css"));
    };
  });
  document.head.append(link);
  return styles;
}
export async function mount(root, options) {
  const { kind, lang, storage, notify = () => {} } = options;
  if (!Object.hasOwn(modules, kind)) throw TypeError("workbench kind");
  const [component] = await Promise.all([modules[kind](), readyCSS()]);
  const tr = translate(lang),
    shell = el("section", "cl-wb wb-" + kind);
  shell.lang = lang;
  shell.setAttribute("aria-label", tr(kind));
  const toolbar = el("div", "wb-toolbar");
  toolbar.setAttribute("role", "toolbar");
  toolbar.setAttribute("aria-label", tr("formatting"));
  toolbar.tabIndex = 0;
  const tools = el("div", "wb-tools-wrap"),
    more = button(tr("browseTools"), "⋯", () => {
      const expanded = toolbar.classList.toggle("wb-expanded");
      more.setAttribute("aria-expanded", String(expanded));
    });
  more.setAttribute("aria-expanded", "false");
  more.hidden = true;
  tools.append(toolbar, more);
  const main = el("div", "wb-stage"),
    footer = el("div", "wb-status"),
    caption = el("span", "wb-caption"),
    saveLabel = el("span", "wb-save", tr("saved"));
  saveLabel.setAttribute("role", "status");
  saveLabel.dataset.state = "saved";
  const retry = button(tr("retry"), "↻", () => draft.flush());
  retry.hidden = true;
  footer.append(caption, saveLabel, retry);
  shell.append(tools, main, footer);
  root.replaceChildren(shell);
  const draft = new Draft(
    storage,
    kind,
    (key) => {
      saveLabel.textContent = tr(key);
      saveLabel.dataset.state = key;
      retry.hidden = key !== "unsaved";
    },
    notify,
    tr,
  );
  const api = component.create({
    shell,
    toolbar,
    main,
    caption,
    draft,
    tr,
    lang,
    notify,
    onTitle: options.onTitle,
  });
  const flush = () => {
    api.commit?.();
    return draft.flush();
  };
  if (kind !== "code") {
    setupRibbon({
      shell,
      toolbar,
      tools,
      footer,
      main,
      tr,
      api,
      flush,
      quick: options.quickAccess,
    });
  }
  const onHide = () => {
    if (document.visibilityState === "hidden") flush();
  };
  const observe = new ResizeObserver(() => {
    if (toolbar.classList.contains("wb-expanded")) return;
    const totalWidth =
      Array.from(toolbar.children).reduce(
        (width, node) => width + node.getBoundingClientRect().width + 4,
        0,
      ) + 12;
    more.hidden = totalWidth <= tools.clientWidth;
  });
  if (kind === "code") observe.observe(tools);
  shell.addEventListener("keydown", (e) => {
    if (hotkey(e, "s")) {
      e.preventDefault();
      flush();
    }
  });
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", onHide);
  return {
    flush,
    retryPending: () => draft.flush(),
    dispose() {
      flush();
      api.dispose?.();
      observe.disconnect();
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
      shell.remove();
    },
  };
}

function ruler(vertical = false) {
  const marks = el("div", "wb-ruler" + (vertical ? " vertical" : ""));
  marks.setAttribute("aria-hidden", "true");
  const count = vertical ? 10 : 18;
  for (let i = 0; i < count; i++) marks.append(el("span", "", i + 1));
  return marks;
}

function setupRibbon({
  shell,
  toolbar,
  tools,
  footer,
  main,
  tr,
  api,
  flush,
  quick,
}) {
  const strip = el("nav", "wb-ribbon-tabs");
  strip.setAttribute("aria-label", tr("formatting"));
  const quickTools = quick || el("div", "wb-quick");
  quickTools.setAttribute("aria-label", tr("quickTools"));
  quickTools.append(tool(tr("saveNow"), "save", flush));
  api.quick.forEach((b, i) => {
    b.replaceChildren(symbol(i ? "redo" : "undo"));
    quickTools.append(b);
  });
  if (!quick) strip.append(quickTools);
  const home = Array.from(toolbar.children);
  const doc = main.querySelector(".wb-doc-page");
  const slide = main.querySelector(".wb-slide-sheet");
  const grid = main.querySelector(".wb-grid");
  if (doc) main.querySelector(".wb-ruler").replaceWith(ruler());
  if (slide) slide.append(ruler(), ruler(true));
  const display = el("output", "wb-zoom-value", "100%");
  const range = el("input", "wb-scale");
  range.type = "range";
  range.min = 60;
  range.max = 180;
  range.step = 5;
  range.value = 100;
  range.setAttribute("aria-label", tr("scale"));
  const zoom = (value) => {
    range.value = value;
    display.textContent = range.value + "%";
    const scale = range.valueAsNumber / 100;
    if (slide) slide.style.setProperty("--scale", scale);
    else (grid || doc).style.zoom = scale;
    if (doc) main.querySelector(".wb-ruler").style.zoom = scale;
  };
  range.oninput = () => zoom(range.valueAsNumber);
  const statusZoom = el("div", "wb-status-zoom");
  const down = () => zoom(range.valueAsNumber - 10);
  const up = () => zoom(range.valueAsNumber + 10);
  statusZoom.append(
    button(tr("scaleDown"), "−", down),
    range,
    button(tr("scaleUp"), "+", up),
    display,
  );
  footer.append(statusZoom);
  const view = [ribbonZoom()];
  function ribbonZoom() {
    const group = el("div", "wb-view-tools");
    group.append(button(tr("resetView"), "100%", () => zoom(100)));
    for (const preset of [75, 125, 150])
      group.append(button(preset + "%", null, () => zoom(preset)));
    return group;
  }
  function toggle(label, cls) {
    const b = button(tr(label), null, () => {
      const hidden = main.classList.toggle(cls);
      setPressed(b, !hidden);
      if (cls === "no-ruler")
        main
          .querySelectorAll(".wb-ruler")
          .forEach((mark) => (mark.hidden = hidden));
    });
    setPressed(b, true);
    view.push(b);
  }
  if (doc || slide) toggle("ruler", "no-ruler");
  if (slide) {
    toggle("guides", "no-guides");
    toggle("showRail", "no-rail");
  }
  if (grid) toggle("showGrid", "no-grid");

  const tabs = [
    [tr("ribbonHome"), home],
    ...api.tabs,
    [tr("ribbonView"), view],
  ];
  const controls = tabs.map(([label, items]) =>
    button(label, null, () => {
      toolbar.replaceChildren(...items);
      toolbar.scrollLeft = 0;
      controls.forEach((b) => setPressed(b, b.title === label));
      collapse(false);
    }),
  );
  setPressed(controls[0], true);
  const fold = button(tr("collapseRibbon"), "⌃", () => collapse(!tools.hidden));
  fold.classList.add("wb-fold");
  function collapse(hidden) {
    tools.hidden = hidden;
    fold.textContent = hidden ? "⌄" : "⌃";
    fold.title = tr(hidden ? "expandRibbon" : "collapseRibbon");
    fold.setAttribute("aria-label", fold.title);
    fold.setAttribute("aria-expanded", String(!hidden));
  }
  strip.append(...controls, fold);
  shell.insertBefore(strip, tools);
  const actions = new Set(tabs.flatMap(([, items]) => items));
  for (const group of actions) {
    if (!group.classList.contains("wb-group")) continue;
    const contents = group.querySelector(".wb-group-row");
    const title = group.getAttribute("aria-label");
    const image =
      title === tr("font")
        ? symbol("font")
        : contents.querySelector("svg")?.cloneNode(true) || symbol("palette");
    const compact = button(tr("showGroup") + " · " + title, null, () => {
      if (contents.matches(":popover-open")) {
        contents.hidePopover();
        return;
      }
      contents.popover = "auto";
      contents.showPopover();
      const anchor = compact.getBoundingClientRect();
      contents.style.left =
        Math.max(2, Math.min(anchor.x, innerWidth - contents.offsetWidth - 4)) +
        "px";
      contents.style.top =
        Math.max(
          2,
          Math.min(anchor.bottom, innerHeight - contents.offsetHeight - 4),
        ) + "px";
    });
    compact.replaceChildren(image, el("span", "", title), el("span", "", "⌄"));
    compact.classList.add("wb-compact");
    contents.addEventListener("toggle", (event) => {
      if (event.newState === "closed" && !contents.matches(":popover-open"))
        contents.removeAttribute("popover");
    });
    group.prepend(compact);
  }
}
