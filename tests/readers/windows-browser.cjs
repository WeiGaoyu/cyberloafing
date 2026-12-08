// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
// Dev-only acceptance driver. Requires Node and Playwright with a Chromium browser.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const {once}=require('node:events');
const path=require('node:path');
const assert=require('node:assert/strict');
const {makeEpub2}=require('./epub-fixture.cjs');
const root=path.resolve(__dirname,'../..'),samples=path.join(root,'src/ui/readers/samples');
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.txt':'text/plain','.epub':'application/epub+zip'};
async function run(){
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');
    if(!/^\/(?:src\/ui\/readers\/|tests\/readers\/harness\.(?:html|js)$)/.test(url.pathname)){res.writeHead(404).end();return;}
    try{
      const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
      if(!file.startsWith(root+path.sep))throw Error();
      const bytes=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'}).end(bytes);
    }catch{res.writeHead(404).end();}
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  let browser,page;
  try{
    const channel=process.env.READER_BROWSER_CHANNEL||'msedge';
    browser=await chromium.launch({channel,headless:true});
    page=await browser.newPage({viewport:{width:760,height:520}});
    page.setDefaultTimeout(9000);
    const errors=[],outgoing=[];page.on('pageerror',error=>errors.push(error.message));
    page.on('request',req=>{if(!req.url().startsWith('http://127.0.0.1:') && !req.url().startsWith('blob:'))outgoing.push(req.url());});
    const origin='http://127.0.0.1:'+server.address().port;
    await page.goto(origin+'/tests/readers/harness.html');
    const btn=name=>page.getByRole('button',{name,exact:true});
    const frame=()=>page.frameLocator('iframe.r-page');
    async function choose(control,file){
      const choice=page.waitForEvent('filechooser');await btn(control).click();await (await choice).setFiles(file);
    }
    async function waitText(locator,contains){
      await locator.filter({hasText:contains}).first().waitFor({state:'visible'});
    }
    await btn('A notebook by the tide').click();
    await waitText(frame().locator('h1'),'The first mark');
    assert.equal(await page.evaluate(()=>document.querySelector('iframe').contentDocument===null),true);
    assert.equal(await page.locator('iframe').getAttribute('sandbox'),'allow-scripts');
    await btn('Find in chapter').click();
    await page.getByRole('searchbox').fill('water');await waitText(page.locator('.r-findbar output'),/1 \/ [1-9]/);
    await btn('Close').click();await btn('Next chapter').click();await waitText(frame().locator('h1'),'borrowed');
    await btn('Reading tools').click();await btn('Add bookmark').click();await btn('Close').click();
    await page.evaluate(()=>window.openReader('comic'));await page.evaluate(()=>window.openReader('novel'));
    await waitText(frame().locator('h1'),'borrowed');
    await btn('Reading tools').click();await waitText(page.locator('.r-mark'),'borrowed');await btn('Close').click();
    console.log('PASS EPUB 3 navigation, isolated origin, search, bookmark and remount');
    await btn('Back to shelf').click();
    const older=await makeEpub2(await readFile(path.join(samples,'bottle-01.png')));
    await choose('Import book',{name:'shore.edition.epub',mimeType:'application/epub+zip',buffer:older});
    await waitText(frame().locator('h2'),'The shore');
    await waitText(frame().locator('em'),'weather log');
    await frame().locator('img[alt="The lighthouse"][src^="blob:"]').waitFor();
    assert.equal(await frame().locator('a[href]').count(),0);
    assert.equal(await frame().locator('title').textContent(),'cyberloafing');
    assert.equal(await frame().locator('script').count(),1);
    assert.equal(await page.locator('.r-toc option').first().textContent(),'The shore');
    console.log('PASS EPUB 2 NCX, inline formatting, offline illustration and disabled publisher script/network');
    await btn('Back to shelf').click();
    await choose('Import book',{name:'shore.txt',mimeType:'text/plain',buffer:Buffer.from('Chapter 1\n\n'+('Walking along the shore.\n'.repeat(120))+'\nChapter 2\n\nA new day.')});
    await waitText(frame().locator('h2'),'Chapter 1');
    const content=()=>page.frames().find(f=>f.url().endsWith('/readers/viewer.html'));
    const wheel=async (selector,delta,ctrl=false)=>{
      const box=await page.locator(selector).boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
      if(ctrl) await page.keyboard.down('Control');
      try { await page.mouse.wheel(0,delta); } finally { if(ctrl)await page.keyboard.up('Control'); }
    };
    await frame().locator('h2').click();
    await page.keyboard.press('ArrowRight');await content().waitForFunction(()=>scrollY>innerHeight*.6);
    await page.keyboard.press('ArrowLeft');await content().waitForFunction(()=>scrollY<2);
    await btn('Reading tools').click();
    await page.getByRole('combobox',{name:'Page-turn keys'}).selectOption('verticalKeys');
    await page.getByRole('combobox',{name:'Mouse wheel'}).selectOption('wheelPages');
    await btn('Close').click();
    await page.keyboard.press('ArrowDown');await content().waitForFunction(()=>scrollY>innerHeight*.6);
    await page.keyboard.press('ArrowUp');await content().waitForFunction(()=>scrollY<2);
    const topLayout=await page.evaluate(()=>innerWidth);
    await wheel('iframe.r-page',-120,true);
    await content().waitForFunction(()=>getComputedStyle(document.body).fontSize==='19px');
    assert.equal(await page.evaluate(()=>innerWidth),topLayout);
    await wheel('iframe.r-page',120,true);
    await content().waitForFunction(()=>getComputedStyle(document.body).fontSize==='18px');
    await wheel('iframe.r-page',120);await content().waitForFunction(()=>scrollY>innerHeight*.6);
    await content().evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
    await page.keyboard.press('ArrowDown');await waitText(frame().locator('h2'),'Chapter 2');
    await content().evaluate(()=>scrollTo(0,0));
    await page.waitForTimeout(250);await page.keyboard.press('ArrowUp');
    await waitText(frame().locator('h2'),'Chapter 1');
    await content().waitForFunction(()=>document.documentElement.scrollHeight-scrollY-innerHeight<3);
    await btn('Reading tools').click();
    assert.equal(await page.getByRole('combobox',{name:'Page-turn keys'}).inputValue(),'verticalKeys');
    await page.getByRole('combobox',{name:'Page-turn keys'}).selectOption('noArrowKeys');
    await btn('Close').click();
    await page.reload();await waitText(frame().locator('h2'),'Chapter 1');await btn('Reading tools').click();
    assert.equal(await page.getByRole('combobox',{name:'Page-turn keys'}).inputValue(),'noArrowKeys');
    assert.equal(await page.getByRole('combobox',{name:'Mouse wheel'}).inputValue(),'wheelPages');
    await btn('Close').click();
    console.log('PASS novel horizontal/vertical page turns, chapter boundaries, wheel paging, Ctrl+wheel font size and saved preferences');
    await frame().locator('p').nth(54).scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>{const id=JSON.parse(localStorage.getItem('reader.v1.novel.last'));const p=JSON.parse(localStorage.getItem('reader.v1.novel.progress.'+id));return p?.offset>=0 && Number(p.key?.slice(1))>400;});
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('reader.v1.novel.progress.'+JSON.parse(localStorage.getItem('reader.v1.novel.last')))));
    await page.reload();await waitText(frame().locator('h2'),'Chapter 1');
    await page.frames().find(f=>f.url().endsWith('/readers/viewer.html')).waitForFunction(()=>scrollY>400);
    await page.waitForFunction(()=>{const id=JSON.parse(localStorage.getItem('reader.v1.novel.last'));return Number(JSON.parse(localStorage.getItem('reader.v1.novel.progress.'+id)).key.slice(1))>400;});
    assert.ok(saved.key.startsWith('t'));
    const originalId=await page.evaluate(()=>JSON.parse(localStorage.getItem('reader.v1.novel.last')));
    await btn('Back to shelf').click();
    await page.evaluate(async id=>{const {deleteBook}=await import('/src/ui/readers/shelf.js');await deleteBook(id);},originalId);
    await choose('Import book',{name:'shore-again.txt',mimeType:'text/plain',buffer:Buffer.from('Chapter 1\n\n'+('Walking along the shore.\n'.repeat(120))+'\nChapter 2\n\nA new day.')});
    await waitText(frame().locator('h2'),'Chapter 1');
    await page.frames().find(f=>f.url().endsWith('/readers/viewer.html')).waitForFunction(()=>scrollY>400);
    await page.waitForFunction(id=>JSON.parse(localStorage.getItem('reader.v1.novel.last'))===id,originalId);
    await page.waitForFunction(id=>Number(JSON.parse(localStorage.getItem('reader.v1.novel.progress.'+id)).key.slice(1))>400,originalId);
    await btn('Back to shelf').click();
    await choose('Import book',{name:'gb.txt',mimeType:'text/plain',buffer:Buffer.from([0xd6,0xd0,0xce,0xc4])});
    await page.getByRole('dialog').waitFor();await page.getByRole('combobox',{name:'Text encoding'}).selectOption('gb18030');
    await btn('Import').click();await waitText(frame().locator('p'),'中文');
    console.log('PASS TXT file picker, semantic position after reload, Chinese encoding preview');
    await btn('Back to shelf').click();
    await page.evaluate(()=>{
      const transfer=new DataTransfer();transfer.items.add(new File(['Chapter 1\n\nA bird at the window.'],'window.txt',{type:'text/plain'}));
      document.querySelector('.reader-shell').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));
    });
    await waitText(frame().locator('p'),'A bird at the window.');
    console.log('PASS drag and drop TXT import');
    const session=await page.context().newCDPSession(page),area=await page.locator('iframe.r-page').boundingBox();
    const drag={x:Math.round(area.x+area.width/2),y:Math.round(area.y+area.height/2),data:{items:[],files:[path.join(samples,'tide.en.txt')],dragOperationsMask:1}};
    for(const type of ['dragEnter','dragOver','drop'])await session.send('Input.dispatchDragEvent',{type,...drag});
    await session.detach();await waitText(frame().locator('p'),'A notebook by the tide');await btn('Next chapter').click();await waitText(frame().locator('h2'),'The first mark');
    console.log('PASS trusted file drop inside isolated reading frame, recovery after copying the same title again');
    await page.evaluate(()=>window.openReader('comic'));
    await btn('A bottle at sea').click();await page.locator('canvas.r-image').waitFor();
    assert.equal(await page.locator('canvas.r-image').getAttribute('width'),'610');
    const initialWidth=(await page.locator('canvas.r-image').boundingBox()).width;
    await wheel('.r-comic-stage',-120,true);await waitText(btn('Reading tools'),'125%');
    assert.ok((await page.locator('canvas.r-image').boundingBox()).width>initialWidth*1.15);
    assert.equal(await page.locator('.r-toc').inputValue(),'0');
    await wheel('.r-comic-stage',120,true);await waitText(btn('Reading tools'),'100%');
    assert.equal(await page.evaluate(()=>innerWidth),topLayout);
    await btn('Reading tools').click();
    await page.getByRole('combobox',{name:'Zoom',exact:true}).selectOption('250');
    await btn('Close').click();
    const anchorPoint=async()=>page.locator('.r-comic-stage').evaluate(stage=>{
      const rect=stage.getBoundingClientRect(),canvas=stage.querySelector('canvas').getBoundingClientRect();
      return [(rect.left+rect.width/2-canvas.left)/canvas.width,(rect.top+rect.height/2-canvas.top)/canvas.height];
    });
    await page.locator('.r-comic-stage').evaluate(stage=>stage.scrollTo((stage.scrollWidth-stage.clientWidth)/2,(stage.scrollHeight-stage.clientHeight)/2));
    const point=await anchorPoint();
    await wheel('.r-comic-stage',-120,true);await waitText(btn('Reading tools'),'300%');
    const kept=await anchorPoint();
    assert.ok(point.every((n,i)=>Math.abs(n-kept[i])<.02),'enlarged panel stays under the pointer');
    await btn('Reading tools').click();
    await page.getByRole('combobox',{name:'Zoom',exact:true}).selectOption('100');
    await btn('Close').click();
    await btn('Next page').click();await waitText(page.locator('.r-footer output'),'2 / 3');
    await btn('Reading tools').click();await page.getByRole('combobox',{name:'Page direction'}).selectOption('rtl');
    await btn('Close').click();await page.locator('.r-comic-stage').press('ArrowLeft');
    await waitText(page.locator('.r-footer output'),'3 / 3');
    await btn('Reading tools').click();await page.getByRole('combobox',{name:'Reading mode'}).selectOption('strip');
    await btn('Close').click();await page.locator('.r-strip canvas').first().waitFor();
    await page.locator('.r-toc').selectOption('1');await waitText(page.locator('.r-footer output'),'2 / 3');
    await page.evaluate(()=>window.openReader('novel'));await page.evaluate(()=>window.openReader('comic'));
    await waitText(page.locator('.r-footer output'),'2 / 3');
    const strip=page.locator('.r-slot').nth(1);
    const before=(await strip.boundingBox()).width;
    await wheel('.r-comic-stage',-120,true);await waitText(btn('Reading tools'),'125%');
    assert.ok((await strip.boundingBox()).width>before*1.15);
    await page.evaluate(()=>window.openReader('novel'));await page.evaluate(()=>window.openReader('comic'));
    await waitText(btn('Reading tools'),'125%');
    assert.equal(await page.locator('.r-toc').inputValue(),'1');
    console.log('PASS comic Ctrl+wheel zooms single pages and continuous strips, keeps the reading page and remembers scale');
    console.log('PASS CBZ decoding, actual canvas, RTL navigation, strip layout and saved page');
    await btn('Back to shelf').click();await choose('Image folder',samples);await page.locator('canvas.r-image').first().waitFor();
    assert.equal(await page.locator('.r-toc option').count(),3);
    await btn('Back to shelf').click();await choose('Import comic',{name:'broken.cbz',mimeType:'application/zip',buffer:Buffer.from('short')});
    await page.waitForFunction(()=>window.events.some(e=>typeof e==='string'&&e.includes('damaged')));
    const raster=await page.evaluate(async()=>{
      const {bitmapFor,inspectImage}=await import('/src/ui/readers/images.js');
      const cv=document.createElement('canvas');cv.width=36;cv.height=12;
      cv.getContext('2d').fillRect(0,0,12,12);
      const webp=await new Promise(r=>cv.toBlob(r,'image/webp'));
      const jpg=await new Promise(r=>cv.toBlob(r,'image/jpeg'));
      const exif=new Uint8Array([255,225,0,34,69,120,105,102,0,0,77,77,0,42,0,0,0,8,0,1,1,18,0,3,0,0,0,1,0,6,0,0,0,0,0,0]);
      const rotated=new Blob([jpg.slice(0,2),exif,jpg.slice(2)],{type:'image/jpeg'});
      const info=inspectImage(new Uint8Array(await rotated.arrayBuffer())),p=await bitmapFor(rotated),w=await bitmapFor(webp);
      const result=[info.orientation,p.bitmap.width,p.bitmap.height,w.bitmap.width,w.bitmap.height];p.bitmap.close();w.bitmap.close();return result;
    });
    assert.deepEqual(raster,[6,12,36,36,12]);
    await page.setViewportSize({width:360,height:240});await page.evaluate(()=>window.openReader('novel','zh-CN'));await btn('返回书架').click();
    await btn('潮汐观测手记').click();await waitText(frame().locator('h1'),'水线');
    await btn('阅读选项').click();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(outgoing,[]);assert.deepEqual(errors,[]);
    console.log('PASS real folder upload, failed import recovery, WebP, EXIF rotation, 360×240 Chinese layout');
    console.log('Browser '+browser.version()+' · all requests local');
  }catch(e){
    if(page){console.error('Reader events',await page.evaluate(()=>window.events).catch(()=>[]));console.error('Visible text',(await page.locator('body').innerText().catch(()=>'' )).slice(0,500));}
    throw e;
  }finally{await browser?.close();server.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
