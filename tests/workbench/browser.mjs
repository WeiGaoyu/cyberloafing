// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve, sep, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)),
  assets = resolve(here, '../../src/ui/workbench');
const require = createRequire(import.meta.url);
let chromium;
if (process.env.PLAYWRIGHT_MODULE) ({ chromium } = require(process.env.PLAYWRIGHT_MODULE));
else {
  try {
    ({ chromium } = require('playwright'));
  } catch {
    ({ chromium } = require(resolve(dirname(process.execPath), '../node_modules/playwright')));
  }
}
let server, browser, url, context, page, errors;
before(async () => {
  server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      let file;
      if (path === '/') file = join(here, 'host.html');
      else if (path === '/test-host.js') file = join(here, 'host.js');
      else if (path.startsWith('/workbench/')) {
        file = resolve(assets, '.' + decodeURIComponent(path.slice('/workbench'.length)));
        if (!file.startsWith(assets + sep)) throw Error();
      } else throw Error();
      if (!(await stat(file)).isFile()) throw Error();
      const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[extname(file)];
      res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  url = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({
    headless: true,
    ...(process.env.WORKBENCH_BROWSER
      ? { executablePath: process.env.WORKBENCH_BROWSER }
      : process.platform === 'win32'
        ? { channel: 'msedge' }
        : {}),
  });
  context = await browser.newContext({ viewport: { width: 760, height: 520 }, locale: 'en-US' });
  await context.route('**/*', (route) =>
    route
      .request()
      .url()
      .startsWith(url + '/')
      ? route.continue()
      : route.abort(),
  );
  page = await context.newPage();
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(6500);
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((r) => server.close(r));
  assert.deepEqual(errors ?? [], []);
});
async function open(kind, lang = 'en-US') {
  await page.goto(url + '/?kind=' + kind + '&lang=' + lang);
  await page.waitForSelector('html[data-ready="1"]');
}
async function remount(kind, lang = 'en-US') {
  await page.evaluate(([k, l]) => window.openWorkbench(k, l), [kind, lang]);
}
async function shot(name) {
  if (!process.env.WORKBENCH_QA_IMAGES) return;
  await mkdir(process.env.WORKBENCH_QA_IMAGES, { recursive: true });
  await page.screenshot({ path: join(process.env.WORKBENCH_QA_IMAGES, name + '.png') });
}
test('document edits, formats, searches, undoes and restores through a locale switch', async () => {
  await open('document');
  await shot('document');
  const doc = page.getByRole('textbox', { name: 'Document text', exact: true });
  await doc.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.insertText('Field journal returned to the pier.');
  await page.keyboard.press('Control+a');
  await page.getByRole('button', { name: 'Bold', exact: true }).click();
  assert.match(await doc.innerHTML(), /<strong>/);
  await page.getByLabel('Paragraph style').selectOption('1');
  assert.equal(await doc.locator('h1').count(), 1);
  await page.getByLabel('Layout', { exact: true }).selectOption('center');
  assert.match(await doc.innerHTML(), /text-align: center/);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.doesNotMatch(await doc.innerHTML(), /text-align: center/);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  assert.match(await doc.innerHTML(), /text-align: center/);
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search text' }).fill('pier');
  await page.getByRole('button', { name: 'Find next', exact: true }).click();
  assert.equal(await page.evaluate(() => getSelection().toString()), 'pier');
  await remount('sheet');
  await remount('document', 'zh-CN');
  assert.match(await page.getByRole('textbox', { name: '文档正文' }).innerText(), /journal returned/);
});
test('sheet formulas, rectangular clipboard, headers, resizing and in-progress edits survive a switch', async () => {
  await open('sheet');
  await shot('sheet');
  const cell = (id) => page.locator('[data-id="' + id + '"]');
  assert.match(await cell('D5').innerText(), /104/);
  await cell('B2').dblclick();
  await page.getByRole('textbox', { name: 'Edit cell', exact: true }).fill('5');
  await page.keyboard.press('Enter');
  assert.match(await cell('D5').innerText(), /128/);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.match(await cell('D5').innerText(), /104/);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  assert.match(await cell('D5').innerText(), /128/);
  await cell('A7').click();
  await page.locator('.wb-grid-scroll').evaluate((grid) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', '2\t4\n3\t=SUM(A7:B7)');
    grid.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  assert.equal(await cell('B8').innerText(), '6');
  assert.equal(await page.locator('[role="gridcell"][aria-selected=true]').count(), 4);
  await page.locator('th[data-col="1"]').click();
  assert.equal(await page.locator('td[aria-selected=true]').count(), 28);
  const grip = page.locator('th[data-col="0"] .wb-col-handle');
  const before = await cell('A1').boundingBox();
  await grip.focus();
  await page.keyboard.press('ArrowRight');
  assert.ok((await cell('A1').boundingBox()).width > before.width);
  await cell('E3').dblclick();
  await page.getByRole('textbox', { name: 'Edit cell', exact: true }).fill('immediate draft');
  await remount('code');
  await remount('sheet', 'zh-CN');
  assert.equal(await cell('E3').innerText(), 'immediate draft');
});
test('slide navigation, editable text, object drag/resize, undo, add/delete and draft', async () => {
  await open('slides');
  await shot('slides');
  await page.getByRole('button', { name: 'Slide 2', exact: true }).click();
  const text = page.locator('.wb-canvas .wb-slide-text').first();
  await text.dblclick();
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Paper trail');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Add shape', exact: true }).click();
  let shape = page.locator('.wb-canvas .wb-object-selected');
  const start = await shape.boundingBox();
  await page.mouse.move(start.x + 12, start.y + 12);
  await page.mouse.down();
  await page.mouse.move(start.x + 42, start.y + 32, { steps: 5 });
  await page.mouse.up();
  const moved = await shape.boundingBox();
  assert.ok(moved.x > start.x + 20);
  const corner = await shape.locator('.wb-object-resize').boundingBox();
  await page.mouse.move(corner.x + 4, corner.y + 4);
  await page.mouse.down();
  await page.mouse.move(corner.x + 38, corner.y + 20, { steps: 5 });
  await page.mouse.up();
  assert.ok((await shape.boundingBox()).width > moved.width + 20);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.ok(Math.abs((await shape.boundingBox()).width - moved.width) < 2);
  await page.getByRole('button', { name: 'New slide', exact: true }).click();
  assert.equal(await page.locator('.wb-slide-link').count(), 3);
  await page.getByRole('button', { name: 'Delete slide', exact: true }).click();
  assert.equal(await page.locator('.wb-slide-link').count(), 2);
  await remount('code');
  await remount('slides', 'zh-CN');
  await page.getByRole('button', { name: '幻灯片 2', exact: true }).click();
  assert.match(await page.locator('.wb-canvas').innerText(), /Paper trail/);
});
test('code edits, syntax, file tabs, find/replace and undo history per file', async () => {
  await open('code');
  await shot('code');
  const code = page.locator('.cm-content');
  assert.ok((await page.locator('.cm-gutterElement').count()) > 1);
  assert.ok((await code.locator('.cm-line span').count()) > 0);
  await code.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('\nconst sample = "river river";');
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search text' }).fill('river');
  await page.getByRole('textbox', { name: 'Replace with' }).fill('pier');
  await page.getByRole('button', { name: 'Replace all', exact: true }).click();
  assert.match(await code.innerText(), /pier pier/);
  await page.getByRole('tab', { name: 'notes.md' }).click();
  await page.getByRole('tab', { name: 'journal.js' }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.match(await code.innerText(), /river river/);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  assert.match(await code.innerText(), /pier pier/);
  await page.getByRole('button', { name: 'New file', exact: true }).click();
  await page.getByRole('textbox', { name: 'File name' }).fill('ideas.md');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await code.click();
  await page.keyboard.insertText('A local draft.');
  await remount('code', 'zh-CN');
  assert.equal(await page.getByRole('tab', { selected: true }).innerText(), 'ideas.md');
  assert.match(await code.innerText(), /A local draft/);
});
test('ribbon, workbook title, speaker notes and Explorer operate on the live draft', async () => {
  await open('document');
  await page.getByRole('button', {name:'View',exact:true}).click();
  await page.getByRole('button',{name:'Zoom in',exact:true}).click();
  assert.equal(await page.locator('.wb-zoom-value').innerText(),'110%');
  await page.getByRole('button',{name:'Ruler',exact:true}).click();
  assert.equal(await page.locator('.wb-ruler').isVisible(),false);
  await remount('sheet');
  const sheet=page.getByRole('textbox',{name:'Rename sheet'});
  await sheet.fill('Lunch budget'); await sheet.press('Enter');
  await remount('slides');
  await page.locator('.wb-slide-notes summary').click();
  await page.getByRole('textbox',{name:'Speaker notes'}).fill('Pause at the pier');
  await remount('sheet');
  assert.equal(await sheet.inputValue(),'Lunch budget');
  await remount('slides');
  await page.locator('.wb-slide-notes summary').click();
  assert.equal(await page.getByRole('textbox',{name:'Speaker notes'}).inputValue(),'Pause at the pier');
  await remount('code');
  const tree=page.locator('.wb-file-list');
  const toggle=page.getByRole('button',{name:'Toggle file explorer'});
  await toggle.click(); assert.equal(await tree.isVisible(),false);
  await toggle.click(); assert.equal(await tree.isVisible(),true);
  await page.getByRole('button',{name:'Search current file'}).click();
  assert.equal(await page.getByRole('textbox',{name:'Search text'}).isVisible(),true);
});
test('workbook upgrades single sheets, keeps worksheets independent and restores active sheet', async () => {
  await open('sheet');
  await page.evaluate(() => localStorage.setItem('workbench.v1.sheet',JSON.stringify({
    version:1, data:{name:'Survey',rows:28,cols:10,cells:{A1:{v:'7'}},widths:{},heights:{},anchor:[0,0]}
  })));
  await open('sheet');
  const cell=page.locator('[data-id=A1]');
  assert.equal(await cell.innerText(),'7');
  await page.getByRole('button',{name:'AutoSum',exact:true}).click();
  assert.equal(await page.locator('[data-id=A2]').innerText(),'7');
  await page.getByRole('button',{name:'New worksheet'}).click();
  assert.equal(await cell.innerText(),'');
  const formula=page.locator('.wb-expression');
  await formula.fill('=6*7');
  await page.getByRole('button',{name:'Enter value'}).click();
  assert.equal(await cell.innerText(),'42');
  await formula.fill('99');
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(await cell.innerText(),'42');
  await page.getByRole('button',{name:'Survey',exact:true}).click();
  assert.equal(await cell.innerText(),'7');
  await remount('document');
  await remount('sheet');
  assert.equal(await cell.innerText(),'7');
  await page.getByRole('button',{name:'Sheet2',exact:true}).click();
  assert.equal(await cell.innerText(),'42');
});
test('live ribbon groups collapse and reopen across window sizes in both languages', async () => {
  for (const lang of ['zh-CN','en-US']) {
    for (const kind of ['document','sheet','slides']) {
      await open(kind,lang);
      for (const width of [1520,900,706,546,360]) {
        await page.setViewportSize({width,height:width<500?350:610});
        const state = await page.locator('.wb-toolbar').evaluate(node =>
          ({extra:node.scrollWidth-node.clientWidth, height:document.querySelector('.wb-stage').clientHeight}));
        assert.ok(state.height>80,JSON.stringify(state));
        if (width>=546) assert.ok(state.extra<=1,kind+' '+lang+' '+width+' overflow '+state.extra);
      }
      const group=page.locator('.wb-compact').first();
      await group.click();
      assert.equal(await page.locator('.wb-group-row:popover-open').count(),1);
      await page.keyboard.press('Escape');
      await page.setViewportSize({width:1200,height:720});
      await page.locator('.wb-group-row').first().waitFor({state:'visible'});
    }
  }
  await open('document');
  await page.locator('.ProseMirror').click();
  await page.keyboard.press('Control+a');
  await page.getByLabel('Font size',{exact:true}).selectOption('18');
  assert.match(await page.locator('.ProseMirror').innerHTML(),/font-size: 18pt/);
  await page.getByRole('button',{name:'Collapse ribbon'}).click();
  assert.equal(await page.locator('.wb-toolbar').isVisible(),false);
  await page.getByRole('button',{name:'Expand ribbon'}).click();
  await remount('slides');
  await page.getByRole('button',{name:'View',exact:true}).click();
  await page.getByRole('button',{name:'Thumbnails'}).click();
  assert.equal(await page.locator('.wb-slides-rail').isVisible(),false);
  await page.locator('.wb-scale').press('ArrowRight');
  assert.equal(await page.locator('.wb-zoom-value').innerText(),'105%');
});
test('four editors fit a 360×240 workspace and keep all tools reachable offline', async () => {
  await page.setViewportSize({ width: 360, height: 240 });
  for (const kind of ['document', 'sheet', 'slides', 'code']) {
    await open(kind, 'zh-CN');
    const width = await page
      .locator('.cl-wb')
      .evaluate((s) => [s.clientWidth, document.documentElement.scrollWidth]);
    assert.equal(width[0], width[1]);
    const more = page.getByRole('button', { name: '更多工具', exact: true });
    if (await more.isVisible()) {
      await more.click();
      assert.equal(await more.getAttribute('aria-expanded'), 'true');
      await more.click();
    }
    assert.ok((await page.locator('.wb-stage').boundingBox()).height > 50);
  }
  await shot('compact-code');
});
