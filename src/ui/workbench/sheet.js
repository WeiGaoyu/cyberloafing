// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {
  el,
  button,
  select,
  input,
  ribbonGroup,
  row,
  stack,
  tool,
  fontPicker,
  fontStyle,
  alignTools,
  History,
  hotkey,
  clamp,
  setPressed,
} from "./shared.js";
import {
  MAX_ROWS,
  MAX_COLS,
  colName,
  address,
  coords,
  bounds,
  evaluator,
  format,
  writeCell,
  pasteTSV,
} from "./sheet-model.js";
import { example } from "./examples.js";
function seed(lang) {
  const data = {
    rows: 28,
    cols: 26,
    cells: {},
    widths: { 0: 148 },
    heights: {},
    anchor: [0, 0],
  };
  example(lang).table.forEach((row, r) =>
    row.forEach((v, c) =>
      writeCell(data, address(r, c), {
        v,
        b: r === 0 || r === 4,
        fill: r === 0 ? "mint" : "",
      }),
    ),
  );
  for (let r = 2; r <= 4; r++)
    writeCell(data, "D" + r, { v: "=B" + r + "*C" + r, format: "currency" });
  writeCell(data, "D5", {
    v: "=SUM(D2:D4)",
    b: true,
    format: "currency",
    fill: "mint",
  });
  return data;
}
export function create({
  toolbar,
  main,
  caption,
  draft,
  tr,
  lang,
  notify,
  onTitle,
}) {
  // A single-sheet draft opens as the first worksheet of a workbook.
  const saved = draft.load(() => seed(lang));
  let sheets = Array.isArray(saved.sheets) ? saved.sheets : [saved];
  if (
    !sheets.length ||
    !sheets.every(
      (item) =>
        item &&
        Number.isInteger(item.rows) &&
        Number.isInteger(item.cols) &&
        item.cells &&
        item.widths &&
        item.heights,
    )
  ) {
    draft.backup();
    sheets = [seed(lang)];
  }
  let current = clamp(saved.current | 0, 0, sheets.length - 1);
  let data = sheets[current];
  for (const sheet of sheets) {
    sheet.rows = clamp(sheet.rows, 1, MAX_ROWS);
    sheet.cols = clamp(sheet.cols, 1, MAX_COLS);
  }
  const safePoint = (p) =>
    Array.isArray(p)
      ? [clamp(p[0] | 0, 0, data.rows - 1), clamp(p[1] | 0, 0, data.cols - 1)]
      : [0, 0];
  let anchor = safePoint(data.anchor),
    end = anchor.slice(),
    editor = null,
    editId = null,
    drag = false;
  if (data.inflight && coords(data.inflight.id)) {
    writeCell(data, data.inflight.id, { v: String(data.inflight.v) });
    delete data.inflight;
    draft.change({ sheets, current });
  }
  const form = el("div", "wb-formula"),
    addr = input(tr("address")),
    fx = el("span", "wb-fx", "ƒx"),
    bar = el("textarea", "wb-input wb-expression");
  bar.setAttribute("aria-label", tr("formula"));
  bar.rows = 1;
  addr.classList.add("wb-address");
  bar.maxLength = 32768;
  const accept = button(tr("applyValue"), "✓", () => {
    finish();
    viewport.focus();
  });
  const cancel = button(tr("cancel"), "×", () => {
    finish(true);
    viewport.focus();
  });
  for (const command of [accept, cancel])
    command.onmousedown = (event) => event.preventDefault();
  const expand = button(tr("expandBar"), "⌄", () => {
    const expanded = form.classList.toggle("expanded");
    expand.textContent = expanded ? "⌃" : "⌄";
    expand.setAttribute("aria-expanded", String(expanded));
  });
  form.append(addr, cancel, accept, fx, bar, expand);
  const viewport = el("div", "wb-grid-scroll"),
    table = el("table", "wb-grid");
  viewport.tabIndex = 0;
  viewport.setAttribute("aria-label", tr("grid"));
  table.setAttribute("role", "grid");
  viewport.append(table);
  main.append(form, viewport);
  let cells = new Map(),
    cols = [],
    rows = [],
    highlighted = new Set();
  const change = () => {
    sheets[current] = data;
    draft.change({ sheets, current });
  };
  const histories = new Map();
  function sheetHistory() {
    if (!histories.has(current))
      histories.set(
        current,
        new History(
          () => data,
          (old) => {
            data = old;
            anchor = safePoint(data.anchor);
            end = anchor.slice();
            change();
            syncTitle();
            build();
          },
        ),
      );
    return histories.get(current);
  }
  let history = sheetHistory();
  const undo = button(tr("undo"), "↶", () => {
      finish();
      history.travel(true);
    }),
    redo = button(tr("redo"), "↷", () => {
      finish();
      history.travel(false);
    });
  const bold = button(tr("bold"), "B", () =>
    applyStyle({ b: !data.cells[address(...anchor)]?.b }),
  );
  bold.classList.add("wb-bold");
  const italic = button(tr("italic"), "I", () =>
    applyStyle({ i: !data.cells[address(...anchor)]?.i }),
  );
  italic.classList.add("wb-italic");
  const formats = select(
    tr("displayFormat"),
    ["general", "number", "percent", "currency"].map((k) => [k, tr(k)]),
    "general",
    (format) => applyStyle({ format }),
  );
  const fill = select(
    tr("fill"),
    ["none", "mint", "blue", "sand"].map((k) => [k, tr(k)]),
    "none",
    (v) => applyStyle({ fill: v }),
  );
  const add = (row) => {
    finish();
    if (row ? data.rows >= MAX_ROWS : data.cols >= MAX_COLS) {
      notify(tr("sheetLimit"));
      return;
    }
    history.before();
    if (row) data.rows++;
    else data.cols++;
    change();
    build();
    move(
      row ? [data.rows - 1, anchor[1]] : [anchor[0], data.cols - 1],
      false,
      true,
    );
  };
  const fonts = fontPicker(tr, applyStyle);
  const underline = button(tr("underline"), "U", () =>
    applyStyle({ u: !data.cells[address(...anchor)]?.u }),
  );
  underline.style.textDecoration = "underline";
  const align = alignTools(tr, (value) => applyStyle({ align: value }));
  const presets = ["currency", "percent", "number"].map((format, i) =>
    button(tr(format), ["¥", "%", "0.00"][i], () => applyStyle({ format })),
  );
  const sum = () => {
    const { r0, c0, r1, c1 } = bounds(anchor, end);
    const below = r1 + 1 < data.rows;
    const right = c1 + 1 < data.cols;
    if (!below && !right) {
      notify(tr("sheetLimit"));
      return;
    }
    const target = below ? [r1 + 1, c0] : [r0, c1 + 1];
    if (data.cells[address(...target)]?.v) {
      notify(tr("sumSpace"));
      return;
    }
    move(target, false, true);
    start(false, "=SUM(" + address(r0, c0) + ":" + address(r1, c1) + ")");
    finish();
    viewport.focus();
  };
  const insertCells = ribbonGroup(
    tr("cellsGroup"),
    tool(tr("addRow"), "row", () => add(true), true),
    tool(tr("addColumn"), "column", () => add(false), true),
  );
  const formulas = ribbonGroup(
    tr("formulas"),
    tool(tr("sum"), "sum", sum, true),
  );
  toolbar.append(
    ribbonGroup(
      tr("font"),
      stack(fonts.controls, row(bold, italic, underline, fill)),
    ),
    ribbonGroup(tr("alignment"), ...align.buttons),
    ribbonGroup(tr("number"), stack(formats, row(...presets))),
    insertCells,
    formulas,
    ribbonGroup(
      tr("editGroup"),
      tool(tr("clearValues"), "erase", () => applyStyle({ v: "" }), true),
    ),
  );
  const sheetTab = el("input", "wb-sheet-name");
  sheetTab.maxLength = 48;
  sheetTab.setAttribute("aria-label", tr("renameSheet"));
  sheetTab.title = tr("renameSheet");
  const tabStrip = el("div", "wb-sheet-tabs");
  const names = el("div", "wb-tab-names");
  const addSheet = button(tr("addSheet"), "⊕", () => {
    if (sheets.length >= 16) return;
    sheets.push({
      name: "Sheet" + (sheets.length + 1),
      rows: 28,
      cols: 26,
      cells: {},
      widths: {},
      heights: {},
      anchor: [0, 0],
    });
    switchSheet(sheets.length - 1);
  });
  const sheetName = (item, index) =>
    (typeof item.name === "string" && item.name.trim()) ||
    (index ? "Sheet" + (index + 1) : tr("gridName"));
  function syncTitle() {
    sheetTab.value = sheetName(data, current);
    onTitle?.(sheetTab.value + " · " + tr("sheetDraft"));
  }
  function drawTabs() {
    syncTitle();
    names.replaceChildren(
      ...sheets.map((sheet, i) =>
        i === current
          ? sheetTab
          : button(sheetName(sheet, i), null, () => switchSheet(i)),
      ),
    );
    addSheet.disabled = sheets.length >= 16;
    sheetTab.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function switchSheet(index) {
    finish();
    current = index;
    data = sheets[current];
    history = sheetHistory();
    anchor = safePoint(data.anchor);
    end = anchor.slice();
    drawTabs();
    build();
    move(anchor, false, true);
    change();
  }
  function rename() {
    const name = sheetTab.value.trim() || sheetName(data, current);
    if (name !== data.name) {
      history.before();
      data.name = name;
      change();
    }
    syncTitle();
    selection();
  }
  sheetTab.onchange = rename;
  sheetTab.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) sheetTab.blur();
  };
  tabStrip.append(names, addSheet);
  main.append(tabStrip);
  drawTabs();
  function selected(fn) {
    const b = bounds(anchor, end);
    for (let r = b.r0; r <= b.r1; r++)
      for (let c = b.c0; c <= b.c1; c++) fn(r, c, address(r, c));
  }
  function applyStyle(p) {
    finish();
    history.before();
    selected((r, c, id) => writeCell(data, id, p));
    change();
    paint();
    selection();
    viewport.focus();
  }
  function colWidth(c) {
    return clamp(Number(data.widths[c]) || 105, 52, 420);
  }
  function setSizes() {
    cols.forEach((col, c) => {
      col.style.width = colWidth(c) + "px";
    });
    rows.forEach((row, r) => {
      row.style.height = clamp(Number(data.heights[r]) || 28, 22, 150) + "px";
    });
    table.style.width =
      40 + cols.reduce((n, _, c) => n + colWidth(c), 0) + "px";
  }
  function handleResize(node, i, isCol) {
    const handle = el("span", isCol ? "wb-col-handle" : "wb-row-handle");
    handle.title = tr(isCol ? "columnWidth" : "rowHeight");
    handle.setAttribute("role", "separator");
    handle.setAttribute("aria-label", handle.title);
    handle.tabIndex = 0;
    node.append(handle);
    const key = isCol ? "widths" : "heights",
      base = () => (isCol ? colWidth(i) : Number(data.heights[i]) || 28);
    const resize = (v) => {
      data[key][i] = clamp(Math.round(v), isCol ? 52 : 22, isCol ? 420 : 150);
      setSizes();
      change();
    };
    handle.addEventListener("keydown", (e) => {
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key))
        return;
      e.preventDefault();
      e.stopPropagation();
      history.before();
      resize(base() + (["ArrowLeft", "ArrowUp"].includes(e.key) ? -4 : 4));
      selection();
    });
    handle.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      e.preventDefault();
      finish();
      history.before();
      const start = isCol ? e.clientX : e.clientY,
        previous = base();
      handle.setPointerCapture(e.pointerId);
      const move = (e) =>
        resize(previous + (isCol ? e.clientX : e.clientY) - start);
      const stop = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("lostpointercapture", stop);
        selection();
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("lostpointercapture", stop);
    });
  }
  function build() {
    table.replaceChildren();
    cells = new Map();
    cols = [];
    rows = [];
    highlighted = new Set();
    const cg = el("colgroup");
    const cornerCol = el("col");
    cornerCol.style.width = "40px";
    cg.append(cornerCol);
    const thead = el("thead"),
      headers = el("tr"),
      corner = el("th", "", "◢");
    corner.title = tr("selectAll");
    corner.dataset.all = "1";
    headers.append(corner);
    for (let c = 0; c < data.cols; c++) {
      const col = el("col");
      cg.append(col);
      cols.push(col);
      const th = el("th", "", colName(c));
      th.scope = "col";
      th.dataset.col = c;
      headers.append(th);
      handleResize(th, c, true);
    }
    thead.append(headers);
    const tbody = el("tbody");
    for (let r = 0; r < data.rows; r++) {
      const row = el("tr"),
        h = el("th", "", r + 1);
      h.scope = "row";
      h.dataset.row = r;
      handleResize(h, r, false);
      row.append(h);
      rows.push(row);
      for (let c = 0; c < data.cols; c++) {
        const id = address(r, c),
          td = el("td");
        td.id = "wb-cell-" + id;
        td.dataset.id = id;
        td.setAttribute("role", "gridcell");
        row.append(td);
        cells.set(id, td);
      }
      tbody.append(row);
    }
    table.append(cg, thead, tbody);
    setSizes();
    paint();
    selection();
  }
  function paint() {
    const value = evaluator(data);
    for (const [id, td] of cells) {
      if (editor?.parentNode === td) continue;
      const cell = data.cells[id],
        out = cell ? value(id) : "";
      td.textContent = format(out, cell, lang);
      td.classList.toggle(
        "wb-number",
        out !== "" && Number.isFinite(Number(out)),
      );
      td.classList.toggle("wb-bold", !!cell?.b);
      Object.assign(td.style, fontStyle(cell?.family, cell?.size));
      td.style.textDecoration = cell?.u ? "underline" : "";
      td.style.textAlign = ["left", "center", "right"].includes(cell?.align)
        ? cell.align
        : "";
      td.classList.toggle("wb-italic", !!cell?.i);
      td.classList.toggle(
        "wb-error",
        String(out).startsWith("#") && cell?.v?.startsWith("="),
      );
      td.dataset.fill = ["mint", "blue", "sand"].includes(cell?.fill)
        ? cell.fill
        : "none";
    }
  }
  function selection() {
    for (const id of highlighted) {
      const td = cells.get(id);
      td?.classList.remove("wb-range", "wb-active");
      td?.removeAttribute("aria-selected");
    }
    highlighted.clear();
    selected((r, c, id) => {
      const td = cells.get(id);
      td.classList.add("wb-range");
      td.setAttribute("aria-selected", "true");
      highlighted.add(id);
    });
    const id = address(...anchor),
      cell = data.cells[id];
    cells.get(id)?.classList.add("wb-active");
    viewport.setAttribute("aria-activedescendant", "wb-cell-" + id);
    const tail = address(...end),
      range = id === tail ? id : id + ":" + tail;
    addr.value = range;
    if (document.activeElement !== bar && !editor) bar.value = cell?.v || "";
    setPressed(bold, cell?.b);
    setPressed(italic, cell?.i);
    fonts.update(cell);
    setPressed(underline, cell?.u);
    align.update(cell?.align || "");
    table
      .querySelectorAll("th.active")
      .forEach((th) => th.classList.remove("active"));
    table
      .querySelector('th[data-col="' + anchor[1] + '"]')
      ?.classList.add("active");
    table
      .querySelector('th[data-row="' + anchor[0] + '"]')
      ?.classList.add("active");
    formats.value = cell?.format || "general";
    fill.value = cell?.fill || "none";
    undo.disabled = !history.past.length;
    redo.disabled = !history.future.length;
    caption.textContent = sheetTab.value + "  ·  " + range;
  }
  function move(p, extend, scroll) {
    finish();
    end = safePoint(p);
    if (!extend) anchor = end.slice();
    data.anchor = anchor.slice();
    selection();
    if (scroll)
      cells
        .get(address(...end))
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    viewport.focus({ preventScroll: true });
  }
  function finish(cancel = false) {
    if (!editId) return;
    const id = editId,
      value = editor ? editor.value : bar.value;
    editId = null;
    delete data.inflight;
    if (editor) {
      editor.remove();
      editor = null;
    }
    if (!cancel && value !== (data.cells[id]?.v || "")) {
      history.before();
      writeCell(data, id, { v: value });
    }
    change();
    paint();
    bar.value = data.cells[address(...anchor)]?.v || "";
    selection();
  }
  function start(inBar, text) {
    if (editId) finish();
    const id = address(...anchor);
    editId = id;
    const v = text ?? data.cells[id]?.v ?? "";
    if (inBar) {
      bar.value = v;
      return;
    }
    const td = cells.get(id);
    editor = input(tr("tableCellEditor"));
    editor.className = "wb-cell-editor";
    editor.maxLength = 32768;
    editor.value = v;
    td.replaceChildren(editor);
    editor.focus();
    if (text === undefined) editor.select();
    else editor.setSelectionRange(v.length, v.length);
    editor.addEventListener("input", draftInput);
    editor.addEventListener("blur", () => finish());
    editor.addEventListener("keydown", editKeys);
    if (text !== undefined) draftInput();
  }
  function draftInput() {
    if (!editId) return;
    const value = editor ? editor.value : bar.value;
    if (editor) bar.value = value;
    data.inflight = { id: editId, v: value };
    change();
  }
  function editKeys(e) {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      finish(true);
      viewport.focus();
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      const delta = e.shiftKey ? -1 : 1;
      finish();
      move(
        [
          anchor[0] + (e.key === "Enter" ? delta : 0),
          anchor[1] + (e.key === "Tab" ? delta : 0),
        ],
        false,
        true,
      );
    }
  }
  bar.addEventListener("focus", () => {
    if (!editor) start(true);
  });
  bar.addEventListener("input", draftInput);
  bar.addEventListener("blur", () => finish());
  bar.addEventListener("keydown", editKeys);
  addr.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const p = coords(addr.value);
      if (p && p[0] < data.rows && p[1] < data.cols) move(p, false, true);
      else selection();
    }
  });
  table.addEventListener("pointerdown", (e) => {
    if (
      e.button !== 0 ||
      e.target.closest("input,.wb-col-handle,.wb-row-handle")
    )
      return;
    const cell = e.target.closest("td,th");
    if (!cell) return;
    e.preventDefault();
    if (cell.dataset.id) {
      move(coords(cell.dataset.id), e.shiftKey, false);
      drag = true;
    } else if (cell.dataset.col != null) {
      const c = Number(cell.dataset.col);
      move([0, c], false, false);
      move([data.rows - 1, c], true, false);
    } else if (cell.dataset.row != null) {
      const r = Number(cell.dataset.row);
      move([r, 0], false, false);
      move([r, data.cols - 1], true, false);
    } else if (cell.dataset.all) {
      move([0, 0], false, false);
      move([data.rows - 1, data.cols - 1], true, false);
    }
  });
  table.addEventListener("pointerover", (e) => {
    const id = e.target.closest("td")?.dataset.id;
    if (drag && e.buttons === 1 && id && id !== address(...end))
      move(coords(id), true, false);
  });
  const stop = () => {
    drag = false;
  };
  window.addEventListener("pointerup", stop);
  table.addEventListener("dblclick", (e) => {
    if (e.target.closest("td") && !editor) start(false);
  });
  function copied() {
    const range = bounds(anchor, end),
      lines = [];
    for (let r = range.r0; r <= range.r1; r++) {
      const row = [];
      for (let c = range.c0; c <= range.c1; c++)
        row.push(data.cells[address(r, c)]?.v || "");
      lines.push(row.join("\t"));
    }
    return lines.join("\n");
  }
  viewport.addEventListener("copy", (e) => {
    if (editor) return;
    e.clipboardData.setData("text/plain", copied());
    e.preventDefault();
  });
  viewport.addEventListener("paste", (e) => {
    if (editor) return;
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain");
    if (text.length > 1000000) {
      notify(tr("sheetLimit"));
      return;
    }
    history.before();
    const oldRows = data.rows,
      oldCols = data.cols;
    end = pasteTSV(data, anchor, text);
    change();
    if (data.rows !== oldRows || data.cols !== oldCols) build();
    else {
      paint();
      selection();
    }
  });
  viewport.addEventListener("keydown", (e) => {
    if (editor || e.isComposing || e.target !== viewport) return;
    const deltas = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    };
    if (deltas[e.key]) {
      e.preventDefault();
      const [dr, dc] = deltas[e.key];
      move([end[0] + dr, end[1] + dc], e.shiftKey, true);
    } else if (hotkey(e, "a")) {
      e.preventDefault();
      move([0, 0], false, false);
      move([data.rows - 1, data.cols - 1], true, false);
    } else if (hotkey(e, "z") || hotkey(e, "y")) {
      e.preventDefault();
      history.travel(hotkey(e, "z") && !e.shiftKey);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      history.before();
      selected((r, c, id) => writeCell(data, id, { v: "" }));
      change();
      paint();
      selection();
    } else if (e.key === "F2" || e.key === "Enter") {
      e.preventDefault();
      start(false);
    } else if (e.key === "Tab" && !e.ctrlKey) {
      if (
        (!e.shiftKey && anchor[1] === data.cols - 1) ||
        (e.shiftKey && anchor[1] === 0)
      )
        return;
      e.preventDefault();
      move([anchor[0], anchor[1] + (e.shiftKey ? -1 : 1)], false, true);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      start(false, e.key);
    } else if (e.key === "Process" || e.key === "Unidentified")
      start(false, "");
  });
  build();
  return {
    quick: [undo, redo],
    tabs: [
      [tr("insertGroup"), [insertCells]],
      [
        tr("formulas"),
        [
          formulas,
          ...["SUM", "A1+B1", "A1*B1"].map((expr) =>
            button("=" + expr, "=" + expr, () => {
              viewport.focus();
              start(false, expr === "SUM" ? "=SUM()" : "=" + expr);
              if (expr === "SUM") editor.setSelectionRange(5, 5);
            }),
          ),
        ],
      ],
    ],
    commit() {
      finish();
      if (document.activeElement === sheetTab) rename();
    },
    dispose() {
      window.removeEventListener("pointerup", stop);
    },
  };
}
