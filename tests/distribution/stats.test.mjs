// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { apiClient, sample, update } from '../../scripts/repo-stats.mjs';

const repo='Example/cyberloafing';
const base='/repos/'+repo;
const release={ id:11, draft:false, prerelease:false, tag_name:'v0.1.0' };
const asset={ id:5, name:'cyberloafing-0.1.0-windows-x64-setup.exe', state:'uploaded', download_count:4 };
function api(stars,downloads=4) {
  return async route=>{
    if (route===base) return {stargazers_count:stars,forks_count:2};
    if(route===base+'/releases?per_page=100&page=1') return Array(99).fill({...release, draft:true}).concat({...release,prerelease:true});
    if(route===base+'/releases?per_page=100&page=2') return [release];
    if(route.endsWith('/11/assets?per_page=100&page=1')) return Array(99).fill({...asset,name:'source.zip'}).concat({...asset,download_count:downloads});
    if(route.endsWith('/11/assets?per_page=100&page=2')) return [
      {...asset,id:19,name:asset.name.replace('.exe','.zip'),download_count:1},
      {...asset,id:21,name:asset.name.replace('0.1.0','9.8.7')},
      {...asset,id:12,state:'new'},{...asset,id:15,name:'SHA256SUMS.txt'}
    ];
    throw new Error('unexpected route '+route);
  };
}
test('pages through releases and assets, filters stable installer names and preserves IDs',async()=>{
  const s=await sample(repo,api(9),'2026-12-08T03:17:00.000Z');
  assert.deepEqual([s.stars,s.forks,s.downloads],[9,2,5]);
  assert.deepEqual(s.assets.map(a=>a.id),[5,19]);
});
test('same-day repeats replace only that UTC date; declines survive; errors retain successful values',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'cyberloafing-metrics-'));
  const now=day=>new Date('2026-12-'+day+'T03:17:00Z');
  await update(dir,repo,api(12,6),now(10)); await update(dir,repo,api(11,4),now(10));
  let svg=await readFile(path.join(dir,'trends.svg'),'utf8');
  assert.match(svg,/Stars · 11/); assert.match(svg,/circle/);
  await update(dir,repo,api(8,2),now(18));
  await update(dir,repo,async()=>{throw new Error('token=private');},now(19));
  const h=JSON.parse(await readFile(path.join(dir,'history.json'),'utf8'));
  assert.deepEqual(h.samples.map(r=>r.stars),[11,8]); assert.deepEqual(h.samples.map(r=>r.downloads),[5,3]);
  assert.equal(h.status.success,false); assert.doesNotMatch(JSON.stringify(h),/private/);
  assert.equal((await readFile(path.join(dir,'history.csv'),'utf8')).trim().split('\n').length,3);
  svg=await readFile(path.join(dir,'trends.svg'),'utf8');
  assert.match(svg,/Stale/); assert.match(svg,/2026-12-18/);
});
test('no release returns zero installers and no artificial samples before first success',async()=>{
  const get=async route=>route===base?{stargazers_count:0,forks_count:0}:[];
  assert.equal((await sample(repo,get,'2026-12-08T03:17:00Z')).downloads,0);
  const dir=await mkdtemp(path.join(tmpdir(),'cyberloafing-nohistory-'));
  await update(dir,repo,async()=>{throw Error('down');});
  const state=JSON.parse(await readFile(path.join(dir,'history.json'),'utf8'));
  assert.equal(state.status.lastSuccess,null); assert.deepEqual(state.samples,[]);
  assert.match(await readFile(path.join(dir,'trends.svg'),'utf8'),/Awaiting first/);
});
test('transient API errors retry, long rate limits return failure to the history writer',async()=>{
  let calls=0,delays=[];
  const client=apiClient('',async()=>++calls===1?new Response('',{status:503}):Response.json({ok:1}),async n=>delays.push(n));
  assert.deepEqual(await client('/repos/x/y'),{ok:1}); assert.deepEqual(delays,[1000]);
  const limited=apiClient('',async()=>new Response('',{status:429,headers:{'Retry-After':'120'}}),async()=>assert.fail());
  await assert.rejects(limited('/repos/x/y'),/HTTP 429/);
});
