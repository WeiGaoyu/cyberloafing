// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
let dbPromise;
function database() {
  if(!dbPromise) dbPromise=new Promise((resolve,reject)=>{
    const req=indexedDB.open('cyberloafing-reader',1);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('books',{keyPath:'id'}).createIndex('kind','kind');
      req.result.createObjectStore('sources',{keyPath:'id'});
    };
    req.onblocked=()=>reject(new Error('database'));
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;db.onversionchange=()=>{db.close();dbPromise=null;};resolve(db);
    };
  }).catch(error=>{dbPromise=null;throw error;});
  return dbPromise;
}
async function transact(names,mode,work) {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(names,mode);
    let result;
    tx.oncomplete=()=>resolve(result?.result);
    tx.onabort=()=>reject(tx.error||new Error('database'));
    tx.onerror=()=>reject(tx.error||new Error('database'));
    try { result=work(tx); } catch(error) { tx.abort(); reject(error); }
  });
}
export const listBooks=kind=>transact(['books'],'readonly',tx=>tx.objectStore('books').index('kind').getAll(kind));
export const sourceFor=id=>transact(['sources'],'readonly',tx=>tx.objectStore('sources').get(id));
export const saveBook=(item,source)=>transact(['books','sources'],'readwrite',tx=>{
  tx.objectStore('sources').put({...source,id:item.id});tx.objectStore('books').put(item);
});
export const deleteBook=id=>transact(['books','sources'],'readwrite',tx=>{
  tx.objectStore('sources').delete(id);tx.objectStore('books').delete(id);
});
const bytesToHex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async bytes=>bytesToHex(await crypto.subtle.digest('SHA-256',bytes));
const encoder=new TextEncoder();
async function blobDigest(blob){
  // Hash fixed chunks so importing a large volume never requires a second archive-sized allocation.
  const parts=[String(blob.size)],chunk=2*1024*1024;
  for(let at=0;at<blob.size;at+=chunk)parts.push(await hash(await blob.slice(at,at+chunk).arrayBuffer()));
  return hash(encoder.encode(parts.join('/')));
}
export async function contentId(source){
  const parts=[source.format];
  if(source.format==='folder'){
    const sorted=[...source.files].sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
    const first=sorted[0]?.name.split('/')[0];
    const common=first && sorted.every(e=>e.name.startsWith(first+'/')) ? first.length+1 : 0;
    for(const {name,file} of sorted)parts.push([name.slice(common),await blobDigest(file)]);
  }else parts.push(await blobDigest(source.file));
  return 'r1-'+await hash(encoder.encode(JSON.stringify(parts)));
}
const retries=new WeakMap();
export function preferences(storage,kind,onError=()=>{}) {
  const prefix='reader.v1.'+kind+'.';
  if(!retries.has(storage))retries.set(storage,{pending:new Map(),warned:false});
  const retry=retries.get(storage);
  const read=(name,fallback={})=>{
    const key=prefix+name;
    try { return JSON.parse(retry.pending.has(key)?retry.pending.get(key):storage.getItem(key)) ?? fallback; } catch {return fallback;}
  };
  function commit(key){
    const value=retry.pending.get(key);
    try {
      if(value===null)storage.removeItem(key);else storage.setItem(key,value);
      retry.pending.delete(key);if(!retry.pending.size)retry.warned=false;return true;
    }catch{
      if(!retry.warned){retry.warned=true;onError();}
      return false;
    }
  }
  function stage(name,value){const key=prefix+name;retry.pending.set(key,value);return commit(key);}
  return {read,write:(name,value)=>stage(name,JSON.stringify(value)),remove:name=>stage(name,null),
    flush:()=>{for(const key of retry.pending.keys())commit(key);return retry.pending.size===0;}};
}
