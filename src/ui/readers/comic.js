// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
import {el,button,select,field,modal} from './controls.js';
import {clipInt} from './text.js';
import {bitmapFor} from './images.js';

const zoomStops=[25,50,75,100,125,150,175,200,250,300,350,400];
const defaults={mode:'single',direction:'ltr',fit:'window',zoom:100,background:'slate'};
export function comicPane(shell,{item,book,prefs,tr,progress,save,back}) {
  let style={...defaults,...prefs.read('style')},alive=true,sequence=0,current=book.names.indexOf(progress?.name);
  for(const [key,values] of [['mode',['single','strip']],['direction',['ltr','rtl']],['fit',['window','width','original']],['background',['slate','warm','black']]]){
    if(!values.includes(style[key]))style[key]=defaults[key];
  }
  style.zoom=clipInt(style.zoom,25,400,100);
  if(current<0)current=clipInt(progress?.index,0,book.names.length-1);
  let fraction=Math.min(1,Math.max(0,Number(progress?.fraction)||0)),raf=0,queue=Promise.resolve(),wanted=new Set();
  const cache=new Map(),pending=new Map(),knownSizes=new Map(),errors=new Map();
  const header=el('div','r-toolbar'),title=el('strong','r-title',item.title),
    stage=el('div','r-comic-stage'),footer=el('div','r-footer'),count=el('output','r-counter');
  stage.tabIndex=0;stage.setAttribute('aria-label',item.title);
  const selector=select(tr('pageList'),book.names.map((name,i)=>[String(i),String(i+1)+' · '+name]),String(current),v=>jump(+v));
  selector.classList.add('r-toc');
  const prev=button(tr('previousPage'),()=>jump(current-1),'small','‹'),next=button(tr('nextPage'),()=>jump(current+1),'small','›');
  const toolsButton=button(tr('tools'),tools,'small r-reader-options',style.zoom+'%');
  header.append(button(tr('back'),back,'small','‹'),title,toolsButton);
  footer.append(prev,selector,next,count);shell.replaceChildren(header,stage,footer);
  let cells=[],singleCanvas=null,previousWheel=0,drag=null;
  function update(){
    toolsButton.textContent=style.zoom+'%';
    prev.disabled=current===0;next.disabled=current===book.names.length-1;
    prev.textContent=style.direction==='rtl'?'›':'‹';next.textContent=style.direction==='rtl'?'‹':'›';
    selector.value=String(current);count.textContent=(current+1)+' / '+book.names.length;
    save({index:current,name:book.names[current],fraction});
  }
  function trim(){
    for(const [index,page] of cache)if(!wanted.has(index)){page.bitmap.close();cache.delete(index);}
  }
  function sizeCanvas(canvas,page,strip=false){
    const width=Math.max(1,stage.clientWidth-(strip?8:0)),height=Math.max(1,stage.clientHeight);
    const fit=style.fit==='original'?1:style.fit==='width'?width/page.width:Math.min(width/page.width,height/page.height);
    canvas.style.width=Math.max(1,Math.round(page.width*fit*clipInt(style.zoom,25,400,100)/100))+'px';
    canvas.style.height='auto';
  }
  function canvasFor(page){
    const canvas=el('canvas','r-image');canvas.width=page.bitmap.width;canvas.height=page.bitmap.height;
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label',book.names[page.index]);
    canvas.getContext('2d',{alpha:true}).drawImage(page.bitmap,0,0);return canvas;
  }
  function get(index){
    if(cache.has(index))return Promise.resolve(cache.get(index));
    if(errors.has(index))return Promise.reject(errors.get(index));
    if(pending.has(index))return pending.get(index);
    const task=queue.then(async()=>{
      if(!alive || !wanted.has(index))return null;
      const result=await bitmapFor(await book.page(index));
      if(!alive || !wanted.has(index)){result.bitmap.close();return null;}
      result.index=index;cache.set(index,result);knownSizes.set(index,[result.width,result.height]);return result;
    });
    pending.set(index,task);
    queue=task.catch(error=>{if(alive)errors.set(index,error);}).finally(()=>pending.delete(index));
    return task;
  }
  function releaseCanvas(canvas){
    if(canvas){canvas.width=1;canvas.height=1;canvas.remove();}
  }
  function showError(cell,e){cell.replaceChildren(el('p','r-error',tr(e.code||'imageInvalid')));}
  function paintSingle(restore=false){
    const request=++sequence;
    wanted=new Set([current,current+1,current-1].filter(i=>i>=0&&i<book.names.length));trim();
    const index=current;
    releaseCanvas(singleCanvas);singleCanvas=null;const cell=el('div','r-single');stage.replaceChildren(cell);
    get(index).then(page=>{
      if(!page||!alive||sequence!==request)return;
      const canvas=canvasFor(page);singleCanvas=canvas;sizeCanvas(canvas,page);
      cell.append(canvas);stage.scrollLeft=style.direction==='rtl'?stage.scrollWidth:0;
      stage.scrollTop=restore?fraction*Math.max(0,stage.scrollHeight-stage.clientHeight):0;
      for(const i of wanted)if(i!==current)get(i).catch(()=>{});
    }).catch(e=>{if(alive&&sequence===request)showError(cell,e);});
  }
  function estimatedWidth(i){
    const [width,height]=knownSizes.get(i)||[740,980];
    const available=Math.max(80,stage.clientWidth-8);
    const scale=style.fit==='original'?1:style.fit==='width'?available/width:Math.min(available/width,stage.clientHeight/height);
    return [Math.max(16,Math.round(width*scale*style.zoom/100)),width/height];
  }
  function layoutCell(cell,i){const [w,ratio]=estimatedWidth(i);cell.style.width=w+'px';cell.style.aspectRatio=String(ratio);}
  let mounted=new Set();
  function paintStrip(){
    wanted=new Set([current,current+1,current-1,current+2].filter(i=>i>=0&&i<book.names.length));trim();
    for(const i of mounted)if(!wanted.has(i)){
      const canvas=cells[i]?.querySelector('canvas');releaseCanvas(canvas);cells[i]?.replaceChildren();mounted.delete(i);
    }
    for(const i of wanted){
      if(mounted.has(i))continue;
      mounted.add(i);const cell=cells[i],request=sequence;
      get(i).then(page=>{
        if(!alive||sequence!==request||!wanted.has(i))return;
        if(!page){mounted.delete(i);return;}
        layoutCell(cell,i);const canvas=canvasFor(page);canvas.style.width='100%';cell.replaceChildren(canvas);
      }).catch(e=>{if(alive&&sequence===request&&wanted.has(i))showError(cell,e);});
    }
  }
  function findPage(){
    if(stage.scrollHeight<=stage.clientHeight+1)return current;
    if(stage.scrollTop>=stage.scrollHeight-stage.clientHeight-1)return cells.length-1;
    const y=stage.scrollTop+Math.min(22,stage.clientHeight*.1);
    let lo=0,hi=cells.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(cells[mid].offsetTop<=y)lo=mid+1;else hi=mid;}
    return Math.max(0,lo-1);
  }
  function track(){
    if(!alive || stage.clientHeight===0)return;
    if(style.mode==='strip'){
      current=findPage();
      const cell=cells[current];fraction=Math.max(0,Math.min(1,(stage.scrollTop-cell.offsetTop)/Math.max(1,cell.offsetHeight)));
      paintStrip();
    }else fraction=stage.scrollHeight>stage.clientHeight?stage.scrollTop/(stage.scrollHeight-stage.clientHeight):0;
    update();
  }
  function draw(restore=true){
    stage.dataset.ground=style.background;
    if(style.mode==='single'){mounted.clear();cells=[];paintSingle(restore);}
    else{
      sequence++;releaseCanvas(singleCanvas);singleCanvas=null;
      for(const cell of cells)releaseCanvas(cell.querySelector('canvas'));
      mounted.clear();cells=[];
      const list=el('div','r-strip');
      book.names.forEach((name,i)=>{const cell=el('div','r-slot');layoutCell(cell,i);list.append(cell);cells.push(cell);});
      stage.replaceChildren(list);
      const selected=cells[current];
      stage.scrollTop=selected.offsetTop+(restore?fraction*selected.offsetHeight:0);paintStrip();
    }
    update();
  }
  function jump(index){
    if(index<0||index>=book.names.length)return;
    current=index;fraction=0;
    if(style.mode==='single')paintSingle();
    else{stage.scrollTop=cells[index].offsetTop;paintStrip();}
    update();
  }
  stage.onscroll=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;track();});};
  stage.onkeydown=e=>{
    if(e.ctrlKey || e.altKey || e.metaKey || e.shiftKey)return;
    const rtl=style.direction==='rtl';
    const keys={ArrowRight:rtl?-1:1,ArrowLeft:rtl?1:-1,PageDown:1,PageUp:-1};
    if(e.key in keys){e.preventDefault();jump(current+keys[e.key]);}
    if(e.key==='Home'||e.key==='End'){e.preventDefault();jump(e.key==='Home'?0:book.names.length-1);}
  };
  function zoomAt(value, x, y) {
    value=clipInt(value,25,400,100);
    if(style.zoom===value)return;
    const anchor=style.mode==='single'?singleCanvas:
      (document.elementFromPoint(x,y)?.closest('.r-slot') || cells[current]);
    const before=anchor?.getBoundingClientRect();
    const fx=before?.width?Math.max(0,Math.min(1,(x-before.left)/before.width)):.5;
    const fy=before?.height?Math.max(0,Math.min(1,(y-before.top)/before.height)):.5;
    style.zoom=value;prefs.write('style',style);
    if(style.mode==='strip') cells.forEach(layoutCell);
    else if(singleCanvas && cache.has(current)) sizeCanvas(singleCanvas,cache.get(current));
    if(before){
      const after=anchor.getBoundingClientRect();
      stage.scrollLeft+=after.left+after.width*fx-x;
      stage.scrollTop+=after.top+after.height*fy-y;
    }
    track();toolsButton.textContent=value+'%';
  }
  let zoomDelta=0,lastZoomWheel=0;
  stage.addEventListener('wheel',e=>{
    if(e.altKey||e.metaKey||e.shiftKey)return;
    if(e.ctrlKey){
      e.preventDefault();
      const now=performance.now(),delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?stage.clientHeight:1);
      if(now-lastZoomWheel>160 || Math.sign(zoomDelta)!==Math.sign(delta))zoomDelta=0;
      lastZoomWheel=now;zoomDelta+=delta;
      if(Math.abs(zoomDelta)<12)return;
      const value=zoomDelta<0?zoomStops.find(v=>v>style.zoom):zoomStops.findLast(v=>v<style.zoom);
      zoomDelta=0;if(value!==undefined)zoomAt(value,e.clientX,e.clientY);
      return;
    }
    zoomDelta=0;
    if(style.mode!=='single'||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
    const atStart=stage.scrollTop<=1,atEnd=stage.scrollTop+stage.clientHeight>=stage.scrollHeight-1;
    if(!((e.deltaY>0&&atEnd)||(e.deltaY<0&&atStart)))return;
    e.preventDefault();if(Math.abs(e.deltaY)<2 || performance.now()-previousWheel<340)return;
    previousWheel=performance.now();jump(current+(e.deltaY>0?1:-1));
  },{passive:false});
  stage.onpointerdown=e=>{if(e.button!==0||e.pointerType==='touch')return;stage.focus({preventScroll:true});drag={x:e.clientX,y:e.clientY,left:stage.scrollLeft,top:stage.scrollTop};stage.setPointerCapture(e.pointerId);};
  stage.onpointermove=e=>{if(drag){stage.scrollLeft=drag.left+drag.x-e.clientX;stage.scrollTop=drag.top+drag.y-e.clientY;}};
  stage.onlostpointercapture=stage.onpointerup=stage.onpointercancel=()=>{drag=null;};
  function tools(){
    const {box,close}=modal(shell,tr('tools'),tr('close'));
    box.append(el('h4','',tr('comicAppearance')),el('p','r-gesture-hint',tr('comicGestures')));
    const choices=[...new Set([...zoomStops,style.zoom])].sort((a,b)=>a-b);
    for(const [key,values] of [['mode',['single','strip']],['direction',['ltr','rtl']],['fit',['window','width','original']],
      ['zoom',choices],['background',['slate','warm','black']]]){
      const selectBox=select(tr(key),values.map(v=>[String(v),key==='zoom'?v+'%':tr(v)]),String(style[key]),v=>{
        if(key==='zoom'){
          const r=stage.getBoundingClientRect();zoomAt(+v,r.left+r.width/2,r.top+r.height/2);
        }else{style[key]=v;prefs.write('style',style);draw();}
      });
      box.append(field(tr(key),selectBox));
    }
    box.append(button(tr('reset'),()=>{style={...defaults};prefs.write('style',style);close();draw();}));
  }
  let resize;
  const observer=new ResizeObserver(()=>{clearTimeout(resize);resize=setTimeout(()=>{if(alive && stage.clientHeight)draw();},140);});
  observer.observe(stage);draw();stage.focus({preventScroll:true});
  return {flush(){save({index:current,name:book.names[current],fraction},true);},dispose(){
    alive=false;observer.disconnect();clearTimeout(resize);cancelAnimationFrame(raf);
    releaseCanvas(singleCanvas);for(const cell of cells)releaseCanvas(cell.querySelector('canvas'));for(const page of cache.values())page.bitmap.close();cache.clear();
  }};
}
