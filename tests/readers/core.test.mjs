// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {deflateRawSync} from 'node:zlib';
import {openArchive,safePath,crc32} from '../../src/ui/readers/archive.js';
import {inspectImage,naturalOrder,openComic} from '../../src/ui/readers/images.js';
import {decodeTxt,indexTxt} from '../../src/ui/readers/text.js';
import {preferences,contentId} from '../../src/ui/readers/shelf.js';
import {localeKeys,translate} from '../../src/ui/readers/controls.js';

const dir=new URL('../../src/ui/readers/',import.meta.url);
export function pack(name,content,options={}){
  const raw=Buffer.from(content),filename=Buffer.from(name),data=deflateRawSync(raw);
  const local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(8,8);
  central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,6);central.writeUInt16LE(8,10);
  for(const [buf,base] of [[local,14],[central,16]]){
    buf.writeUInt32LE(options.crc??crc32(raw),base);buf.writeUInt32LE(data.length,base+4);buf.writeUInt32LE(options.length??raw.length,base+8);
  }
  local.writeUInt16LE(filename.length,26);central.writeUInt16LE(filename.length,28);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);
  end.writeUInt32LE(central.length+filename.length,12);end.writeUInt32LE(local.length+filename.length+data.length,16);
  return new Blob([local,filename,data,central,filename,end]);
}
test('TXT detects BOM, GB18030 with explicit confirmation, and rejects binary',()=>{
  assert.equal(decodeTxt(Buffer.from('\uFEFF短篇')).value,'短篇');
  assert.equal(decodeTxt(Buffer.from([0xff,0xfe,0x66,0x4e])).value,'书');
  assert.equal(decodeTxt(Buffer.from([0xfe,0xff,0x4e,0x66])).value,'书');
  const gb=Buffer.from([0xd6,0xd0,0xce,0xc4]);
  assert.equal(decodeTxt(gb).confirm,true);assert.equal(decodeTxt(gb,'gb18030').value,'中文');
  assert.throws(()=>decodeTxt(new Uint8Array([0,1,2])),{code:'encoding'});
});
test('source character anchors survive line wrapping and large chapter splits',()=>{
  const txt='第一章 水线\n\n潮来了。\n\n第二章 天光\n\n'+('岸边一人。\n'.repeat(205));
  const book=indexTxt(txt,'潮汐');
  assert.equal(book.sections.length,3);
  for(let i=0;i<book.sections.length;i++)for(const block of book.chapter(i).blocks){
    const start=+block.key.slice(1),text=block.children[0];assert.equal(txt.slice(start,start+text.length),text);
  }
});
test('large TXT indexes only chapter boundaries and bounds the chapter list',()=>{
  const text='A line on the quay.\n'.repeat(15_000);
  const book=indexTxt(text,'Quay');assert.ok(book.sections.length>80);
  assert.equal(book.sections[1].blocks,undefined);assert.equal(book.chapter(1).blocks.length,180);
  assert.throws(()=>indexTxt('Chapter 1\n'.repeat(5001),'Dense'),{code:'tooLarge'});
});
test('stored CBZ metadata is read without expanding the archive',async()=>{
  const file=new Blob([await readFile(new URL('samples/bottle.cbz',dir))]);
  const book=await openComic({format:'cbz',file});assert.equal(book.names.length,3);
  const page=await book.page(0),info=inspectImage(new Uint8Array(await page.arrayBuffer()));
  assert.deepEqual([info.width,info.height,info.type],[610,780,'image/png']);
  assert.deepEqual(['ch02/10.webp','ch2/2.jpg','ch10/1.png'].sort(naturalOrder),['ch2/2.jpg','ch02/10.webp','ch10/1.png']);
});
test('bounded DEFLATE reader verifies declared length and checksum',async()=>{
  const book=await openArchive(pack('a.txt','ordinary text'));
  assert.equal(Buffer.from(await book.read('a.txt')).toString(),'ordinary text');
  for(const [opt,code] of [[{length:2},'archiveLimit'],[{length:100},'archiveInvalid'],[{crc:0},'archiveInvalid']]){
    const wrong=await openArchive(pack('a.txt','ordinary text',opt));
    await assert.rejects(()=>wrong.read('a.txt'),{code});
  }
});
test('absolute, traversal, ambiguous paths and excessive expansion are refused',async()=>{
  for(const name of ['../p.png','a/../p.png','/p.png','a\\p.png','C:/p.png','a//p','a/./p','a\0p']){
    assert.equal(safePath(name),false);
    await assert.rejects(()=>openArchive(pack(name,'one')),{code:'archivePath'});
  }
  await assert.rejects(()=>openArchive(pack('a.txt','short',{length:2_000_000})),{code:'archiveLimit'});
  await assert.rejects(()=>openArchive(new Blob(['ordinary text'])),{code:'archiveInvalid'});
});
test('damaged image and oversized dimensions are refused before decoding',async()=>{
  assert.throws(()=>inspectImage(Buffer.alloc(44)),{code:'imageInvalid'});
  const png=await readFile(new URL('samples/bottle-01.png',dir));png.writeUInt32BE(80000,16);
  assert.throws(()=>inspectImage(png),{code:'imageLimit'});
});
test('reader state uses the supplied storage adapter and tolerates corrupt JSON',()=>{
  const saved=new Map(),adapter={getItem:key=>saved.get(key)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
  const a=preferences(adapter,'novel'),b=preferences(adapter,'comic');a.write('progress.42',{chapter:'text',key:'t105',offset:5});
  assert.equal(a.read('progress.42').key,'t105');assert.deepEqual(b.read('progress.42'),{});
  saved.set('reader.v1.novel.style','{');assert.deepEqual(a.read('style',{size:18}),{size:18});
});
test('a rejected write remains available across remount and retries before exit',()=>{
  const memory=new Map();let full=true,warning=0;
  const store={getItem:key=>memory.get(key)??null,setItem:(key,value)=>{if(full)throw Error('quota');memory.set(key,value);},removeItem:key=>memory.delete(key)};
  const one=preferences(store,'novel',()=>warning++);assert.equal(one.write('marks.book',[{chapter:'intro'}]),false);
  const two=preferences(store,'novel');assert.equal(two.flush(),false);assert.equal(two.read('marks.book')[0].chapter,'intro');
  full=false;assert.equal(two.flush(),true);assert.equal(warning,1);assert.ok(memory.has('reader.v1.novel.marks.book'));
});
test('reimporting a retained original recovers the same ID, distinct bytes get distinct IDs',async()=>{
  const file=new Blob(['shore']);
  const id=await contentId({format:'txt',file});
  assert.match(id,/^r1-[0-9a-f]{64}$/);
  assert.equal(await contentId({format:'txt',file:new Blob(['shore'])}),id);
  assert.notEqual(await contentId({format:'txt',file:new Blob(['store'])}),id);
  const a=await contentId({format:'folder',files:[{name:'old/day.png',file}]});
  assert.equal(await contentId({format:'folder',files:[{name:'renamed/day.png',file}]}),a);
});
test('viewer has a verifiable single-script CSP and complete bilingual controls',async()=>{
  const html=(await readFile(new URL('viewer.html',dir),'utf8')).replace(/\r\n/g,'\n');
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,1);
  const digest=createHash('sha256').update(scripts[0][1]).digest('base64');
  assert.ok(html.includes("script-src 'sha256-"+digest+"'"));
  for(const id of localeKeys()){assert.notEqual(translate('zh-CN')(id),id);assert.notEqual(translate('en-US')(id),id);}
});
