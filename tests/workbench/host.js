// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import { mount } from '/workbench/index.js';
const query = new URLSearchParams(location.search);
let active;
window.workbenchMessages = [];
window.openWorkbench = async (kind, lang = 'en-US') => {
  active?.dispose();
  active = await mount(document.getElementById('workspace'), {
    kind,
    lang,
    storage: localStorage,
    notify: (text) => window.workbenchMessages.push(text),
  });
};
await window.openWorkbench(query.get('kind') || 'document', query.get('lang') || 'en-US');
document.documentElement.dataset.ready = '1';
