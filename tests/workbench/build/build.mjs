// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import { build } from 'esbuild';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const assets = resolve(here, '../../../src/ui/workbench');
const result = await build({
  absWorkingDir: here,
  entryPoints: ['document.mjs', 'code.mjs'],
  outdir: join(assets, 'vendor'),
  bundle: true,
  format: 'esm',
  target: 'es2020',
  minify: true,
  metafile: true,
  charset: 'utf8',
  legalComments: 'inline',
  splitting: true,
  chunkNames: 'shared-[hash]',
});
const packages = new Set();
for (const entry of Object.keys(result.metafile.inputs)) {
  const match = entry.match(/node_modules\/(?:.*node_modules\/)?((?:@[^/]+\/)?[^/]+)/);
  if (match) packages.add(match[1]);
}
const notices = [];
for (const name of [...packages].sort()) {
  const dir = join(here, 'node_modules', name);
  const pkg = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
  const license = (await readdir(dir)).find((x) =>
    /^(license|licence|copying)(\.txt|\.md|\.mit|\.license)?$/i.test(x),
  );
  if (!license) throw Error('Locate upstream license for ' + name);
  notices.push(name + ' ' + pkg.version + '\n' + (await readFile(join(dir, license), 'utf8')).trim());
}
await mkdir(join(assets, 'licenses'), { recursive: true });
await writeFile(
  join(assets, 'licenses', 'NOTICES.txt'),
  notices.join('\n\n----------------------------------------\n\n') + '\n',
);
