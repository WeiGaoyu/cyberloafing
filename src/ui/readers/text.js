// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {fail,limits} from './archive.js';

const heading = /^(?:第[零〇一二三四五六七八九十百千万两\d]{1,12}[章节巻卷回篇部集]|[卷篇][零〇一二三四五六七八九十百千万\d]{1,10}|chapter\s+(?:\d+|[ivxlcdm]+)\b|(?:前言|序章|楔子|后记|尾声|prologue|epilogue)(?:\s|$))/iu;
const common = /[的一是在不了有人她他我这中为以用们上个時时来來和年地到所得就與与對对會会那说說好小月道風风山海桌书書第章將将國国學学]/gu;
function decode(bytes,label) {
  const value = new TextDecoder(label,{fatal:true}).decode(bytes);
  if (/[\u0000-\u0008\u000e-\u001f]/u.test(value) || !value.trim()) fail('encoding');
  return value.replace(/\r\n?/g,'\n');
}
export function decodeTxt(bytes,requested='auto') {
  if(!bytes.length)fail('empty');
  if (bytes.length > limits.text) fail('tooLarge');
  if (requested !== 'auto') {
    if (!['utf-8','gb18030','big5','utf-16le','utf-16be','windows-1252'].includes(requested)) fail('encoding');
    try { return {value:decode(bytes,requested),encoding:requested,confirm:false}; } catch { fail('encoding'); }
  }
  let bom = '';
  if (bytes[0]===0xff && bytes[1]===0xfe) bom='utf-16le';
  if (bytes[0]===0xfe && bytes[1]===0xff) bom='utf-16be';
  if (bom) return decodeTxt(bytes,bom);
  try { return {value:decode(bytes,'utf-8'),encoding:'utf-8',confirm:false}; } catch {}
  const candidates = [];
  for (const encoding of ['gb18030','big5','windows-1252']) {
    try {
      const value=decode(bytes,encoding), sample=value.slice(0,3000);
      const score=(sample.match(common)?.length || 0)*3 + (sample.match(/\p{Script=Han}/gu)?.length || 0)/10;
      candidates.push({value,encoding,score,confirm:true});
    } catch {}
  }
  if (!candidates.length) fail('encoding');
  return candidates.sort((a,b)=>b.score-a.score)[0];
}
function* textParts(text,start,end) {
  let at=start;
  while(at<end){
    const newline=text.indexOf('\n',at), stop=newline<0?end:Math.min(end,newline);
    const line=text.slice(at,stop), value=line.trim();
    const absolute=at+line.indexOf(value);
    at=stop+1;
    if(!value)continue;
    const isHeading=value.length<=100 && heading.test(value);
    for(let i=0;i<value.length;i+=4000)yield {text:value.slice(i,i+4000),offset:absolute+i,heading:isHeading};
  }
}
export function indexTxt(text,title){
  const sections=[];
  let count=0,current;
  for(const part of textParts(text,0,text.length)){
    if(!current || part.heading || count===180){
      if(sections.length>=limits.entries)fail('tooLarge');
      if(current)current.end=part.offset;
      const label=part.heading?part.text:current?part.text.slice(0,40):title;
      current={id:'t'+part.offset,title:label,start:part.offset,end:text.length};sections.push(current);count=0;
    }
    count++;
  }
  if(!sections.length)fail('empty');
  return {sections,chapter(i){
    const {start,end}=sections[i],blocks=[];
    for(const part of textParts(text,start,end)){
      blocks.push({tag:part.heading?'h2':'p',key:'t'+part.offset,children:[part.text]});
    }
    return {blocks,anchors:new Map()};
  }};
}
export function clipInt(value,low,high,otherwise=low) {
  const number=Number(value);
  return Number.isFinite(number) ? Math.min(high,Math.max(low,Math.round(number))) : otherwise;
}
