import {button} from './dom.js';
export {installViewport} from './visualViewport.js';
export {fullscreenButton, lobbyAddress, syncFullscreenButtons} from './immersive.js';

// Some WebKit builds accept the weight axis but draw Hahmlet at its
// lightest weight for every heading. The bundled face has different advances
// at these two weights. Probe only once it loads naturally, never block play.
export function watchTitleWeight(){
 if(!document.fonts)return;
 for(const face of document.fonts){
  if(face.family!=='Hahmlet')continue;
  face.loaded.then(()=>{
   const context=document.createElement('canvas').getContext('2d');
   if(!context)return;
   const width=weight=>{
    context.font=weight+' 48px Hahmlet';
    return context.measureText('이음의 하늘섬 Syntax Atlas').width;
   };
   if(width(100)===width(700))document.documentElement.style.setProperty('--headline','HahmletStatic,var(--reading)');
  },()=>{}); // The CSS stack already handles a failed font request.
 }
}

/** One measured row on every viewport. Paging only changes visibility, never card IDs. */
export function handPageWindow({count,width,cardWidth,gap=5,page=0,pageSize=10,mobile=false}){
 const finite=(value,fallback,min=0)=>Number.isFinite(value)&&value>=min?value:fallback;
 count=Math.floor(finite(count,0));width=finite(width,82);cardWidth=finite(cardWidth,82,1);gap=finite(gap,5);page=Math.floor(finite(page,0));pageSize=Math.max(1,Math.floor(finite(pageSize,10,1)));
 const size=Math.max(1,Math.min(pageSize,Math.floor((width+gap+.5)/(cardWidth+gap)))),pages=Math.max(1,Math.ceil(count/size));
 const current=Math.max(0,Math.min(page,pages-1));return {size,pages,page:current,start:current*size,end:Math.min(count,(current+1)*size)};
}
/** Preserve the first visible physical card when a width/mode change alters page capacity.
 * This is presentation memory only: selection, piles and game state are not touched. */
export function handPageForLayout({cardIds,memory,preserveAnchor=true,...geometry}) {
 let view=handPageWindow({...geometry,count:cardIds.length,page:memory.page});
 if(preserveAnchor && memory.size!==undefined && memory.size!==view.size){
  const index=cardIds.indexOf(memory.anchorId);
  if(index>=0)view=handPageWindow({...geometry,count:cardIds.length,page:Math.floor(index/view.size)});
 }
 return view;
}
export function portraitHandCapacity(width,gap=4,minCardWidth=0){return width<306||(width-gap*5)/6<minCardWidth?5:6;}
/** Landscape gets ten readable cards; narrow screens retain real pagination. */
export function landscapeHandCapacity(width,gap=4,minCardWidth=0){return Math.max(1,Math.min(10,Math.floor((width+gap)/(Math.max(60,minCardWidth)+gap))));}
export function cardPager(zone,{label,title,selected=()=>0,pageSize=14,memory={page:0}}={}){
 let metrics;
 const nav=document.createElement('div');nav.className='card-pager';
 const prev=button('‹',()=>{document.dispatchEvent(new Event('atlas:cancel-drag'));memory.page--;update(true);},'quiet',{'aria-label':'이전 손패 페이지'}),next=button('›',()=>{document.dispatchEvent(new Event('atlas:cancel-drag'));memory.page++;update(true);},'quiet',{'aria-label':'다음 손패 페이지'});
 const status=document.createElement('span');status.setAttribute('aria-live','polite');
 const row=document.createElement('div');row.className='hand-page-row';zone.before(row);row.append(zone);
 nav.append(prev,status,next);row.before(nav);
 const update=(navigate=false)=>{
  const portrait=document.documentElement.dataset.portrait==='true';
  const landscape=!portrait&&document.documentElement.dataset.handheld==='true';
  const cards=[...zone.querySelectorAll(':scope > .word-card')];
  const valid=value=>Number.isFinite(value)&&value>0;
  const measuredGap=parseFloat(getComputedStyle(zone).columnGap),gap=Number.isFinite(measuredGap)&&measuredGap>=0?measuredGap:5;
  const zoneWidth=valid(zone.clientWidth)?zone.clientWidth:(valid(memory.measuredZoneWidth)?memory.measuredZoneWidth:82);
  // A hidden card's computed width may be an unresolved calc(...), not pixels.
  // Measure a visible physical card; preserve valid geometry through zero-size layouts.
  const visible=cards.find(n=>!n.hidden);
  let minCardWidth=0;
  if(portrait||landscape){
   metrics??=zone.ownerDocument.createElement('canvas').getContext('2d');
   for(const node of cards){const word=node.querySelector('.card-word');if(!word)continue;const style=getComputedStyle(word);metrics.font=`${style.fontStyle} ${style.fontWeight} 12px ${style.fontFamily}`;const m=metrics.measureText(word.textContent),spacing=parseFloat(style.letterSpacing)||0;minCardWidth=Math.max(minCardWidth,(Math.max(m.width,(m.actualBoundingBoxLeft||0)+(m.actualBoundingBoxRight||0))+spacing*Math.max(0,word.textContent.length-1))*.8+8.5);}
  }
  // Six is independent of the board's five/six columns. Only a constrained
  // viewport or an actual long word may use the specification's five-card fallback.
  const portraitSize=portraitHandCapacity(zoneWidth,gap,minCardWidth);
  const landscapeSize=landscapeHandCapacity(zoneWidth,gap,minCardWidth);
  // A reserved ten-card row, independent of the last page's occupancy.
  if(!portrait&&!landscape){
   const w=Math.max(74,(zoneWidth-gap*9)/10);
   (zone.closest('.hand-section')??zone).style.setProperty('--hand-width-limit',w+'px');
  }
  const width=portrait?Math.max(1,(zoneWidth-gap*(portraitSize-1))/portraitSize):landscape?Math.max(1,(zoneWidth-gap*(landscapeSize-1))/landscapeSize):(valid(visible?.offsetWidth)?visible.getBoundingClientRect().width:(valid(memory.measuredCardWidth)?memory.measuredCardWidth:82));
  if(portrait)zone.style.setProperty('--portrait-hand-card-width',`${width}px`);else zone.style.removeProperty('--portrait-hand-card-width');
  if(landscape)zone.style.setProperty('--landscape-hand-card-width',`${width}px`);else zone.style.removeProperty('--landscape-hand-card-width');
  memory.measuredZoneWidth=zoneWidth;memory.measuredCardWidth=width;
  const {size,pages,page,start,end}=handPageForLayout({cardIds:cards.map(n=>n.dataset.cardId),memory,preserveAnchor:navigate!==true,width:zoneWidth,cardWidth:width,gap,pageSize:portrait?portraitSize:landscape?landscapeSize:Math.min(pageSize,10)});memory.page=page;memory.size=size;memory.anchorId=cards[start]?.dataset.cardId??null;
  cards.forEach((n,i)=>{n.hidden=i<start||i>=end;n.dataset.absoluteIndex=String(i);});
  zone.style.setProperty('--visible-cards',String(end-start||1));
  zone.dataset.page=String(page);zone.dataset.pageSize=String(size);
  status.replaceChildren();
  if(title){const heading=document.createElement('span');heading.className='pager-hand-title';heading.textContent=title();status.append(heading);}
  const pageNumber=document.createElement('span');pageNumber.textContent=title?(pages>1?`${page+1}/${pages}`:''):`${label} ${page+1} / ${pages} · 전체 ${cards.length}장${selected()?` · 선택 ${selected()}장`:''}`;status.append(pageNumber);
  prev.disabled=page===0;next.disabled=page===pages-1;
 };
 // Paging reacts to committed renders and viewport changes, not animated content.
 const resize=typeof ResizeObserver==='function'?new ResizeObserver(update):null;resize?.observe(zone);
 document.addEventListener('atlas:viewport',update);
 // During a retained battle render, the hand is still empty at mount.
 // renderHand calls update even for a genuinely empty hand. Don't erase the page anchor here.
 if(zone.childElementCount)update();
 return {update,memory,cleanup(){resize?.disconnect();document.removeEventListener('atlas:viewport',update);}};
}

/** Explicit small-screen shop pages; prices and inventory are never regenerated here. */
export function shopViewport(main){
 main.classList.add('responsive-shop');
 const zone=main.querySelector('.shop-inventory'),notices=document.createElement('details'),content=document.createElement('div'),summary=document.createElement('summary');
 notices.className='shop-notices';content.className='shop-notice-content';summary.textContent='입장 준비 · 보스 공략 · 장착 룬';
 content.append(...main.querySelectorAll(':scope > .shop-boss-hint,:scope > .shop-equipped,:scope > .entry-grant'));notices.append(summary,content);zone.before(notices);
 let page=0;const nav=document.createElement('nav'),status=document.createElement('span');nav.className='shop-pager';nav.setAttribute('aria-label','상점 상품 페이지');status.setAttribute('aria-live','polite');
 const prev=button('이전 상품',()=>{page--;update();},'quiet'),next=button('다음 상품',()=>{page++;update();},'quiet');nav.append(prev,status,next);zone.after(nav);
 const shelves=document.createElement('div');shelves.className='shop-shelves';
 main.querySelector('.shop-footer').before(shelves);
 shelves.append(zone,nav,main.querySelector('.shop-services'),notices);
 const update=()=>{
   const items = [...zone.children];
   const width = main.clientWidth;
   const compact = document.documentElement.dataset.shortViewport === 'true';
   const size = compact || width < 720 ? 2 : width < 940 ? 3 : Math.max(1,items.length);
   const pages = Math.max(1, Math.ceil(items.length / size));
   page = Math.max(0, Math.min(page, pages - 1));
   items.forEach((item,i) => { item.hidden = i < page * size || i >= (page + 1) * size; });
   zone.style.setProperty('--shop-columns',String(size));
   nav.hidden = pages === 1;
   const first=page*size+1,last=Math.min(first+size-1,items.length);
   status.textContent=pages===1?'':'상품 '+first+(last===first?'':'~'+last)+' / '+items.length;
   prev.disabled = page === 0;
   next.disabled = page === pages - 1;
 };
 update();document.addEventListener('atlas:viewport',update);return()=>document.removeEventListener('atlas:viewport',update);
}
/** View-only region introduction; entry/choice/shop transitions remain controller-owned. */
export function introViewport(main){main.classList.add('responsive-intro');}
