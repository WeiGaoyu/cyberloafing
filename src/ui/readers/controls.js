// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
const words={
  novel:['小说书架','Bookshelf'],comic:['漫画书架','Comics shelf'],library:['书架','Library'],read:['开始阅读','Read'],resume:['继续阅读','Continue'],
  novelDrop:['拖入 TXT 或 EPUB','Drop a TXT or EPUB here'],comicDrop:['拖入 CBZ、图片或图片文件夹','Drop a CBZ, images or an image folder here'],
  importNovel:['导入小说','Import book'],importComic:['导入漫画','Import comic'],folder:['图片文件夹','Image folder'],sample:['内置读物','Included title'],
  sampleBook:['潮汐观测手记','A notebook by the tide'],sampleComic:['漂流瓶的航程','A bottle at sea'],local:['本地副本','Local copy'],
  cancel:['取消','Cancel'],close:['关闭','Close'],remove:['移除','Remove'],confirmRemove:['从书架移除此副本及其阅读记录？原文件将保留。','Remove this copy and its reading record from the shelf? Your original file will be kept.'],
  loading:['正在打开…','Opening…'],empty:['所选内容没有可阅读的章节或图片。','No readable chapters or images were found.'],
  encoding:['无法用此编码读取，请检查文件或更换编码。','This encoding could not read the file. Check it or choose another encoding.'],
  chooseEncoding:['确认文本编码','Confirm text encoding'],encodingHint:['检查预览，以正确的编码导入。','Check the preview before importing.'],
  import:['导入','Import'],encodingName:['文本编码','Text encoding'],encodingAuto:['自动识别','Detect automatically'],preview:['文本预览','Text preview'],
  archiveInvalid:['压缩包损坏，或文件内容与目录信息不一致。','The archive is damaged or its entries do not match its directory.'],
  archivePath:['压缩包包含不安全或重名的路径。','The archive contains an unsafe or duplicate path.'],
  archiveUnsupported:['请选择普通的、未加密的 ZIP/CBZ/EPUB 文件。','Choose a standard, unencrypted ZIP/CBZ/EPUB file.'],
  archiveLimit:['文件数量、解压大小或压缩比超过阅读器上限。','The number, expanded size or compression ratio of the entries exceeds the reader limit.'],
  tooLarge:['文件太大，请分卷后再导入。','The file is too large. Split it before importing.'],
  bookInvalid:['无法读取此 EPUB 的目录或章节。','The EPUB navigation or chapter could not be read.'],
  imageInvalid:['无法解码这张图片，仍可跳到其他页。','This image could not be decoded. You can still open another page.'],
  imageLimit:['这张图片超出安全解码尺寸，仍可跳到其他页。','This image exceeds the decode limit. You can still open another page.'],
  storage:['本地保存失败，请检查存储空间。','Local saving failed. Check your available storage.'],
  unavailable:['本地读物暂时无法打开。请重新选择文件。','This copy is unavailable. Select the file again.'],
  unsupported:['此模式不支持所选文件格式。','This file type is unsupported in this reader.'],
  toc:['目录','Contents'],chapter:['章','ch.'],page:['页','p.'],prev:['上一项','Previous'],next:['下一项','Next'],
  pageKeys:['翻页按键','Page-turn keys'],horizontalKeys:['← → 左右键','← → Left / right'],
  verticalKeys:['↑ ↓ 上下键','↑ ↓ Up / down'],noArrowKeys:['不绑定方向键','No arrow shortcut'],
  wheelAction:['普通滚轮','Mouse wheel'],smoothScroll:['连续滚动','Scroll continuously'],wheelPages:['逐屏翻页','Turn one page'],
  readerInputs:['翻页与滚轮','Page turns & wheel'],comicAppearance:['画面','Appearance'],
  bookGestures:['Ctrl + 滚轮调字号。翻到章末或章首，再翻一次就会换章。','Ctrl + wheel changes text size. One more turn at a chapter boundary opens the adjacent chapter.'],
  comicGestures:['Ctrl + 滚轮以指针处为中心缩放，普通滚轮继续阅读。','Ctrl + wheel zooms around the pointer. Use the wheel alone to keep reading.'],
  tools:['阅读选项','Reading tools'],style:['排版','Typography'],search:['章节内查找','Find in chapter'],findNext:['下一处','Next match'],findPrev:['上一处','Previous match'],
  bookmark:['添加书签','Add bookmark'],marks:['书签','Bookmarks'],noMarks:['还没有书签','No bookmarks yet'],marked:['已保存书签','Bookmark saved'],
  size:['字号','Text size'],line:['行高','Line height'],gap:['段距','Paragraph gap'],margin:['页边距','Margins'],font:['字体','Typeface'],
  serif:['衬线','Serif'],sans:['无衬线','Sans serif'],mono:['等宽','Monospace'],color:['阅读配色','Page color'],
  paper:['纸张','Paper'],day:['白色','White'],mint:['薄荷','Mint'],night:['夜色','Night'],reset:['恢复默认','Reset defaults'],
  single:['单页','Single page'],strip:['长条','Continuous strip'],mode:['阅读模式','Reading mode'],direction:['翻页方向','Page direction'],
  ltr:['从左到右','Left to right'],rtl:['从右到左','Right to left'],fit:['图片适配','Image fit'],
  window:['适应窗口','Fit window'],width:['适应宽度','Fit width'],original:['原始比例','Original scale'],
  zoom:['缩放','Zoom'],background:['背景','Background'],slate:['石板灰','Slate'],warm:['暖白','Warm white'],black:['黑色','Black'],
  pageList:['跳至页面','Go to page'],sectionPosition:['段落位置','Text position'],ready:['就绪','Ready'],
  shelfInfo:['阅读进度保存在此设备','Reading progress is saved on this device'],back:['返回书架','Back to shelf'],
  open:['打开','Open'],previousChapter:['上一章','Previous chapter'],nextChapter:['下一章','Next chapter'],
  previousPage:['上一页','Previous page'],nextPage:['下一页','Next page'],sampleOrigin:['原创短篇','Original short story'],
  sampleArt:['原创图集','Original illustration'],bookOptions:['导入选项','Import options'],retry:['重试','Retry'],
};
export const translate=lang=>key=>words[key]?.[lang==='zh-CN'?0:1] ?? key;
export const localeKeys=()=>Object.keys(words);
export function el(tag,cls,text){
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!==undefined) node.textContent=text;
  return node;
}
export function button(label,callback,cls='',face=''){
  const node=el('button','r-button '+cls,face||label);
  node.type='button';node.title=label;node.setAttribute('aria-label',label);
  node.addEventListener('click',callback);
  return node;
}
export function select(label,choices,value,change){
  const node=el('select','r-select');node.title=label;node.setAttribute('aria-label',label);
  for(const [key,text] of choices){const option=el('option','',text);option.value=key;node.append(option);}
  node.value=value;
  node.onchange=()=>change(node.value);
  return node;
}
export function field(label,input){
  const wrap=el('label','r-field');wrap.append(el('span','',label),input);return wrap;
}
export function modal(shell,title,closeLabel){
  const shade=el('div','r-shade');
  const box=el('section','r-dialog');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title);
  const head=el('div','r-dialog-head');head.append(el('h3','',title));
  const before=document.activeElement;
  const changed=()=>shell.dispatchEvent(new CustomEvent('reader-interaction',{bubbles:true,detail:!!shell.querySelector('.r-shade')}));
  function close(){shade.dispatchEvent(new Event('reader-close'));shade.remove();changed();if(before?.isConnected) before.focus({preventScroll:true});}
  const exit=button(closeLabel,close,'small','×');head.append(exit);box.append(head);shade.append(box);shell.append(shade);changed();
  function onKey(e){
    if(e.key==='Escape'){e.stopPropagation();close();}
    if(e.key==='Tab'){
      const nodes=Array.from(box.querySelectorAll('button,input,select,textarea,[tabindex="0"]')).filter(n=>!n.disabled);
      if(!nodes.length)return;
      if(e.shiftKey && document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1).focus();}
      if(!e.shiftKey && document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0].focus();}
    }
  }
  shade.onkeydown=onKey;shade.onclick=e=>{if(e.target===shade) close();};
  exit.focus({preventScroll:true});return {box,close,shade};
}
