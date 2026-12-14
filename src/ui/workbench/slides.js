// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {
  el,
  button,
  select,
  ribbonGroup,
  stack,
  row,
  tool,
  fontPicker,
  fontStyle,
  alignTools,
  setPressed,
  History,
  clamp,
  hotkey,
} from "./shared.js";
import { example } from "./examples.js";
const W = 960,
  H = 540;
const colors = {
  cream: "#ffffff",
  ink: "#183b53",
  blue: "#326aa8",
  mint: "#a4dcc6",
  sand: "#f2bf89",
};
const id = () => crypto.randomUUID();
function textBox(text, x, y, w, h, size, color = "ink") {
  return { id: id(), type: "text", text, x, y, w, h, size, color };
}
function shape(x, y, w, h, color = "mint") {
  return { id: id(), type: "shape", x, y, w, h, color };
}
function seed(lang) {
  const [title, meta, next, body] = example(lang).slide;
  const slide = {
    id: id(),
    bg: "cream",
    objects: [
      { ...textBox(title, 119, 152, 722, 107, 58), align: "center" },
      { ...textBox(meta, 119, 277, 722, 90, 27), align: "center" },
    ],
  };
  const second = {
    id: id(),
    bg: "cream",
    objects: [
      shape(60, 67, 84, 12),
      textBox(next, 60, 123, 790, 110, 55),
      textBox(body, 63, 267, 745, 140, 34),
    ],
  };
  return { pages: [slide, second], active: slide.id };
}
function valid(data) {
  return (
    Array.isArray(data?.pages) &&
    data.pages.length <= 64 &&
    data.pages.every(
      (p) =>
        p &&
        typeof p.id === "string" &&
        Array.isArray(p.objects) &&
        p.objects.length <= 80 &&
        p.objects.every(
          (o) =>
            o &&
            typeof o.id === "string" &&
            ["text", "shape"].includes(o.type) &&
            [o.x, o.y, o.w, o.h].every(Number.isFinite),
        ),
    )
  );
}
function layout(page, mode) {
  const text = page.objects.filter((o) => o.type === "text");
  const title = text[0];
  if (title)
    Object.assign(
      title,
      mode === "center"
        ? { x: 90, y: 148, w: 780, h: 135, size: 62, align: "center" }
        : { x: 65, y: 70, w: 820, h: 105, size: 52, align: "left" },
    );
  const rest = text.slice(1);
  rest.forEach((o, i) => {
    if (mode === "split") {
      const div = Math.ceil(rest.length / 2);
      Object.assign(o, {
        x: 65 + (i % 2) * 430,
        y: 200 + (Math.floor(i / 2) * 270) / div,
        w: 400,
        h: 248 / div,
        size: 32,
        align: "left",
      });
    } else {
      const y = mode === "center" ? 300 : 200;
      Object.assign(o, {
        x: 80,
        y: y + (i * (500 - y)) / rest.length,
        w: 800,
        h: (500 - y) / rest.length,
        size: 32,
        align: mode === "center" ? "center" : "left",
      });
    }
  });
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
  let data = draft.load(() => seed(lang));
  if (!valid(data)) {
    draft.backup();
    data = seed(lang);
  }
  let selected = null,
    editing = null,
    one = null,
    handles = new Map();
  const body = el("div", "wb-slides-body"),
    rail = el("nav", "wb-slides-rail"),
    workspace = el("div", "wb-slides-work"),
    canvas = el("div", "wb-canvas");
  rail.setAttribute("aria-label", tr("slideRail"));
  canvas.setAttribute("aria-label", tr("canvas"));
  canvas.tabIndex = 0;
  const sheet = el("div", "wb-slide-sheet");
  sheet.append(canvas);
  workspace.append(sheet);
  body.append(rail, workspace);
  main.append(body);
  const page = () =>
      data.pages.find((p) => p.id === data.active) ?? data.pages[0],
    obj = () => page()?.objects.find((o) => o.id === selected);
  const history = new History(
    () => data,
    (old) => {
      editing = null;
      data = old;
      draft.change(data);
      render();
    },
  );
  const save = () => {
    draft.change(data);
    updateStatus();
  };
  const undo = button(tr("undo"), "↶", () => history.travel(true)),
    redo = button(tr("redo"), "↷", () => history.travel(false));
  const addPage = tool(
    tr("newSlide"),
    "slide",
    () => {
      if (data.pages.length >= 64) {
        notify(tr("slideLimit"));
        return;
      }
      history.before();
      const p = {
        id: id(),
        bg: "cream",
        objects: [textBox(tr("newText"), 64, 85, 815, 130, 55)],
      };
      const i = data.pages.indexOf(page());
      data.pages.splice(i + 1, 0, p);
      data.active = p.id;
      selected = p.objects[0].id;
      editing = null;
      save();
      render();
    },
    true,
  );
  const delPage = tool(
    tr("deleteSlide"),
    "remove",
    () => {
      const active = page();
      if (!active) return;
      history.before();
      const i = data.pages.indexOf(active);
      data.pages.splice(i, 1);
      data.active = data.pages[Math.min(i, data.pages.length - 1)]?.id ?? null;
      selected = editing = null;
      save();
      render();
    },
    true,
  );
  function addObj(type) {
    const p = page();
    if (!p) return;
    if (p.objects.length >= 80) {
      notify(tr("slideLimit"));
      return;
    }
    history.before();
    const o =
      type === "text"
        ? textBox(tr("newText"), 185, 190, 560, 110, 40)
        : shape(350, 190, 210, 130, "blue");
    p.objects.push(o);
    selected = o.id;
    editing = null;
    save();
    render();
    if (type === "text") editText(true);
    else canvas.focus();
  }
  function dropObj() {
    const o = obj();
    if (!o) return;
    history.before();
    page().objects = page().objects.filter((x) => x.id !== o.id);
    selected = editing = null;
    save();
    render();
    canvas.focus();
  }
  const text = tool(tr("insertText"), "text", () => addObj("text"), true),
    rect = tool(tr("insertShape"), "shape", () => addObj("shape"), true),
    del = tool(tr("removeObject"), "erase", dropObj, true);
  const entries = Object.keys(colors).map((k) => [k, tr(k)]);
  const background = select(tr("background"), entries, "cream", (v) => {
    history.before();
    page().bg = v;
    save();
    render();
  });
  const objectColor = select(tr("color"), entries, "ink", (v) => {
    if (!obj()) return;
    history.before();
    obj().color = v;
    save();
    render();
  });
  const arrange = select(
    tr("layout"),
    [
      ["", tr("layout")],
      ["titleBody", tr("titleBody")],
      ["split", tr("split")],
      ["center", tr("centerTitle")],
    ],
    "",
    (v) => {
      if (v && page()) {
        history.before();
        layout(page(), v);
        arrange.value = "";
        save();
        render();
      }
    },
  );
  function changeText(style) {
    const object = obj();
    if (object?.type !== "text") return;
    history.before();
    Object.assign(object, style);
    save();
    render();
  }
  const fonts = fontPicker(tr, (attrs) =>
    changeText(attrs.size ? { size: Math.round((attrs.size * 4) / 3) } : attrs),
  );
  const align = alignTools(tr, (value) => changeText({ align: value }));
  const emphasis = ["bold", "italic", "underline"].map((key, i) => {
    const control = button(tr(key), ["B", "I", "U"][i], () =>
      changeText({ [key]: !obj()?.[key] }),
    );
    control.classList.add("wb-" + key);
    return control;
  });
  const typography = ribbonGroup(
    tr("font"),
    stack(fonts.controls, row(...emphasis, objectColor)),
  );
  const paragraph = ribbonGroup(tr("paraGroup"), ...align.buttons);
  const insert = ribbonGroup(tr("insertGroup"), text, rect, del);
  const design = ribbonGroup(tr("designGroup"), stack(arrange, background));
  toolbar.append(
    ribbonGroup(tr("slidesGroup"), addPage, delPage),
    insert,
    typography,
    paragraph,
    design,
  );
  const notes = el("details", "wb-slide-notes"),
    noteText = el("textarea", "wb-note-text");
  noteText.placeholder = tr("notesHint");
  noteText.setAttribute("aria-label", tr("speaker"));
  noteText.maxLength = 8000;
  notes.append(el("summary", "", tr("speaker")), noteText);
  main.append(notes);
  noteText.oninput = () => {
    const active = page();
    if (active) {
      active.notes = noteText.value;
      save();
    }
  };
  function updateStatus() {
    const p = page(),
      index = data.pages.indexOf(p);
    if (document.activeElement !== noteText)
      noteText.value = typeof p?.notes === "string" ? p.notes : "";
    noteText.disabled = !p;
    onTitle?.(
      data.pages[0]?.objects
        .find((o) => o.type === "text")
        ?.text?.slice(0, 80) || tr("slidesDraft"),
    );
    caption.textContent =
      tr("slide") + "  " + (index + 1) + " / " + data.pages.length;
    undo.disabled = !history.past.length;
    redo.disabled = !history.future.length;
    for (const control of [delPage, text, rect, background, arrange])
      control.disabled = !p;
    del.disabled = objectColor.disabled = !obj();
    background.value = p?.bg ?? "cream";
    objectColor.value = obj()?.color ?? "ink";
    const active = obj();
    for (const control of [
      ...fonts.controls.children,
      ...align.buttons,
      ...emphasis,
    ])
      control.disabled = active?.type !== "text";
    fonts.update({ family: active?.family, size: active?.size * 0.75 });
    align.update(active?.align || "left");
    emphasis.forEach((control, i) =>
      setPressed(control, active?.[["bold", "italic", "underline"][i]]),
    );
  }
  function applyObjectStyle(node, o) {
    Object.assign(node.style, {
      left: (100 * o.x) / W + "%",
      top: (100 * o.y) / H + "%",
      width: (100 * o.w) / W + "%",
      height: (100 * o.h) / H + "%",
    });
    if (o.type === "shape")
      node.style.backgroundColor = colors[o.color] ?? colors.mint;
    else {
      node.style.color = colors[o.color] ?? colors.ink;
      node.style.fontSize = (100 * (Number(o.size) || 36)) / W + "cqw";
      node.style.fontFamily = fontStyle(o.family).fontFamily;
      node.style.fontWeight = o.bold ? "700" : "";
      node.style.fontStyle = o.italic ? "italic" : "";
      node.style.textDecoration = o.underline ? "underline" : "";
      node.style.textAlign = ["center", "right"].includes(o.align)
        ? o.align
        : "left";
    }
  }
  function box(o, mini) {
    const n = el("div", "wb-slide-object wb-slide-" + o.type);
    applyObjectStyle(n, o);
    if (o.type === "text") {
      const t = el("div", "wb-slide-text-body", o.text ?? "");
      n.append(t);
    }
    if (mini) return n;
    n.dataset.object = o.id;
    n.setAttribute("role", "group");
    n.setAttribute(
      "aria-label",
      o.type === "text" ? o.text || tr("text") : tr("shape"),
    );
    const grip = el("span", "wb-object-resize");
    grip.dataset.resize = "1";
    grip.title = tr("resize");
    grip.setAttribute("aria-hidden", "true");
    n.append(grip);
    n.addEventListener("pointerdown", (e) => startDrag(e, o, n));
    n.addEventListener("dblclick", (e) => {
      if (o.type === "text") {
        e.preventDefault();
        editText(false);
      }
    });
    return n;
  }
  function drawMini(p) {
    const t = el("div", "wb-slide-thumb");
    t.style.backgroundColor = colors[p.bg] ?? colors.cream;
    p.objects.forEach((o) => t.append(box(o, true)));
    return t;
  }
  function updateMini() {
    if (!one || !page()) return;
    const thumb = one.querySelector(".wb-slide-thumb");
    if (thumb) thumb.replaceWith(drawMini(page()));
  }
  function render() {
    const p = page();
    data.active = p?.id ?? null;
    if (!obj()) selected = null;
    rail.replaceChildren();
    handles = new Map();
    one = null;
    data.pages.forEach((s, i) => {
      const b = el("button", "wb-slide-link");
      b.type = "button";
      b.setAttribute("aria-label", tr("slide") + " " + (i + 1));
      if (s === p) {
        one = b;
        b.setAttribute("aria-current", "page");
      }
      b.append(el("span", "wb-slide-index", String(i + 1)), drawMini(s));
      b.onclick = () => {
        editing = selected = null;
        data.active = s.id;
        save();
        render();
        canvas.focus();
      };
      rail.append(b);
    });
    canvas.replaceChildren();
    canvas.style.backgroundColor = colors[p?.bg] ?? colors.cream;
    if (p)
      p.objects.forEach((o) => {
        const n = box(o, false);
        handles.set(o.id, n);
        canvas.append(n);
      });
    else canvas.append(el("span", "wb-no-slides", tr("noSlides")));
    markSelection();
    updateStatus();
  }
  function markSelection() {
    for (const [id, n] of handles)
      n.classList.toggle("wb-object-selected", id === selected);
    updateStatus();
  }
  function editText(all) {
    const o = obj();
    if (o?.type !== "text") return;
    const n = handles.get(o.id),
      t = n.firstElementChild;
    editing = o.id;
    t.contentEditable = "plaintext-only";
    t.spellcheck = true;
    t.setAttribute("role", "textbox");
    t.setAttribute("aria-label", tr("text"));
    t.focus();
    if (all) {
      const s = window.getSelection(),
        range = document.createRange();
      range.selectNodeContents(t);
      s.removeAllRanges();
      s.addRange(range);
    }
    t.onbeforeinput = () => history.before("slide-text-" + o.id);
    t.oninput = () => {
      o.text = t.innerText;
      n.setAttribute("aria-label", o.text || tr("text"));
      save();
      updateMini();
    };
    t.onblur = () => {
      t.contentEditable = "false";
      t.removeAttribute("role");
      editing = null;
      history.group = null;
    };
  }
  function startDrag(e, o, n) {
    if (e.button !== 0 || (editing === o.id && !e.target.dataset.resize))
      return;
    e.preventDefault();
    if (editing) document.activeElement?.blur();
    selected = o.id;
    markSelection();
    canvas.focus({ preventScroll: true });
    const resize = e.target.dataset.resize === "1",
      startX = e.clientX,
      startY = e.clientY,
      old = { x: o.x, y: o.y, w: o.w, h: o.h };
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    n.setPointerCapture(e.pointerId);
    let moved = false;
    const move = (ev) => {
      const dx = ((ev.clientX - startX) * W) / rect.width,
        dy = ((ev.clientY - startY) * H) / rect.height;
      if (!moved) {
        if (Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) < 3)
          return;
        history.before();
        moved = true;
      }
      if (resize) {
        o.w = clamp(Math.round(old.w + dx), 36, W - o.x);
        o.h = clamp(Math.round(old.h + dy), 22, H - o.y);
      } else {
        o.x = clamp(Math.round(old.x + dx), 0, W - o.w);
        o.y = clamp(Math.round(old.y + dy), 0, H - o.h);
      }
      applyObjectStyle(n, o);
      save();
    };
    const stop = () => {
      n.removeEventListener("pointermove", move);
      n.removeEventListener("lostpointercapture", stop);
      if (moved) updateMini();
    };
    n.addEventListener("pointermove", move);
    n.addEventListener("lostpointercapture", stop);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.target === canvas) {
      selected = null;
      markSelection();
    }
  });
  canvas.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (hotkey(e, "z") || hotkey(e, "y")) {
      e.preventDefault();
      history.travel(hotkey(e, "z") && !e.shiftKey);
      canvas.focus();
      return;
    }
    if (editing) {
      if (e.key === "Escape") {
        e.preventDefault();
        document.activeElement.blur();
        canvas.focus();
      }
      return;
    }
    const p = page(),
      o = obj();
    if (!p) return;
    if (e.key === "Tab" && p.objects.length) {
      const i = p.objects.findIndex((o) => o.id === selected),
        next = i + (e.shiftKey ? -1 : 1);
      if (next < 0 || next >= p.objects.length) return;
      e.preventDefault();
      selected = p.objects[next].id;
      markSelection();
      return;
    }
    if (!o) return;
    if (e.key === "Enter") {
      e.preventDefault();
      editText(true);
      return;
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      dropObj();
      return;
    }
    const moves = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (moves[e.key]) {
      e.preventDefault();
      history.before("move-" + o.id);
      const [x, y] = moves[e.key],
        step = e.shiftKey ? 10 : 1;
      if (e.altKey) {
        o.w = clamp(o.w + x * step, 36, W - o.x);
        o.h = clamp(o.h + y * step, 22, H - o.y);
      } else {
        o.x = clamp(o.x + x * step, 0, W - o.w);
        o.y = clamp(o.y + y * step, 0, H - o.h);
      }
      applyObjectStyle(handles.get(o.id), o);
      save();
      updateMini();
    }
  });
  render();
  return {
    quick: [undo, redo],
    tabs: [
      [tr("insertGroup"), [insert]],
      [tr("designGroup"), [design, paragraph]],
    ],
  };
}
