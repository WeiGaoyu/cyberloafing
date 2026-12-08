// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const pattern = /^cyberloafing-(\d+\.\d+\.\d+)-windows-x64-setup\.(?:exe|zip)$/;
const api = 'https://api.github.com';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const isCount = n => Number.isSafeInteger(n) && n >= 0;
const metrics = [['stars', 'Stars'], ['forks', 'Forks'], ['downloads', 'Downloads']];
const repoPattern = /^[a-z\d][a-z\d-]*\/[a-z\d_.-]+$/i;

export function apiClient(token, fetcher = fetch, sleep = wait) {
  return async route => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'cyberloafing-metrics', 'X-GitHub-Api-Version': '2022-11-28' };
      if (token) headers.Authorization = 'Bearer ' + token;
      let response;
      try {
        response = await fetcher(api + route, { headers, redirect: 'error', signal: AbortSignal.timeout(20_000) });
      } catch (error) {
        if (attempt === 2) throw error;
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      if (response.ok) return response.json();
      const retryable = [403, 429, 500, 502, 503, 504].includes(response.status);
      const waitSeconds = Number(response.headers.get('retry-after')) || 2 ** attempt;
      if (!retryable || attempt === 2 || waitSeconds > 30) throw new Error('GitHub HTTP ' + response.status);
      await sleep(waitSeconds * 1000);
    }
  };
}

async function* pages(get, route) {
  for (let page = 1; ; page++) {
    const batch = await get(route + '?per_page=100&page=' + page);
    if (!Array.isArray(batch)) throw new Error('Expected GitHub API list');
    yield* batch;
    if (batch.length < 100) break;
  }
}

export async function sample(repo, get, at) {
  if (!repoPattern.test(repo)) throw new Error('Invalid repository');
  const base = '/repos/' + repo;
  const { stargazers_count: stars, forks_count: forks } = await get(base);
  if (!isCount(stars) || !isCount(forks)) throw new Error('Invalid repository counts');
  const byId = new Map();
  for await (const release of pages(get, base + '/releases')) {
    if (typeof release?.draft !== 'boolean' || typeof release?.prerelease !== 'boolean') throw new Error('Invalid release flags');
    if (release.draft !== false || release.prerelease !== false) continue;
    if (!isCount(release.id)) throw new Error('Unexpected release ID');
    for await (const asset of pages(get, base + '/releases/' + release.id + '/assets')) {
      const match = pattern.exec(asset.name);
      if (!match || asset.state !== 'uploaded' || release.tag_name !== 'v' + match[1]) continue;
      if (!isCount(asset.id) || !isCount(asset.download_count)) throw new Error('Invalid asset counts');
      byId.set(asset.id, { id: asset.id, releaseId: release.id, name: asset.name, count: asset.download_count });
    }
  }
  const assets = [...byId.values()].sort((a,b) => a.id - b.id);
  return { date: at.slice(0,10), at, repository: repo, success: true, stars, forks,
    downloads: assets.reduce((n,a) => n + a.count, 0), assets };
}

export function chart(state) {
  const rows = state.samples;
  const begin = rows.length ? Date.parse(rows[0].date) : 0;
  const end = rows.length ? Date.parse(rows.at(-1).date) : 0;
  const width = 780;
  const panes = metrics.map(([key,label], index) => {
    const left = 52 + index * 253, top = 90, bottom = 184, plotWidth = 179;
    const max = Math.max(1, ...rows.map(r => r[key]));
    const points = rows.map(r => [end === begin ? left + plotWidth / 2 : left + (Date.parse(r.date)-begin)/(end-begin)*plotWidth, bottom-r[key]/max*(bottom-top)]);
    const last = points.at(-1);
    return '<g><text x="'+left+'" y="72" class="label">'+label+' · '+(rows.at(-1)?.[key] ?? '—')+'</text>'
      + '<path class="grid" d="M'+left+' '+top+'h'+plotWidth+' M'+left+' '+bottom+'h'+plotWidth+'"/>'
      + '<text class="tick" text-anchor="end" x="'+(left-5)+'" y="'+(top+4)+'">'+max+'</text><text class="tick" text-anchor="end" x="'+(left-5)+'" y="'+bottom+'">0</text>'
      + '<polyline class="line" points="'+points.map(p => p.map(v=>v.toFixed(2)).join(',')).join(' ')+'"/>'
      + (last ? '<circle fill="#1d62aa" cx="'+last[0]+'" cy="'+last[1]+'" r="3.5"/>' : '')
      + '</g>';
  }).join('');
  const stamp = rows.at(-1)?.at ?? 'No successful sample';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="230" viewBox="0 0 780 230" role="img" aria-labelledby="title desc"><title id="title">Stars, forks and installer downloads</title><desc id="desc">Daily official repository API snapshots since first sample. Last successful sample '+stamp+'.</desc><style>text{font:13px system-ui,sans-serif;fill:#172b3a}.heading{font-size:19px;font-weight:650}.label{font-weight:600}.tick{font-size:11px;fill:#526477}.grid{stroke:#dce6ee;fill:none}.line{fill:none;stroke:#1d62aa;stroke-width:2.5}</style><rect width="780" height="230" rx="10" fill="#f7fafd"/><text class="heading" x="24" y="30">Repository activity</text><text x="24" y="50">Since first sample · UTC · '+(state.status.success ? 'Updated ' : 'Stale · last success ')+stamp+'</text>'+panes+'<text x="24" y="214">'+(rows.length ? rows[0].date+' – '+rows.at(-1).date : 'Awaiting first successful sample')+'</text></svg>\n';
}

async function atomic(file, value) {
  const tmp = file + '.' + process.pid + '.tmp';
  await writeFile(tmp,value);
  await rename(tmp,file);
}

export async function update(dir, repo, get, now = new Date()) {
  if (!repoPattern.test(repo)) throw new Error('Invalid repository');
  await mkdir(dir,{recursive:true});
  const file = path.join(dir,'history.json');
  let state = { schema:1, repository:repo, samples:[] };
  try { state = JSON.parse(await readFile(file,'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (state.schema !== 1 || state.repository !== repo || !Array.isArray(state.samples)) throw new Error('Unexpected metrics history');
  const at = now.toISOString();
  try {
    const row = await sample(repo,get,at);
    state.samples = state.samples.filter(old => old.date !== row.date).concat(row).sort((a,b)=>a.date.localeCompare(b.date));
    state.status = { success:true, attemptedAt:at, lastSuccess:state.samples.at(-1).at };
  } catch (error) {
    // Avoid publishing request URLs, tokens or arbitrary server text.
    const httpFailure = /^GitHub HTTP \d{3}$/.test(error.message);
    state.status = { success:false, attemptedAt:at, lastSuccess:state.samples.at(-1)?.at ?? null, reason:httpFailure ? error.message : 'Sampling failed' };
  }
  const csv = ['utc_date,sampled_at,repository,stars,forks,downloads',...state.samples.map(r=>[r.date,r.at,r.repository,r.stars,r.forks,r.downloads].join(','))].join('\n')+'\n';
  await atomic(path.join(dir,'history.csv'), csv);
  await atomic(path.join(dir,'trends.svg'), chart(state));
  await atomic(file, JSON.stringify(state,null,2)+'\n');
  return state.status;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const result = await update(process.argv[2],process.env.GITHUB_REPOSITORY,apiClient(process.env.GITHUB_TOKEN));
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT,'ready=true\n');
  console.log(JSON.stringify(result));
  if (!result.success) process.exitCode = 1;
}
