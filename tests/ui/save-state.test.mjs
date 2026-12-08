// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import test from 'node:test';
import assert from 'node:assert/strict';
import {PendingSaves} from '../../src/ui/save-state.js';
test('a quota failure in a closed workspace is included in the final close acknowledgement', () => {
  const pending = new PendingSaves(); let available = false; let attempts = 0;
  assert.equal(pending.flushActive('sheet', {flush:()=>false, retryPending:()=>{ attempts++; return available; }}),false);
  assert.equal(pending.flushAll('home', null),false);
  available=true;
  assert.equal(pending.flushAll('home', null),true);
  assert.equal(pending.flushAll('home', null),true);
  assert.equal(attempts,2);
});
test('saving a reopened editor supersedes its stale retry without overwriting current edits', () => {
  const pending = new PendingSaves();
  pending.flushActive('code',{flush:()=>false,retryPending:()=>assert.fail('stale draft')});
  assert.equal(pending.flushAll('code',{flush:()=>true}),true);
  assert.equal(pending.flushAll('home',null),true);
});
