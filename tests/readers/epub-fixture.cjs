// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
// An original EPUB 2 title with legacy NCX navigation and optional publisher content.
const {deflateRawSync}=require('node:zlib');
async function makeEpub2(cover){
  const {crc32}=await import('../../src/ui/readers/archive.js');
  const entries=[
    ['mimetype','application/epub+zip'],
    ['META-INF/container.xml','<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
    ['OEBPS/book.opf','<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">shore-test</dc:identifier><dc:title>Shore notebook</dc:title><dc:language>en</dc:language></metadata><manifest><item id="n" href="nav.ncx" media-type="application/x-dtbncx+xml"/><item id="a" href="section.xhtml" media-type="application/xhtml+xml"/><item id="cover" href="art.png" media-type="image/png"/></manifest><spine toc="n"><itemref idref="a"/></spine></package>'],
    ['OEBPS/nav.ncx','<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><navMap><navPoint id="p1" playOrder="1"><navLabel><text>The shore</text></navLabel><content src="section.xhtml#shore"/></navPoint></navMap></ncx>'],
    ['OEBPS/section.xhtml','<html xmlns="http://www.w3.org/1999/xhtml"><head><title>The shore</title></head><body><h2 id="shore">The shore</h2><p>Keep the <em>weather log</em> here.</p><img src="art.png" alt="The lighthouse"/><script>document.title="Publisher edition";</script><img src="https://example.invalid/bookplate.jpg" alt="Optional online bookplate"/><a href="https://example.invalid/catalog">Publisher catalogue</a></body></html>'],
    ['OEBPS/art.png',cover],
  ];
  const content=[],central=[];let offset=0;
  for(const [name,data] of entries){
    const raw=Buffer.from(data),filename=Buffer.from(name),packed=name==='mimetype'?raw:deflateRawSync(raw);
    const method=name==='mimetype'?0:8,lh=Buffer.alloc(30),ch=Buffer.alloc(46);
    lh.writeUInt32LE(0x04034b50);lh.writeUInt16LE(20,4);lh.writeUInt16LE(method,8);
    ch.writeUInt32LE(0x02014b50);ch.writeUInt16LE(20,6);ch.writeUInt16LE(method,10);ch.writeUInt32LE(offset,42);
    for(const [h,at] of [[lh,14],[ch,16]]){h.writeUInt32LE(crc32(raw),at);h.writeUInt32LE(packed.length,at+4);h.writeUInt32LE(raw.length,at+8);}
    lh.writeUInt16LE(filename.length,26);ch.writeUInt16LE(filename.length,28);
    content.push(lh,filename,packed);central.push(ch,filename);
    offset+=lh.length+filename.length+packed.length;
  }
  const list=Buffer.concat(central),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);
  end.writeUInt32LE(list.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...content,list,end]);
}
module.exports={makeEpub2};
