// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
// Read selected members without extracting an archive to disk.
const MiB = 1024 * 1024;
export const limits = Object.freeze({
  archive: 512 * MiB, expanded: 1536 * MiB, entry: 48 * MiB, entries: 5000,
  directory: 6 * MiB, ratio: 350, text: 16 * MiB, chapter: 4 * MiB,
});
export class ReaderError extends Error {
  constructor(code) { super(code); this.code = code; }
}
export function fail(code) { throw new ReaderError(code); }
const crcTable = Uint32Array.from({length:256}, (_, i) => {
  for (let j=0;j<8;j++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1;
  return i >>> 0;
});
export function crc32(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) value = crcTable[(value ^ byte) & 255] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}
export function safePath(name) {
  if (!name || name.length > 1024 || /[\\:\u0000-\u001f\u007f]/u.test(name) || name.startsWith('/')) return false;
  return name.replace(/\/$/, '').split('/').every(part => part && part !== '.' && part !== '..');
}
function decodeName(raw, utf8) {
  try { return new TextDecoder('utf-8', {fatal:true}).decode(raw); }
  catch { if (utf8) fail('archiveInvalid'); }
  try { return new TextDecoder('gb18030', {fatal:true}).decode(raw); }
  catch { return new TextDecoder('windows-1252').decode(raw); }
}
function view(data) { return new DataView(data.buffer, data.byteOffset, data.byteLength); }
async function bytes(blob, start, size) {
  if (start < 0 || size < 0 || start + size > blob.size) fail('archiveInvalid');
  return new Uint8Array(await blob.slice(start, start + size).arrayBuffer());
}
export async function openArchive(blob) {
  if (blob.size > limits.archive) fail('tooLarge');
  if (blob.size < 22) fail('archiveInvalid');
  const tailStart = Math.max(0, blob.size - 65557);
  const tail = await bytes(blob, tailStart, blob.size-tailStart);
  const t = view(tail);
  let end = tail.length - 22;
  while (end >= 0 && (t.getUint32(end,true) !== 0x06054b50 || end+22+t.getUint16(end+20,true) !== tail.length)) end--;
  if (end < 0) fail('archiveInvalid');
  const count = t.getUint16(end+10,true);
  if (t.getUint16(end+4,true) || t.getUint16(end+6,true) || t.getUint16(end+8,true) !== count) fail('archiveUnsupported');
  const size = t.getUint32(end+12,true), offset = t.getUint32(end+16,true);
  if (!count || count > limits.entries || size > limits.directory || offset+size !== tailStart+end) fail('archiveLimit');
  const directory = await bytes(blob, offset, size);
  const d = view(directory), entries = new Map();
  let pos = 0, expanded = 0;
  for (let i=0;i<count;i++) {
    if (pos+46 > size || d.getUint32(pos,true) !== 0x02014b50) fail('archiveInvalid');
    const flags = d.getUint16(pos+8,true), method = d.getUint16(pos+10,true);
    if (flags & 0x2041 || ![0,8].includes(method) || d.getUint16(pos+34,true)) fail('archiveUnsupported');
    const packed = d.getUint32(pos+20,true), length = d.getUint32(pos+24,true);
    const nameLen = d.getUint16(pos+28,true), local = d.getUint32(pos+42,true);
    const next = pos+46+nameLen+d.getUint16(pos+30,true)+d.getUint16(pos+32,true);
    if (next > size || !nameLen || local+30+packed > offset) fail('archiveInvalid');
    const raw = directory.subarray(pos+46,pos+46+nameLen), name = decodeName(raw,flags & 2048);
    if (!safePath(name) || entries.has(name) || (d.getUint32(pos+38,true) >>> 28) === 0xa) fail('archivePath');
    expanded += length;
    if (length > limits.entry || expanded > limits.expanded || (length > MiB && length > Math.max(1,packed)*limits.ratio)) fail('archiveLimit');
    if (method === 0 && packed !== length) fail('archiveInvalid');
    entries.set(name,{name,method,flags,packed,length,local,crc:d.getUint32(pos+16,true),raw});
    pos=next;
  }
  if (pos !== size) fail('archiveInvalid');
  async function read(name, max = limits.entry) {
    const e = entries.get(name);
    if (!e) return null;
    if (e.length > max) fail('archiveLimit');
    const h = view(await bytes(blob,e.local,30));
    if (h.getUint32(0,true)!==0x04034b50 || h.getUint16(6,true)!==e.flags || h.getUint16(8,true)!==e.method || h.getUint16(26,true)!==e.raw.length) fail('archiveInvalid');
    const localName = await bytes(blob,e.local+30,e.raw.length);
    if (!localName.every((b,i)=>b===e.raw[i])) fail('archivePath');
    const start = e.local+30+e.raw.length+h.getUint16(28,true);
    if (start+e.packed > offset) fail('archiveInvalid');
    const packed = blob.slice(start,start+e.packed);
    let result;
    if (e.method === 0) result = new Uint8Array(await packed.arrayBuffer());
    else {
      const stream = packed.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      result = new Uint8Array(e.length);
      let written=0;
      try {
        for (;;) {
          const {done,value} = await stream.read();
          if (done) break;
          if (written+value.length > e.length) fail('archiveLimit');
          result.set(value,written); written+=value.length;
        }
      } catch (error) {
        await stream.cancel().catch(()=>{});
        if (error instanceof ReaderError) throw error;
        fail('archiveInvalid');
      } finally { stream.releaseLock(); }
      if (written !== e.length) fail('archiveInvalid');
    }
    if (crc32(result) !== e.crc) fail('archiveInvalid');
    return result;
  }
  return {entries,read};
}
