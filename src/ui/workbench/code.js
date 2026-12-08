// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {
  EditorState,
  EditorView,
  lineNumbers,
  highlightActiveLine,
  drawSelection,
  keymap,
  defaultKeymap,
  history,
  historyKeymap,
  undo,
  redo,
  undoDepth,
  redoDepth,
  isolateHistory,
  indentWithTab,
  syntaxHighlighting,
  HighlightStyle,
  tags,
  bracketMatching,
  javascript,
  json,
  markdown,
} from "./vendor/code.js";
import {
  el,
  button,
  input,
  separator,
  searchBar,
  findFrom,
  hotkey,
  clamp,
} from "./shared.js";
import { example } from "./examples.js";
const syntax = (name) =>
  /\.jsx?$/i.test(name)
    ? "js"
    : /\.json$/i.test(name)
      ? "json"
      : /\.md$/i.test(name)
        ? "markdown"
        : "plain";
const makeFile = (name, text = "") => ({ name, text, pos: 0 });
function seed(lang) {
  const e = example(lang),
    files = [
      makeFile(
        "journal.js",
        e.code +
          '\nconst observations = [\n  { stop: "pier", minute: 12 },\n  { stop: "bridge", minute: 18 }\n];\n\nexport function minutesOutside(stops) {\n  return stops.reduce((sum, stop) => sum + stop.minute, 0);\n}\n',
      ),
      makeFile(
        "stops.json",
        '{\n  "route": "riverside",\n  "stops": ["pier", "bridge", "garden"]\n}\n',
      ),
      makeFile("notes.md", e.note),
    ];
  return { files, active: files[0].name };
}
const editorColors = HighlightStyle.define([
  { tag: [tags.keyword, tags.modifier], color: "#c7a4df" },
  { tag: [tags.string, tags.special(tags.string)], color: "#dea98c" },
  { tag: [tags.comment], color: "#91ac82" },
  { tag: [tags.number, tags.bool, tags.null], color: "#b0d5a3" },
  {
    tag: [tags.function(tags.variableName), tags.function(tags.propertyName)],
    color: "#e7d69e",
  },
  { tag: [tags.typeName, tags.className], color: "#71c9bd" },
  { tag: [tags.variableName, tags.propertyName], color: "#a4d6f6" },
]);
export function create({
  shell,
  toolbar,
  main,
  caption,
  draft,
  tr,
  lang,
  notify,
  onTitle,
}) {
  let data = draft.load(() => seed(lang));
  if (
    !Array.isArray(data.files) ||
    !data.files.length ||
    data.files.length > 24 ||
    data.files.some(
      (f) => !f || typeof f.text !== "string" || typeof f.name !== "string",
    )
  ) {
    draft.backup();
    data = seed(lang);
  }
  let current = data.files.find((f) => f.name === data.active) ?? data.files[0],
    view;
  const stateByFile = new Map();
  const body = el("div", "wb-code-body"),
    side = el("nav", "wb-code-side"),
    sideTitle = el("div", "wb-code-heading", tr("explorer")),
    list = el("div", "wb-file-list");
  side.setAttribute("aria-label", tr("fileList"));
  side.append(
    sideTitle,
    el("div", "wb-folder-name", "⌄  " + tr("workspaceFolder")),
    list,
  );
  const right = el("div", "wb-code-main"),
    tabs = el("div", "wb-file-tabs"),
    pad = el("div", "wb-code-pad");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", tr("fileTabs"));
  pad.setAttribute("role", "tabpanel");
  const crumbs = el("div", "wb-breadcrumbs");
  right.append(tabs, crumbs, pad);
  const activity = el("div", "wb-activity");
  function activityButton(label, path, action) {
    const btn = button(label, " ", action);
    const ns = "http://www.w3.org/2000/svg",
      svg = document.createElementNS(ns, "svg"),
      line = document.createElementNS(ns, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    line.setAttribute("d", path);
    svg.append(line);
    btn.append(svg);
    return btn;
  }
  const explorer = activityButton(
    tr("showFiles"),
    "M9 3h9l3 3v12H9z M6 7H3v14h12v-1",
    () => {
      const shown = getComputedStyle(side).display !== "none";
      side.classList.remove("forceOpen");
      side.hidden = shown;
      if (!shown) side.classList.add("forceOpen");
      explorer.setAttribute("aria-pressed", String(!shown));
    },
  );
  activity.append(
    explorer,
    activityButton(
      tr("searchFile"),
      "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M15 15l6 6",
      () => finder.open(),
    ),
  );
  body.append(activity, side, right);
  main.append(body);
  const filename = input(tr("fileName")),
    addline = el("div", "wb-search");
  addline.hidden = true;
  filename.maxLength = 80;
  const msg = el("span", "wb-find-result");
  msg.setAttribute("role", "status");
  function add() {
    const name = filename.value.trim();
    if (
      !name ||
      name === "." ||
      name === ".." ||
      /[<>:"\/\\|?*\u0000-\u001f]/.test(name) ||
      name.length > 80 ||
      data.files.some((f) => f.name.toLowerCase() === name.toLowerCase())
    ) {
      msg.textContent = tr("badFile");
      return;
    }
    if (data.files.length >= 24) {
      msg.textContent = tr("fileLimit");
      return;
    }
    const file = makeFile(name);
    data.files.push(file);
    addline.hidden = true;
    switchFile(file);
  }
  addline.append(
    filename,
    button(tr("add"), null, add),
    button(tr("cancel"), null, () => {
      addline.hidden = true;
      view.focus();
    }),
    msg,
  );
  addline.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      add();
    }
    if (e.key === "Escape") {
      addline.hidden = true;
      view.focus();
    }
  });
  const back = button(tr("undo"), "↶", () => {
      undo(view);
      view.focus();
    }),
    forward = button(tr("redo"), "↷", () => {
      redo(view);
      view.focus();
    });
  function jump(query, reverse) {
    const s = view.state.selection.main,
      hit = findFrom(
        view.state.doc.toString(),
        query,
        reverse ? s.from : s.to,
        reverse,
      );
    if (!hit) return false;
    view.dispatch({
      selection: { anchor: hit.from, head: hit.to },
      effects: EditorView.scrollIntoView(hit.from, { y: "nearest" }),
    });
    return true;
  }
  function replaceOne(query, replacement) {
    if (!query) return;
    let s = view.state.selection.main;
    if (
      view.state.sliceDoc(s.from, s.to).toLowerCase() !== query.toLowerCase()
    ) {
      if (!jump(query, false)) return;
      s = view.state.selection.main;
    }
    view.dispatch({
      changes: { from: s.from, to: s.to, insert: replacement },
      selection: { anchor: s.from + replacement.length },
      annotations: isolateHistory.of("full"),
    });
    jump(query, false);
  }
  function replaceAll(query, replacement) {
    if (!query) return;
    const re = new RegExp(
        query.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g, "\\$&"),
        "giu",
      ),
      source = view.state.doc.toString();
    const changes = Array.from(source.matchAll(re), (m) => ({
      from: m.index,
      to: m.index + m[0].length,
      insert: replacement,
    }));
    if (changes.length) {
      view.dispatch({ changes, annotations: isolateHistory.of("full") });
      notify(tr("allReplaced") + " " + changes.length);
    } else notify(tr("noMatch"));
  }
  const finder = searchBar(tr, true, {
    next: jump,
    replace: replaceOne,
    replaceAll,
    focus: () => view.focus(),
  });
  main.prepend(addline, finder.row);
  toolbar.append(
    button(tr("newFile"), "+ " + tr("files"), () => {
      if (data.files.length >= 24) {
        notify(tr("fileLimit"));
        return;
      }
      addline.hidden = false;
      msg.textContent = "";
      filename.value = "";
      filename.focus();
    }),
    separator(),
    back,
    forward,
    separator(),
    button(tr("find"), tr("find"), finder.open),
  );
  function updateStatus() {
    if (!view) return;
    const s = view.state.selection.main,
      line = view.state.doc.lineAt(s.head);
    caption.textContent =
      tr(syntax(current.name)) +
      "  ·  " +
      tr("line") +
      " " +
      line.number +
      "  " +
      tr("column") +
      " " +
      (s.head - line.from + 1);
    back.disabled = !undoDepth(view.state);
    forward.disabled = !redoDepth(view.state);
  }
  function makeState(file) {
    const language = { js: javascript, json, markdown, plain: () => [] }[
      syntax(file.name)
    ]();
    return EditorState.create({
      doc: file.text,
      selection: { anchor: clamp(Number(file.pos) || 0, 0, file.text.length) },
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        drawSelection(),
        bracketMatching(),
        history(),
        syntaxHighlighting(editorColors),
        language,
        EditorView.contentAttributes.of({
          "aria-label": tr("codeContent"),
          spellcheck: "false",
        }),
        keymap.of([
          {
            key: "Mod-f",
            run: () => {
              finder.open();
              return true;
            },
          },
          {
            key: "Mod-h",
            run: () => {
              finder.open();
              return true;
            },
          },
          ...historyKeymap,
          ...defaultKeymap,
          indentWithTab,
        ]),
        EditorView.updateListener.of((change) => {
          if (change.docChanged) {
            file.text = change.state.doc.toString();
            file.pos = change.state.selection.main.head;
            draft.change(data);
          } else if (change.selectionSet)
            file.pos = change.state.selection.main.head;
          if (change.selectionSet || change.docChanged) updateStatus();
        }),
      ],
    });
  }
  function nav() {
    onTitle?.(current.name);
    crumbs.textContent = tr("workspaceFolder") + "  ›  " + current.name;
    list.replaceChildren();
    tabs.replaceChildren();
    for (const file of data.files) {
      const b = button(file.name, file.name, () => switchFile(file));
      b.className = "wb-file";
      b.setAttribute("aria-current", String(file === current));
      const icon = el(
        "span",
        "wb-file-icon",
        syntax(file.name) === "js"
          ? "JS"
          : syntax(file.name) === "json"
            ? "{}"
            : syntax(file.name) === "markdown"
              ? "M"
              : "T",
      );
      icon.setAttribute("aria-hidden", "true");
      b.prepend(icon);
      list.append(b);
      const tab = button(file.name, file.name, () => switchFile(file));
      tab.className = "wb-file-tab";
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(file === current));
      tab.tabIndex = file === current ? 0 : -1;
      tab.id = "wb-tab-" + data.files.indexOf(file);
      if (file === current) pad.setAttribute("aria-labelledby", tab.id);
      tab.addEventListener("keydown", (e) => {
        if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
        e.preventDefault();
        const i = data.files.indexOf(file),
          next =
            (i + (e.key === "ArrowRight" ? 1 : -1) + data.files.length) %
            data.files.length;
        switchFile(data.files[next]);
        tabs.children[next].focus();
      });
      tabs.append(tab);
    }
  }
  function switchFile(file) {
    if (file !== current) {
      stateByFile.set(current.name, view.state);
      current = file;
      data.active = file.name;
      view.setState(stateByFile.get(file.name) ?? makeState(file));
      draft.change(data);
      nav();
      updateStatus();
    }
    view.focus();
  }
  view = new EditorView({ state: makeState(current), parent: pad });
  nav();
  updateStatus();
  return {
    dispose() {
      view.destroy();
      stateByFile.clear();
    },
  };
}
