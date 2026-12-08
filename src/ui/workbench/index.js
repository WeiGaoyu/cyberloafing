// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import { translate } from "./words.js";
import { button, Draft, el, hotkey } from "./shared.js";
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
  if (kind !== "code") {
    const strip = el("nav", "wb-ribbon-tabs");
    strip.setAttribute("aria-label", tr("formatting"));
    const viewTools = el("div", "wb-view-tools");
    viewTools.hidden = true;
    const display = el("output", "wb-zoom-value", "100%");
    let zoom = 100;
    const applyZoom = (v) => {
      zoom = Math.max(60, Math.min(180, v));
      display.textContent = zoom + "%";
      const surface = main.querySelector(".wb-doc-page,.wb-grid,.wb-canvas");
      if (surface) surface.style.zoom = String(zoom / 100);
    };
    const pageTools = (view) => {
      viewTools.hidden = !view;
      tools.hidden = view;
      homeTab.setAttribute("aria-pressed", String(!view));
      viewTab.setAttribute("aria-pressed", String(view));
    };
    const homeTab = button(tr("ribbonHome"), null, () => pageTools(false));
    const viewTab = button(tr("ribbonView"), null, () => pageTools(true));
    strip.append(
      homeTab,
      viewTab,
      button(tr("saveNow"), null, () => flush()),
    );
    viewTools.append(
      el("span", "", tr("scale")),
      button(tr("scaleDown"), "−", () => applyZoom(zoom - 10)),
      display,
      button(tr("scaleUp"), "+", () => applyZoom(zoom + 10)),
      button("100%", "100%", () => applyZoom(100)),
    );
    const ruler = main.querySelector(".wb-ruler");
    if (ruler) {
      const toggle = button(tr("ruler"), null, () => {
        ruler.hidden = !ruler.hidden;
        toggle.setAttribute("aria-pressed", String(!ruler.hidden));
      });
      toggle.setAttribute("aria-pressed", "true");
      viewTools.append(toggle);
    }
    shell.insertBefore(strip, tools);
    shell.insertBefore(viewTools, main);
    pageTools(false);
  }
  const flush = () => {
    api.commit?.();
    return draft.flush();
  };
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
  observe.observe(tools);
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
