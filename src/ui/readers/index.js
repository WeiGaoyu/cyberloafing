// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {openBook} from './book.js';
import {openComic,imagePath,droppedFiles} from './images.js';
import {decodeTxt} from './text.js';
import {fail,limits} from './archive.js';
import {listBooks,saveBook,deleteBook,sourceFor,preferences,contentId} from './shelf.js';
import {translate,el,button,select,field,modal} from './controls.js';
import {novelPane} from './novel.js';
import {comicPane} from './comic.js';

const charsets=['auto','utf-8','gb18030','big5','utf-16le','utf-16be','windows-1252'];
const fileName=name=>String(name).split(/[\\/]/).at(-1).replace(/\.[^.]+$/,'').slice(0,220);
async function bundled(name){
  const response=await fetch(new URL('./samples/'+name,import.meta.url));
  if(!response.ok)fail('unavailable');return response.blob();
}
function stylesheet() {
  if(document.querySelector('link[data-cyber-readers]'))return;
  const link=el('link');link.rel='stylesheet';link.href=new URL('./reader.css',import.meta.url).href;link.dataset.cyberReaders='';document.head.append(link);
}
export async function mount(root,ctx){
  stylesheet();
  const {kind,lang}=ctx, tr=translate(lang);
  if(!['novel','comic'].includes(kind))throw new TypeError('reader kind');
  const prefs=preferences(ctx.storage,kind,()=>say(tr('storage'))), shell=el('section','reader-shell');root.replaceChildren(shell);
  const isNovel=kind==='novel';
  let alive=true,turn=0,pane=null,active=null,pending=null,saveTimer,noticeTimer,busy=false;
  const sample={id:isNovel?'sample-tide-'+(lang==='zh-CN'?'zh':'en'):'sample-bottle',title:tr(isNovel?'sampleBook':'sampleComic'),kind,
    format:isNovel?'epub':'cbz',sample:true,created:0};
  function say(message){
    if(!alive)return;
    if(ctx.notify){ctx.notify(message);return;}
    clearTimeout(noticeTimer);shell.querySelector('.r-message')?.remove();
    const node=el('div','r-message',message);node.setAttribute('role','status');shell.append(node);noticeTimer=setTimeout(()=>node.remove(),2000);
  }
  function problem(error){say(tr(error?.name==='QuotaExceededError'?'storage':error?.code||'unavailable'));}
  function write(){
    clearTimeout(saveTimer);
    if(!pending)return;
    const record=pending;pending=null;
    try{prefs.write('progress.'+record.id,record.progress);}catch(e){problem(e);}
  }
  function remember(position,immediate){
    if(!active)return;
    pending={id:active.id,progress:position};clearTimeout(saveTimer);
    if(immediate)write();else saveTimer=setTimeout(write,180);
  }
  function leave(){pane?.flush?.();write();pane?.dispose();pane=null;active=null;}
  function flush(){pane?.flush?.();write();return prefs.flush();}
  const onVisibility=()=>{if(document.hidden)flush();};document.addEventListener('visibilitychange',onVisibility);
  async function prepare(item,source){
    if(!source)fail('unavailable');
    return isNovel?openBook(source.file,item.format,item.title,item.encoding||'auto'):openComic(source);
  }
  async function begin(item,source,prepared){
    const attempt=++turn;leave();
    try{
      if(!source)source=await sourceFor(item.id);
      if(!source && item.sample){
        const file=await bundled(isNovel?'tide.'+(lang==='zh-CN'?'zh':'en')+'.epub':'bottle.cbz');
        source={format:item.format,file};await saveBook(item,source);
      }
      const book=prepared||await prepare(item,source);
      if(!alive || attempt!==turn){book.destroy?.();return;}
      active=item;prefs.write('last',item.id);prefs.write('active',true);
      const options={item,book,prefs,lang,tr,progress:prefs.read('progress.'+item.id),save:remember,back:()=>shelf(true),notify:say,importFiles:ingest};
      pane=isNovel?novelPane(shell,options):comicPane(shell,options);
      ctx.onRecent?.({id:item.id,title:item.title,kind});
    }catch(e){if(alive&&attempt===turn){shelf(true);problem(e);}}
  }
  function askEncoding(file,guess){
    const {box,shade,close}=modal(shell,tr('chooseEncoding'),tr('cancel'));
    return new Promise(resolve=>{
      let choice=guess.encoding,serial=0;shade.addEventListener('reader-close',()=>resolve(null),{once:true});
      box.append(el('p','r-hint',tr('encodingHint')));
      const preview=el('pre','r-preview',guess.preview);preview.setAttribute('aria-label',tr('preview'));
      const use=button(tr('import'),()=>{resolve(choice);close();},'primary');
      const control=select(tr('encodingName'),charsets.slice(1).map(s=>[s,s.toUpperCase()]),choice,async code=>{
        const token=++serial;choice=code;use.disabled=true;
        try{const decoded=decodeTxt(new Uint8Array(await file.arrayBuffer()),code);if(token===serial){preview.textContent=decoded.value.slice(0,700);use.disabled=false;}}
        catch{if(token===serial)preview.textContent=tr('encoding');}
      });
      box.append(field(tr('encodingName'),control),preview,use);
    });
  }
  async function ingest(files) {
    if(!files.length || busy)return;busy=true;
    shell.setAttribute('aria-busy','true');
    const indicator=el('div','r-import-progress',tr('loading'));indicator.setAttribute('role','status');shell.append(indicator);
    try{
      const first=files[0],ext=first.name.toLowerCase().split('.').at(-1);
      const format=isNovel ? ext : (files.length===1&&ext==='cbz'?'cbz':'folder');
      if(isNovel && (files.length!==1 || !['epub','txt'].includes(format)))fail('unsupported');
      if(format==='folder' && !files.some(f=>imagePath(f.name)))fail('unsupported');
      if(files.length>limits.entries)fail('archiveLimit');
      const title=format==='folder'?(first.name.includes('/')?first.name.split('/')[0].slice(0,220):fileName(first.name)):fileName(first.name);
      const item={title:title||tr(kind),kind,format,created:Date.now()};
      const source=format==='folder'?{format,files:files.filter(f=>imagePath(f.name))}:{format,file:first.file};
      if(format==='txt')item.encoding=prefs.read('encoding','auto');
      let opened=await prepare(item,source);
      if(!alive){opened.destroy?.();return;}
      if(opened.confirm){
        const selected=await askEncoding(first.file,opened);
        if(!selected||!alive)return;
        item.encoding=selected;opened=await prepare(item,source);
      }
      if(opened.encoding)item.encoding=opened.encoding;
      item.id=await contentId(source);
      if(!alive){opened.destroy?.();return;}
      await saveBook(item,source);
      if(!alive){opened.destroy?.();return;}
      await begin(item,source,opened);
    }catch(e){problem(e);}finally{busy=false;indicator.remove();shell.removeAttribute('aria-busy');}
  }
  function pick(folder){
    const input=el('input');input.type='file';input.hidden=true;
    if(folder){input.webkitdirectory=true;input.multiple=true;}
    else{input.accept=isNovel?'.txt,.epub':'.cbz,.png,.jpg,.jpeg,.webp';input.multiple=!isNovel;}
    input.onchange=()=>{const files=Array.from(input.files,f=>({file:f,name:f.webkitRelativePath||f.name}));input.remove();ingest(files);};
    input.oncancel=()=>input.remove();shell.append(input);input.click();
  }
  async function remove(item){
    const {box,close}=modal(shell,tr('remove'),tr('cancel'));
    box.append(el('p','',tr('confirmRemove')),button(tr('remove'),async()=>{
      try{await deleteBook(item.id);prefs.remove('progress.'+item.id);prefs.remove('marks.'+item.id);
        if(prefs.read('last',null)===item.id)prefs.remove('last');
        ctx.onRemoveRecent?.({id:item.id,kind});
        close();shelf(true);
      }catch(e){problem(e);}
    }));
  }
  function card(item){
    const row=el('div','r-card'),main=button(item.title,()=>begin(item),'r-card-main');
    main.className='r-card-main';main.textContent='';
    const cover=el('div',isNovel?'r-cover':'r-cover r-comic');cover.setAttribute('aria-hidden','true');
    if(item.sample&&!isNovel){const art=el('img');art.src=new URL('./samples/bottle-01.png',import.meta.url).href;art.alt='';cover.append(art);}
    const copy=el('div','r-copy'),p=prefs.read('progress.'+item.id,null);
    let info=item.format==='folder'?tr('folder'):item.format.toUpperCase();
    if(p){ info+=' · '+tr('resume');if(!isNovel)info+=' · '+tr('page')+' '+((p.index||0)+1);}
    else info+=' · '+tr(item.sample?(isNovel?'sampleOrigin':'sampleArt'):'local');
    copy.append(el('strong','',item.title),el('small','',info));main.append(cover,copy);row.append(main);
    if(!item.sample)row.append(button(tr('remove'),()=>remove(item),'small','×'));
    return row;
  }
  async function shelf(explicit=false){
    const attempt=++turn;leave();
    if(explicit)prefs.write('active',false);
    const section=el('div','r-scroll'),head=el('div','r-shelfhead'),actions=el('div','r-actions');
    actions.append(button(tr(isNovel?'importNovel':'importComic'),()=>pick(false),'primary'));
    if(!isNovel)actions.append(button(tr('folder'),()=>pick(true)));
    else actions.append(button(tr('bookOptions'),()=>{
      const {box}=modal(shell,tr('bookOptions'),tr('close'));
      box.append(field(tr('encodingName'),select(tr('encodingName'),charsets.map(s=>[s,s==='auto'?tr('encodingAuto'):s.toUpperCase()]),
        prefs.read('encoding','auto'),v=>prefs.write('encoding',v))));
    },'small','⋯'));
    head.append(el('h2','',tr(kind)),actions);
    const grid=el('div','r-grid');section.append(head,el('div','r-drop',tr(isNovel?'novelDrop':'comicDrop')),grid);
    shell.replaceChildren(section);
    try{
      const items=await listBooks(kind);
      if(!alive||attempt!==turn)return;
      const last=prefs.read('last','');
      items.sort((a,b)=>Number(b.id===last)-Number(a.id===last)||b.created-a.created);
      if(!items.some(i=>i.id===sample.id))items.push(sample);
      for(const item of items)grid.append(card(item));
      return items;
    }catch(e){if(alive&&attempt===turn){grid.append(card(sample));problem(e);}return [];}
  }
  shell.ondragover=e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();shell.dataset.drag='yes';e.dataTransfer.dropEffect='copy';}};
  shell.ondragleave=e=>{if(!shell.contains(e.relatedTarget))delete shell.dataset.drag;};
  shell.ondrop=e=>{if(!e.dataTransfer?.types.includes('Files'))return;e.preventDefault();delete shell.dataset.drag;droppedFiles(e.dataTransfer).then(ingest).catch(problem);};
  const items=await shelf();
  const target=ctx.recentId || (prefs.read('active',false)&&prefs.read('last',null));
  if(alive&&target){const item=items?.find(s=>s.id===target);if(item)await begin(item);else if(ctx.recentId)say(tr('unavailable'));}
  return {flush,retryPending:prefs.flush,dispose(){if(!alive)return;leave();alive=false;turn++;document.removeEventListener('visibilitychange',onVisibility);
    shell.querySelector('.r-shade')?.dispatchEvent(new Event('reader-close'));clearTimeout(noticeTimer);shell.remove();}};
}
