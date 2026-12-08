// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
export { EditorState } from '@codemirror/state';
export { EditorView, lineNumbers, highlightActiveLine, drawSelection, keymap } from '@codemirror/view';
export {
  defaultKeymap,
  history,
  historyKeymap,
  undo,
  redo,
  undoDepth,
  redoDepth,
  isolateHistory,
  indentWithTab,
} from '@codemirror/commands';
export { syntaxHighlighting, HighlightStyle, bracketMatching } from '@codemirror/language';
export { javascript } from '@codemirror/lang-javascript';
export { json } from '@codemirror/lang-json';
export { markdown } from '@codemirror/lang-markdown';
export { tags } from '@lezer/highlight';
