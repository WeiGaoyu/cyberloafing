// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {
  Schema,
  EditorState,
  TextSelection,
  EditorView,
  baseKeymap,
  setBlockType,
  toggleMark,
  history,
  undo,
  redo,
  keymap,
  wrapInList,
  liftListItem,
  splitListItem,
  sinkListItem,
} from "./vendor/document.js";
import {
  el,
  button,
  select,
  ribbonGroup,
  row,
  stack,
  tool,
  fontStyle,
  fontPicker,
  alignTools,
  searchBar,
  setPressed,
  hotkey,
  clamp,
} from "./shared.js";
import { example } from "./examples.js";
const aligns = ["left", "center", "right"];
function alignment(dom) {
  return aligns.includes(dom.style.textAlign) ? dom.style.textAlign : "left";
}
function attrs(node) {
  const a = node.attrs.align;
  return a === "center" || a === "right" ? { style: "text-align:" + a } : {};
}
const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: {
      content: "inline*",
      group: "block",
      attrs: { align: { default: "left" } },
      parseDOM: [{ tag: "p", getAttrs: (dom) => ({ align: alignment(dom) }) }],
      toDOM: (n) => ["p", attrs(n), 0],
    },
    heading: {
      content: "inline*",
      group: "block",
      defining: true,
      attrs: { level: { default: 1 }, align: { default: "left" } },
      parseDOM: [1, 2, 3, 4, 5, 6].map((level) => ({
        tag: "h" + level,
        getAttrs: (dom) => ({
          level: Math.min(level, 2),
          align: alignment(dom),
        }),
      })),
      toDOM: (n) => [n.attrs.level === 1 ? "h1" : "h2", attrs(n), 0],
    },
    bullet_list: {
      content: "list_item+",
      group: "block",
      parseDOM: [{ tag: "ul" }],
      toDOM: () => ["ul", 0],
    },
    ordered_list: {
      content: "list_item+",
      group: "block",
      parseDOM: [{ tag: "ol" }],
      toDOM: () => ["ol", 0],
    },
    list_item: {
      content: "paragraph block*",
      defining: true,
      parseDOM: [{ tag: "li" }],
      toDOM: () => ["li", 0],
    },
    text: { group: "inline" },
    hard_break: {
      inline: true,
      group: "inline",
      selectable: false,
      parseDOM: [{ tag: "br" }],
      toDOM: () => ["br"],
    },
  },
  marks: {
    underline: { parseDOM: [{ tag: "u" }], toDOM: () => ["u", 0] },
    strike: { parseDOM: [{ tag: "s" }], toDOM: () => ["s", 0] },
    type: {
      attrs: { family: { default: null }, size: { default: null } },
      toDOM(mark) {
        const { fontFamily, fontSize } = fontStyle(
          mark.attrs.family,
          mark.attrs.size,
        );
        return [
          "span",
          { style: "font-family:" + fontFamily + ";font-size:" + fontSize },
          0,
        ];
      },
    },
    strong: {
      parseDOM: [
        { tag: "strong" },
        { tag: "b" },
        {
          style: "font-weight",
          getAttrs: (v) => (/^(bold|[6-9]00)$/.test(v) ? null : false),
        },
      ],
      toDOM: () => ["strong", 0],
    },
    em: {
      parseDOM: [{ tag: "em" }, { tag: "i" }, { style: "font-style=italic" }],
      toDOM: () => ["em", 0],
    },
  },
});
function seed(lang) {
  const [title, meta, para, sub, a, b] = example(lang).doc;
  const text = (s) => [{ type: "text", text: s }],
    p = (s) => ({ type: "paragraph", content: text(s) }),
    li = (s) => ({ type: "list_item", content: [p(s)] });
  return {
    doc: {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 1 }, content: text(title) },
        p(meta),
        p(para),
        { type: "heading", attrs: { level: 2 }, content: text(sub) },
        { type: "bullet_list", content: [li(a), li(b)] },
      ],
    },
    anchor: 1,
  };
}
export function create({ toolbar, main, caption, tr, draft, lang, onTitle }) {
  let data = draft.load(() => seed(lang)),
    doc;
  try {
    doc = schema.nodeFromJSON(data.doc);
    doc.check();
  } catch {
    draft.backup();
    data = seed(lang);
    doc = schema.nodeFromJSON(data.doc);
  }
  const paper = el("div", "wb-doc-page"),
    scroller = el("div", "wb-doc-scroll");
  const ruler = el("div", "wb-ruler");
  ruler.setAttribute("aria-hidden", "true");
  scroller.append(ruler, paper);
  main.append(scroller);
  let view;
  const run = (cmd) => {
    if (cmd(view.state, view.dispatch, view)) view.focus();
  };
  const style = select(
    tr("blockStyle"),
    [
      ["p", tr("paragraph")],
      ["1", tr("h1")],
      ["2", tr("h2")],
    ],
    "p",
    (type) => {
      const a = view.state.selection.$from.parent.attrs.align || "left";
      run(
        type === "p"
          ? setBlockType(schema.nodes.paragraph, { align: a })
          : setBlockType(schema.nodes.heading, {
              level: Number(type),
              align: a,
            }),
      );
    },
  );
  const cmd = (key, glyph, action) => button(tr(key), glyph, () => run(action));
  function toggleList(type) {
    return (st, send) => {
      const start = st.selection.$from;
      for (let i = start.depth; i > 0; i--) {
        const n = start.node(i);
        if (
          n.type !== schema.nodes.bullet_list &&
          n.type !== schema.nodes.ordered_list
        )
          continue;
        if (n.type === type)
          return liftListItem(schema.nodes.list_item)(st, send);
        send(st.tr.setNodeMarkup(start.before(i), type));
        return true;
      }
      return wrapInList(type)(st, send);
    };
  }
  function align(value) {
    return (st, send) => {
      let tx = st.tr;
      st.doc.nodesBetween(st.selection.from, st.selection.to, (n, pos) => {
        if (n.isTextblock && n.attrs.align !== value)
          tx.setNodeMarkup(pos, null, { ...n.attrs, align: value });
      });
      if (tx.docChanged) send(tx);
      return true;
    };
  }
  const bold = cmd("bold", "B", toggleMark(schema.marks.strong)),
    italic = cmd("italic", "I", toggleMark(schema.marks.em));
  bold.classList.add("wb-bold");
  italic.classList.add("wb-italic");
  const back = cmd("undo", "↶", undo),
    forward = cmd("redo", "↷", redo);
  const list = cmd("bullets", "• ≡", toggleList(schema.nodes.bullet_list)),
    order = cmd("numbered", "1 ≡", toggleList(schema.nodes.ordered_list));
  const alignmentSelect = select(
    tr("layout"),
    aligns.map((value, i) => [
      value,
      tr(["alignLeft", "alignCenter", "alignRight"][i]),
    ]),
    "left",
    (value) => run(align(value)),
  );
  const finder = searchBar(tr, false, {
    focus: () => view.focus(),
    next(q, reverse) {
      if (!q) return false;
      const hits = [];
      const needle = q.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g, "\\$&");
      view.state.doc.descendants((node, pos) => {
        if (!node.isTextblock) return;
        const text = node.textBetween(0, node.content.size, "", "\n");
        for (const match of text.matchAll(new RegExp(needle, "giu")))
          hits.push([
            pos + 1 + match.index,
            pos + 1 + match.index + match[0].length,
          ]);
        return false;
      });
      const s = view.state.selection;
      const hit = reverse
        ? (hits.filter((h) => h[1] <= s.from).at(-1) ?? hits.at(-1))
        : (hits.find((h) => h[0] >= s.to) ?? hits[0]);
      if (!hit) return false;
      view.dispatch(
        view.state.tr
          .setSelection(TextSelection.create(view.state.doc, ...hit))
          .scrollIntoView(),
      );
      view.focus();
      return true;
    },
  });
  main.prepend(finder.row);
  const underline = cmd("underline", "U", toggleMark(schema.marks.underline));
  underline.style.textDecoration = "underline";
  const strike = cmd("strike", "abc", toggleMark(schema.marks.strike));
  strike.style.textDecoration = "line-through";
  const type = schema.marks.type;
  const fonts = fontPicker(tr, (changes) => {
    const { state } = view,
      { from, to, empty, $from } = state.selection;
    const tx = state.tr;
    if (empty) {
      const prior = type.isInSet(state.storedMarks || $from.marks());
      tx.addStoredMark(type.create({ ...prior?.attrs, ...changes }));
    } else {
      state.doc.nodesBetween(from, to, (node, pos) => {
        if (!node.isText) return;
        const mark = type.create({
          ...type.isInSet(node.marks)?.attrs,
          ...changes,
        });
        tx.addMark(
          Math.max(from, pos),
          Math.min(to, pos + node.nodeSize),
          mark,
        );
      });
    }
    view.dispatch(tx);
    view.focus();
  });
  const clear = tool(tr("clearStyle"), "erase", () => {
    const {
      tr: tx,
      selection: { from, to, empty },
    } = view.state;
    view.dispatch(empty ? tx.setStoredMarks([]) : tx.removeMark(from, to));
    view.focus();
  });
  const justify = alignTools(tr, (value) => run(align(value)));
  const gallery = ["paragraph", "h1", "h2"].map((key, i) => {
    const b = button(tr(key), null, () => {
      style.value = i ? String(i) : "p";
      style.dispatchEvent(new Event("change"));
    });
    b.classList.add("wb-sample");
    b.prepend(el("span", "", "AaBbCc"));
    return b;
  });
  const insert = (value) => {
    view.dispatch(view.state.tr.insertText(value).scrollIntoView());
    view.focus();
  };
  const insertTools = [
    ribbonGroup(
      tr("dateTime"),
      tool(
        tr("insertDate"),
        "date",
        () => insert(new Date().toLocaleDateString(lang)),
        true,
      ),
      tool(
        tr("insertTime"),
        "clock",
        () => insert(new Date().toLocaleTimeString(lang)),
        true,
      ),
    ),
    ribbonGroup(
      tr("symbols"),
      ...["✓", "○", "→", "※", "★", "—"].map((value) =>
        button(value, value, () => insert(value)),
      ),
    ),
    ribbonGroup(
      tr("paraGroup"),
      button(tr("lineBreak"), null, () => {
        view.dispatch(
          view.state.tr
            .replaceSelectionWith(schema.nodes.hard_break.create())
            .scrollIntoView(),
        );
        view.focus();
      }),
    ),
  ];
  toolbar.append(
    ribbonGroup(
      tr("font"),
      stack(fonts.controls, row(bold, italic, underline, strike, clear)),
    ),
    ribbonGroup(
      tr("paraGroup"),
      stack(row(list, order, alignmentSelect), row(...justify.buttons)),
    ),
    ribbonGroup(tr("styles"), style, ...gallery),
    ribbonGroup(tr("editGroup"), tool(tr("find"), "find", finder.open, true)),
  );
  const item = schema.nodes.list_item;
  const plugins = [
    history(),
    keymap({
      "Mod-z": undo,
      "Mod-y": redo,
      "Shift-Mod-z": redo,
      "Mod-b": toggleMark(schema.marks.strong),
      "Mod-i": toggleMark(schema.marks.em),
      "Mod-u": toggleMark(schema.marks.underline),
      Enter: splitListItem(item),
      "Mod-]": sinkListItem(item),
      "Mod-[": liftListItem(item),
      "Shift-Enter": (state, send) => {
        send(state.tr.replaceSelectionWith(schema.nodes.hard_break.create()));
        return true;
      },
    }),
    keymap(baseKeymap),
  ];
  const savedPos = clamp(
    Number(data.anchor) || 1,
    1,
    Math.max(1, doc.content.size - 1),
  );
  view = new EditorView(paper, {
    state: EditorState.create({
      doc,
      plugins,
      selection: TextSelection.near(doc.resolve(savedPos)),
    }),
    attributes: {
      "aria-label": tr("documentContent"),
      role: "textbox",
      "aria-multiline": "true",
      spellcheck: "true",
    },
    handleDOMEvents: {
      keydown: (_, e) => {
        if (hotkey(e, "f")) {
          e.preventDefault();
          finder.open();
          return true;
        }
        return false;
      },
    },
    dispatchTransaction(transaction) {
      const state = view.state.apply(transaction);
      view.updateState(state);
      if (transaction.docChanged) {
        data = { doc: state.doc.toJSON(), anchor: state.selection.anchor };
        draft.change(data);
      } else data.anchor = state.selection.anchor;
      update();
    },
  });
  function update() {
    const state = view.state,
      marks = state.storedMarks || state.selection.$from.marks(),
      block = state.selection.$from.parent;
    style.value =
      block.type === schema.nodes.heading ? String(block.attrs.level) : "p";
    alignmentSelect.value = block.attrs.align || "left";
    setPressed(
      bold,
      marks.some((m) => m.type === schema.marks.strong),
    );
    setPressed(
      italic,
      marks.some((m) => m.type === schema.marks.em),
    );
    setPressed(underline, schema.marks.underline.isInSet(marks));
    setPressed(strike, schema.marks.strike.isInSet(marks));
    fonts.update(type.isInSet(marks)?.attrs);
    justify.update(alignmentSelect.value);
    gallery.forEach((b, i) => setPressed(b, i === style.selectedIndex));
    const ancestors = [];
    for (let i = 0; i <= state.selection.$from.depth; i++)
      ancestors.push(state.selection.$from.node(i).type);
    setPressed(list, ancestors.includes(schema.nodes.bullet_list));
    setPressed(order, ancestors.includes(schema.nodes.ordered_list));
    back.disabled = !undo(state);
    forward.disabled = !redo(state);
    onTitle?.(
      state.doc.firstChild?.textContent?.slice(0, 80) || tr("document"),
    );
    caption.textContent =
      tr("document") +
      "  ·  " +
      Array.from(state.doc.textContent).length +
      " " +
      tr("chars");
  }
  update();
  return {
    quick: [back, forward],
    tabs: [[tr("insertGroup"), insertTools]],
    dispose() {
      view.destroy();
    },
  };
}
