// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {ReaderError,fail,limits,openArchive} from './archive.js';
import {decodeTxt,indexTxt} from './text.js';

const blockTags=new Set('h1 h2 h3 h4 h5 h6 p div section article header aside pre blockquote ul ol li table thead tbody tfoot tr th td dl dt dd figure figcaption hr'.split(' '));
const inlineTags=new Set('strong b i em span br sub sup small s u code kbd ruby rb rt rp a mark'.split(' '));
const skip=new Set('script noscript style link meta head iframe object embed frame form button textarea input select svg math canvas audio video base template'.split(' '));
function xml(bytes) {
  if (!bytes) return null;
  let value;
  if (bytes[0]===0xff && bytes[1]===0xfe) value=new TextDecoder('utf-16le').decode(bytes);
  else if (bytes[0]===0xfe && bytes[1]===0xff) value=new TextDecoder('utf-16be').decode(bytes);
  else {
    const encoding = new TextDecoder().decode(bytes.subarray(0,180)).match(/^\s*<\?xml[^>]*\bencoding\s*=\s*["']([\w-]+)["']/i)?.[1] || 'utf-8';
    try { value=new TextDecoder(encoding,{fatal:true}).decode(bytes); } catch { fail('encoding'); }
  }
  if (/<!ENTITY\b|<!DOCTYPE[^>]*\[/i.test(value)) fail('bookInvalid');
  return value.replace(/<!DOCTYPE[^>]*>/gi,'');
}
function tree(doc,section) {
  const body=doc.querySelector('body') || doc.documentElement;
  if (!body || doc.querySelector('parsererror')) fail('bookInvalid');
  let count=0, blockNumber=0;
  const anchors=new Map();
  function visit(node,depth,ancestorKey='') {
    if (++count>55000 || depth>90) fail('archiveLimit');
    if (node.nodeType===3) return node.nodeValue;
    if (node.nodeType!==1) return null;
    const tag=node.localName.toLowerCase();
    if (skip.has(tag)) return null;
    const isBlock=blockTags.has(tag), id=node.getAttribute('id') || node.getAttribute('name');
    const key=isBlock ? (id ? 'id:'+id : 'b:'+ ++blockNumber) : ancestorKey;
    if (id && key) anchors.set(id,key);
    if (tag==='img') {
      const ref=node.getAttribute('src');
      if (!ref || !rasterPath(ref)) return null;
      return {tag:'img',ref:String(section.resolveHref(ref)),alt:(node.getAttribute('alt')||'').slice(0,300)};
    }
    const children=[];
    for (const child of node.childNodes) {
      const item=visit(child,depth+1,key);
      if (item!==null) children.push(item);
    }
    const result={tag:isBlock || inlineTags.has(tag) ? tag : 'span',children};
    if (isBlock) result.key=key;
    if (tag==='a') {
      const ref=node.getAttribute('href');
      if (ref && !/^\s*(?:[\w+.-]+:|\/\/)/i.test(ref)) result.ref=String(section.resolveHref(ref));
    }
    return result;
  }
  const blocks=[];
  for(const node of body.childNodes) {
    const item=visit(node,0);
    if(item!==null) blocks.push(item);
  }
  return {blocks,anchors};
}
const rasterPath=name=>/\.(?:png|jpe?g|webp)(?:[?#].*)?$/i.test(name);
function flattenToc(items, fallback, result=[],depth=0) {
  if (depth>35 || result.length>limits.entries) fail('archiveLimit');
  for (const item of items || []) {
    if (item.href && typeof item.href==='string') result.push({target:item.href,title:String(item.label||fallback).slice(0,250),depth});
    flattenToc(item.subitems,fallback,result,depth+1);
  }
  return result;
}
export async function openBook(blob,format,title,encoding='auto') {
  if (format==='txt') {
    if(blob.size>limits.text) fail('tooLarge');
    const result=decodeTxt(new Uint8Array(await blob.arrayBuffer()),encoding);
    if(result.confirm) return {encoding:result.encoding,preview:result.value.slice(0,700),confirm:true};
    const indexed=indexTxt(result.value,title);
    const toc=indexed.sections.map(s=>({target:s.id,title:s.title,depth:0}));
    return {toc,encoding:result.encoding,sections:toc,chapter:async index=>indexed.chapter(index),image:async()=>null};
  }
  const archive=await openArchive(blob);
  const {EPUB}=await import('./vendor/epub.js');
  const loadText=async path=>xml(await archive.read(path,limits.chapter));
  const loadBlob=async path=>{const bytes=await archive.read(path);return bytes ? new Blob([bytes]) : null;};
  const book=new EPUB({loadText,loadBlob,getSize:path=>archive.entries.get(path)?.length || 0});
  try {
    await book.init();
    if (!book.sections.length) fail('empty');
    const toc=flattenToc(book.toc,title);
    const labels=new Map();
    for(const entry of toc) if(!labels.has(entry.target.split('#')[0])) labels.set(entry.target.split('#')[0],entry.title);
    const sections=book.sections.map(s=>({target:s.id,title:labels.get(s.id)||decodeURI(s.id.split('/').at(-1)).replace(/\.[^.]+$/,''),depth:0}));
    const destinations=new Set(sections.map(s=>s.target));
    const validToc=toc.filter(e=>destinations.has(e.target.split('#')[0]));
    // A spine may contain chapters absent from the publisher's navigation.
    const listed=new Set(validToc.map(e=>e.target.split('#')[0]));
    for(const entry of sections) if(!listed.has(entry.target)) validToc.push(entry);
    return {toc:validToc,sections,destroy:()=>book.destroy(),
      async chapter(index) {
        const s=book.sections[index], source=await loadText(s.id);
        if (!source) fail('bookInvalid');
        // Detached XML cannot trigger HTML resource loads. For older HTML books use an inert template.
        let doc=new DOMParser().parseFromString(source,'application/xml');
        if (doc.querySelector('parsererror')) {
          const inert=document.createElement('template'); inert.innerHTML=source;
          doc={querySelector:q=>inert.content.querySelector(q),documentElement:inert.content};
        }
        return tree(doc,s);
      },
      async image(ref) {
        if(!rasterPath(ref) || !archive.entries.has(ref)) return null;
        const bytes=await archive.read(ref,8*1024*1024);
        return new Blob([bytes]);
      }};
  } catch(e) { book.destroy(); if(e instanceof ReaderError) throw e; fail('bookInvalid'); }
}
