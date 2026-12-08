// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {el,button,select,field,modal} from './controls.js';
import {clipInt} from './text.js';
import {bitmapFor} from './images.js';
const initial={size:18,line:1.8,gap:.7,margin:28,font:'serif',color:'paper',pageKeys:'horizontalKeys',wheelAction:'smoothScroll'};
function localFragment(value){try{return decodeURIComponent(value);}catch{return value;}}
export function novelPane(shell,options) {
  const {item,book,prefs,tr,progress,save,back,notify,lang,importFiles}=options;
  let style={...initial,...prefs.read('style')},positions=progress, marks=prefs.read('marks.'+item.id,[]);
  style.size=clipInt(style.size,12,40,18);
  if (!['horizontalKeys','verticalKeys','noArrowKeys'].includes(style.pageKeys)) style.pageKeys=initial.pageKeys;
  if (!['smoothScroll','wheelPages'].includes(style.wheelAction)) style.wheelAction=initial.wheelAction;
  marks=Array.isArray(marks)?marks.filter(m=>m && typeof m.chapter==='string' && typeof m.title==='string').slice(0,200):[];
  let index=0,serial=0,stamp='',model=null,ready=false,alive=true,port=null,allowedImages=[],allowedLinks=new Set();
  let queue=Promise.resolve(), pendingImages=new Map();
  const header=el('div','r-toolbar'),footer=el('div','r-footer'),findBar=el('div','r-findbar'),status=el('span','r-counter');
  const frame=el('iframe','r-page');
  frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';frame.title=item.title;
  frame.src=new URL('./viewer.html',import.meta.url).href;
  const TOC=select(tr('toc'),book.toc.map(x=>[x.target,'\u2002'.repeat(Math.min(x.depth,4))+x.title]),'',target=>go(target));
  TOC.classList.add('r-toc');
  const title=el('strong','r-title',item.title); title.title=item.title;
  const settingsButton=button(tr('tools'),tools,'small r-reader-options','Aa · '+style.size);
  header.append(button(tr('back'),back,'small','‹'),title,button(tr('search'),()=>{findBar.hidden=!findBar.hidden;if(!findBar.hidden)query.focus();},'small','⌕'),
    settingsButton);
  const query=el('input','r-query');query.type='search';query.placeholder=tr('search');query.setAttribute('aria-label',tr('search'));query.maxLength=250;
  const tally=el('output','r-counter');let findTimer;
  function find(step=0){port?.postMessage({type:'find',chapter:stamp,text:query.value,step});}
  query.oninput=()=>{clearTimeout(findTimer);findTimer=setTimeout(()=>find(),150);};
  query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();find(e.shiftKey?-1:1);}if(e.key==='Escape'){findBar.hidden=true;frame.focus();}};
  findBar.hidden=true;
  findBar.append(query,tally,button(tr('findPrev'),()=>find(-1),'small','↑'),button(tr('findNext'),()=>find(1),'small','↓'),
    button(tr('close'),()=>{findBar.hidden=true;query.value='';find();frame.focus();},'small','×'));
  const prev=button(tr('previousChapter'),()=>go(book.sections[index-1]?.target),'small','‹');
  const next=button(tr('nextChapter'),()=>go(book.sections[index+1]?.target),'small','›');
  footer.append(prev,TOC,next,status);
  const pageWrap=el('div','r-paper');pageWrap.append(frame);
  function updateFooter() {
    prev.disabled=index<=0;next.disabled=index>=book.sections.length-1;
    const fraction=Number.isFinite(positions?.fraction)?positions.fraction:0;
    status.textContent=(index+1)+' / '+book.sections.length+' · '+Math.round((index+fraction)*100/book.sections.length)+'%';
  }
  function remember(position,fraction) {
    const key=typeof position?.key==='string'?position.key.slice(0,1500):'';
    positions={chapter:book.sections[index].target,key,offset:clipInt(position?.offset,0,8_000_000),fraction:Math.max(0,Math.min(1,Number(fraction)||0))};
    save(positions);updateFooter();
  }
  function register(items) {
    for(const n of items){
      if(typeof n!=='object'||!n) continue;
      if(n.tag==='img'){n.index=allowedImages.length;allowedImages.push(n.ref);delete n.ref;}
      if(n.tag==='a' && n.ref) allowedLinks.add(n.ref);
      if(n.children) register(n.children);
    }
  }
  async function go(target,location) {
    if(!target || !alive)return;
    const hash=target.indexOf('#');
    const path=hash<0?target:target.slice(0,hash),fragment=hash<0?'':localFragment(target.slice(hash+1));
    const idx=book.sections.findIndex(s=>s.target===path);
    if(idx<0)return;
    const request=++serial;
    try {
      const chapter=await book.chapter(idx);
      if(!alive || request!==serial)return;
      index=idx;stamp=String(request);allowedImages=[];allowedLinks=new Set();pendingImages=new Map();
      register(chapter.blocks);
      const key=fragment?chapter.anchors.get(fragment):location?.key || '';
      positions={chapter:path,key:key||'',offset:location?.offset||0,fraction:location?.fraction||0};
      model={type:'show',chapter:stamp,lang,blocks:chapter.blocks,position:location?.end?{end:true}:positions,style};
      if(ready)port.postMessage(model);
      if(book.toc.some(x=>x.target===target)) TOC.value=target;
      else TOC.value=book.toc.find(x=>x.target.split('#')[0]===path)?.target || '';
      pageWrap.querySelector('.r-error')?.remove();frame.hidden=false;
      query.value='';tally.textContent='';save(positions);updateFooter();
    } catch(error){
      if(!alive||request!==serial)return;
      index=idx;TOC.value=target;frame.hidden=true;pageWrap.querySelector('.r-error')?.remove();
      const message=el('p','r-error',tr(error.code||'bookInvalid'));
      message.append(button(tr('retry'),()=>go(target,location)));pageWrap.append(message);updateFooter();
    }
  }
  function loadImage(id,job,chapter) {
    if(!Number.isInteger(id) || !Number.isInteger(job) || !allowedImages[id] || pendingImages.get(id)===job)return;
    pendingImages.set(id,job);
    const current=()=>alive && chapter===stamp && pendingImages.get(id)===job;
    const reply=blob=>{if(current())port.postMessage({type:'image',index:id,job,chapter,blob});};
    const ref=allowedImages[id];queue=queue.then(async()=>{
      if(!current())return;
      const blob=await book.image(ref);
      if(!blob){reply(null);return;}if(!current())return;
      const {bitmap}=await bitmapFor(blob);
      try {
        if(!current())return;
        const canvas=new OffscreenCanvas(bitmap.width,bitmap.height);
        canvas.getContext('2d').drawImage(bitmap,0,0);
        const safe=await canvas.convertToBlob({type:'image/webp',quality:.9});
        reply(safe);
      } finally {bitmap.close();}
    }).catch(()=>reply(null));
  }
  const startup=setTimeout(()=>{if(alive&&!ready){frame.hidden=true;pageWrap.append(el('p','r-error',tr('unavailable')));}},9000);
  frame.onload=()=>{
    if(!alive)return;
    ready=false;port?.close();
    const channel=new MessageChannel();port=channel.port1;
    port.onmessage=({data:m})=>{
      if(!alive || !m)return;
      if(m.type==='ready'){
        ready=true;clearTimeout(startup);pageWrap.querySelector('.r-error')?.remove();frame.hidden=false;
        if(model)port.postMessage(model);
        if(document.activeElement===document.body)frame.focus({preventScroll:true});return;
      }
      if(m.chapter!==stamp)return;
      if(m.type==='position')remember(m.position,m.fraction);
      if(m.type==='textStep' && (m.step===1 || m.step===-1)){
        const size=clipInt(style.size+m.step,12,40,18);
        if(size!==style.size){style.size=size;apply();}
      }
      if(m.type==='turnChapter' && (m.step===1 || m.step===-1))
        go(book.sections[index+m.step]?.target,m.step===-1?{end:true}:undefined);
      if(m.type==='found')tally.textContent=m.current+' / '+m.total;
      if(m.type==='image')loadImage(m.index,m.job,m.chapter);
      if(m.type==='unloadImage')pendingImages.delete(m.index);
      if(m.type==='link' && allowedLinks.has(m.ref))go(m.ref);
      if(m.type==='selectedFile' && m.file instanceof File && /\.(?:txt|epub)$/i.test(m.file.name) && m.file.size<=512*1024*1024){
        importFiles([{file:m.file,name:m.file.name}]);
      }
    };
    frame.contentWindow.postMessage('cyberloafing.reader.connect','*',[channel.port2]);
  };
  shell.replaceChildren(header,findBar,pageWrap,footer);
  function apply(){
    settingsButton.textContent='Aa · '+style.size;
    prefs.write('style',style);
    if(model)model.style=style;
    if(ready)port.postMessage({type:'style',chapter:stamp,style});
  }
  function tools() {
    const {box,close,shade}=modal(shell,tr('tools'),tr('close'));
    shade.addEventListener('reader-close',()=>queueMicrotask(()=>{
      if(alive && !shell.querySelector('.r-shade')) frame.focus({preventScroll:true});
    }),{once:true});
    box.append(el('h4','',tr('readerInputs')));
    for(const [key,values] of [['pageKeys',['horizontalKeys','verticalKeys','noArrowKeys']],['wheelAction',['smoothScroll','wheelPages']]]){
      box.append(field(tr(key),select(tr(key),values.map(v=>[v,tr(v)]),style[key],v=>{style[key]=v;apply();})));
    }
    box.append(el('p','r-gesture-hint',tr('bookGestures')),el('h4','',tr('style')));
    for(const [key,min,max,step] of [['size',12,40,1],['line',1.15,2.8,.05],['gap',0,2,.1],['margin',8,72,2]]){
      const control=el('input','');control.type='range';control.min=min;control.max=max;control.step=step;control.value=style[key];
      control.setAttribute('aria-label',tr(key));const value=el('output','',String(style[key]));
      control.oninput=()=>{style[key]=+control.value;value.value=control.value;apply();};
      const row=field(tr(key),control);row.append(value);box.append(row);
    }
    for(const [key,values] of [['font',['serif','sans','mono']],['color',['paper','day','mint','night']]]){
      box.append(field(tr(key),select(tr(key),values.map(v=>[v,tr(v)]),style[key],v=>{style[key]=v;apply();})));
    }
    box.append(button(tr('reset'),()=>{style={...initial};apply();close();tools();}));
    const markHead=el('div','r-dialog-head');markHead.append(el('h4','',tr('marks')),button(tr('bookmark'),()=>{
      const p={...positions,title:book.sections[index].title};
      marks=marks.filter(m=>!(m.chapter===p.chapter && m.key===p.key && m.offset===p.offset));
      marks.unshift(p);marks=marks.slice(0,200);prefs.write('marks.'+item.id,marks);
      notify(tr('marked'));close();tools();
    }));box.append(markHead);
    if(!marks.length)box.append(el('p','r-hint',tr('noMarks')));
    marks.forEach((m,i)=>{
      const row=el('div','r-mark');row.append(button(m.title+' · '+Math.round((m.fraction||0)*100)+'%',()=>{close();go(m.chapter,m);},'r-link'),
        button(tr('remove'),()=>{marks.splice(i,1);prefs.write('marks.'+item.id,marks);close();tools();},'small','×'));
      box.append(row);
    });
  }
  const first=book.sections.some(s=>s.target===progress?.chapter)?progress.chapter:book.sections[0].target;
  go(first,progress);
  return {flush:()=>{if(positions?.chapter)save(positions,true);},
    dispose(){alive=false;clearTimeout(startup);clearTimeout(findTimer);port?.close();book.destroy?.();}};
}
