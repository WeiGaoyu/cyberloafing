// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {mount} from '../../src/ui/readers/index.js';
const root=document.querySelector('main');
let pane;
window.events=[];
window.openReader=async(kind,lang='en-US',recentId=null)=>{
  pane?.dispose();
  pane=await mount(root,{kind,lang,recentId,storage:localStorage,notify:s=>window.events.push(s),onRecent:item=>window.events.push(item)});
};
window.flushReader=()=>pane?.flush();
await window.openReader('novel');
