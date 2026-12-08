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
  const last = rows.at(-1);
  const start = rows.length ? Date.parse(rows[0].date) : 0;
  const span = last ? Date.parse(last.date) - start : 0;
  const dateRange = last ? (span ? rows[0].date + ' — ' + last.date : last.date) + ' UTC' : 'Awaiting first successful sample';
  const symbols = [
    'm8 1.4 2 4.1 4.5.7-3.2 3.1.8 4.6L8 11.8l-4.1 2.1.8-4.6-3.2-3.1L6 5.5z',
    'M4 5v2c0 2 4 1 4 4m4-6v2c0 2-4 1-4 4 M4 1.5a1.7 1.7 0 1 0 .01 0 M12 1.5a1.7 1.7 0 1 0 .01 0 M8 11a1.7 1.7 0 1 0 .01 0',
    'M8 1.5v8m-3-3 3 3 3-3M2 10v3.5h12V10',
  ];
  const panels = metrics.map(([key, label], i) => {
    const x = 25 + i * 255;
    const ceiling = rows.reduce((max, row) => Math.max(max, row[key]), 1);
    const points = rows.map(row => [
      x + 4 + (span ? (Date.parse(row.date) - start) / span : 1) * 203,
      153 - (row[key] / ceiling) * 32,
    ]);
    const coords = points.map(pair => pair.map(n => n.toFixed(2)).join(',')).join(' ');
    const point = points.at(-1);
    const value = last ? String(last[key]) : '—';
    return '<g class="metric m' + i + '"><title>' + label + ' · ' + value + '</title>'
      + '<path class="icon" transform="translate(' + x + ',60)" d="' + symbols[i] + '"/>'
      + '<text class="label" x="' + (x + 23) + '" y="73">' + label + '</text>'
      + '<text class="value" x="' + x + '" y="108">' + value + '</text>'
      + '<path class="guide" d="M' + (x + 4) + ' 153h203"/>'
      + (points.length > 1 ? '<polyline class="trend" points="' + coords + '"/>' : '')
      + (point ? '<circle class="point" cx="' + point[0] + '" cy="' + point[1] + '" r="3.7"/>' : '')
      + '</g>';
  }).join('');
  const status = state.status.success ? 'Updated daily' : 'Stale · last successful observation shown';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 780 199" width="780" height="199" role="img" aria-labelledby="title desc">'
    + '<title id="title">Repository activity</title><desc id="desc">Stars, forks and installer downloads from GitHub, with independent trend scales. ' + dateRange + '. ' + status + '.</desc>'
    + '<style>svg{--bg:#fff;--border:#d1d9e0;--text:#1f2328;--muted:#59636e;--grid:#d8dee4;--blue:#0969da;--green:#1a7f37;--purple:#8250df}@media(prefers-color-scheme:dark){svg{--bg:#0d1117;--border:#3d444d;--text:#f0f6fc;--muted:#9198a1;--grid:#30363d;--blue:#58a6ff;--green:#3fb950;--purple:#bc8cff}}text{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;fill:var(--text)}.heading{font-size:17px;font-weight:600}.label,.foot{fill:var(--muted);font-size:13px}.value{font-size:31px;font-weight:600;font-variant-numeric:tabular-nums}.foot{font-size:11.5px}.guide,.div{stroke:var(--grid);fill:none}.guide{stroke-dasharray:2 4}.m0{color:var(--blue)}.m1{color:var(--green)}.m2{color:var(--purple)}.icon,.trend{stroke:currentColor;fill:none;stroke-linecap:round;stroke-linejoin:round}.icon{stroke-width:1.4}.trend{stroke-width:2.2}.point{fill:currentColor}</style>'
    + '<rect x=".5" y=".5" width="779" height="198" rx="8" fill="var(--bg)" stroke="var(--border)"/><text class="heading" x="25" y="30">Repository activity</text>'
    + '<text class="foot" x="754" y="29" text-anchor="end">' + status + '</text><path class="div" d="M1 44h778 M259 58v97 M514 58v97"/>'
    + panels + '<text class="foot" x="25" y="182">' + dateRange + '</text><text class="foot" text-anchor="end" x="754" y="182">GitHub · public API</text></svg>\n';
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
