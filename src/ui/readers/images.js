// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {fail,limits,openArchive} from './archive.js';

export const imagePath=name=>/\.(?:png|jpe?g|webp)$/i.test(name) && !/(?:^|\/)(?:__MACOSX|\.[^/]*)(?:\/|$)/.test(name);
const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
export const naturalOrder=(a,b)=>collator.compare(a,b) || (a<b ? -1 : a>b ? 1 : 0);
const maxPixels=72_000_000, targetPixels=4_000_000;
function exifOrientation(d,start,end) {
  if (end-start<14 || d.getUint32(start)!==0x45786966 || d.getUint16(start+4)!==0) return 1;
  const t=start+6, le=d.getUint16(t)===0x4949;
  if (!(le||d.getUint16(t)===0x4d4d) || d.getUint16(t+2,le)!==42) return 1;
  const ifd=t+d.getUint32(t+4,le);
  if (ifd<t || ifd+2>end) return 1;
  const count=d.getUint16(ifd,le);
  for(let i=0;i<count;i++){
    const p=ifd+2+i*12;
    if(p+12>end) break;
    if(d.getUint16(p,le)===274 && d.getUint16(p+2,le)===3 && d.getUint32(p+4,le)===1) return d.getUint16(p+8,le);
  }
  return 1;
}
export function inspectImage(bytes) {
  if(bytes.length<24) fail('imageInvalid');
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  let width=0,height=0,type='',orientation=1;
  if(d.getUint32(0)===0x89504e47 && d.getUint32(4)===0x0d0a1a0a && d.getUint32(12)===0x49484452) {
    type='image/png';width=d.getUint32(16);height=d.getUint32(20);
  } else if(bytes.length>=30 && d.getUint32(0)===0x52494646 && d.getUint32(8)===0x57454250) {
    type='image/webp';
    const tag=d.getUint32(12);
    if(tag===0x56503858) {
      width=(1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16)); height=(1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16));
    } else if(tag===0x5650384c && bytes[20]===0x2f) {
      const n=d.getUint32(21,true);width=1+(n&0x3fff);height=1+((n>>>14)&0x3fff);
    } else if(tag===0x56503820 && bytes[23]===0x9d && bytes[24]===1 && bytes[25]===0x2a) {
      width=d.getUint16(26,true)&0x3fff;height=d.getUint16(28,true)&0x3fff;
    }
  } else if(d.getUint16(0)===0xffd8) {
    type='image/jpeg';
    for(let p=2;p+4<bytes.length;){
      if(bytes[p++]!==255) break;
      while(bytes[p]===255) p++;
      const marker=bytes[p++];
      if(marker===0xd9 || marker===0xda || p+2>bytes.length) break;
      const length=d.getUint16(p);
      if(length<2 || p+length>bytes.length) break;
      if(marker===0xe1) orientation=exifOrientation(d,p+2,p+length);
      if((marker>=0xc0&&marker<=0xcf) && ![0xc4,0xc8,0xcc].includes(marker) && length>=8) {
        height=d.getUint16(p+3);width=d.getUint16(p+5); break;
      }
      p+=length;
    }
  }
  if(!(width&&height&&type)) fail('imageInvalid');
  if(Math.max(width,height)>40000 || width*height>maxPixels) fail('imageLimit');
  if(orientation>=5 && orientation<=8) [width,height]=[height,width];
  return {width,height,type,orientation};
}
export async function bitmapFor(blob) {
  if(!blob || blob.size>limits.entry) fail('imageLimit');
  const header=new Uint8Array(await blob.slice(0,1024*1024).arrayBuffer());
  const {width,height,type}=inspectImage(header);
  const scale=Math.min(1,Math.sqrt(targetPixels/(width*height)),8192/Math.max(width,height));
  const opts={imageOrientation:'from-image'};
  if(scale<1) opts.resizeWidth=Math.max(1,Math.round(width*scale));
  let bitmap;
  try { bitmap=await createImageBitmap(blob.slice(0,blob.size,type),opts); } catch {fail('imageInvalid');}
  if(bitmap.width*bitmap.height>targetPixels*1.03) { bitmap.close();fail('imageLimit'); }
  return {bitmap,width,height};
}
export async function openComic(source) {
  if(source.format==='cbz') {
    const zip=await openArchive(source.file);
    const names=[...zip.entries.keys()].filter(imagePath).sort(naturalOrder);
    if(!names.length) fail('empty');
    return {names,page:async i=>new Blob([await zip.read(names[i])])};
  }
  const files=source.files.filter(item=>imagePath(item.name)).sort((a,b)=>naturalOrder(a.name,b.name));
  if(!files.length) fail('empty');
  if(files.length>limits.entries || files.some(x=>x.file.size>limits.entry) || files.reduce((n,x)=>n+x.file.size,0)>limits.archive) fail('archiveLimit');
  if(new Set(files.map(f=>f.name)).size!==files.length) fail('archiveInvalid');
  return {names:files.map(f=>f.name),page:async i=>files[i].file};
}
export async function droppedFiles(transfer) {
  // Snapshot both handles and files in the synchronous drop event.
  const plain=Array.from(transfer.files || []), entries=Array.from(transfer.items||[],i=>i.webkitGetAsEntry?.()).filter(Boolean);
  if(!entries.some(e=>e.isDirectory)) return plain.map(file=>({file,name:file.webkitRelativePath||file.name}));
  const out=[];
  let visited=0,total=0;
  async function walk(entry,path,depth) {
    if(++visited>limits.entries*2 || depth>24) fail('archiveLimit');
    const name=path+entry.name;
    if(entry.isDirectory) {
      const reader=entry.createReader();
      for(;;) {
        const batch=await new Promise((ok,no)=>reader.readEntries(ok,no));
        if(!batch.length) break;
        for(const child of batch) await walk(child,name+'/',depth+1);
      }
    } else if(entry.isFile && imagePath(name)) {
      const file=await new Promise((ok,no)=>entry.file(ok,no));
      total+=file.size;
      if(out.length>=limits.entries || total>limits.archive || file.size>limits.entry) fail('archiveLimit');
      out.push({name,file});
    }
  }
  for(const entry of entries) await walk(entry,'',0);
  return out;
}
