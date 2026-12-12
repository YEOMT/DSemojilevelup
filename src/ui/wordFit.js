// Presentation-only fitting. Cache actual font measurements, never infer from letters.
const measurements=new Map(),fits=new Map();
let canvasContext;
export function clearWordFitCache(){measurements.clear();fits.clear();}
export function fitMeasuredWord({available,maxSize=22,minSize=12,minScale=.8,measure}){
 const width=Math.max(1,available),full=measure(maxSize);
 if(full<=width)return {size:maxSize,scale:1,readable:true,width:full};
 const natural=Math.min(maxSize,width/full*maxSize);
 let size=Math.max(minSize,Math.floor(natural*10)/10),measured=measure(size);
 let scale=Math.min(1,width/measured);
 if(scale<minScale){
  // Report the constrained result rather than silently claim the reading floor.
  size=Math.floor(size*scale/minScale*10)/10;
  measured=measure(size);scale=Math.min(1,width/measured);
 }
 return {size,scale:Math.max(minScale,scale),readable:size>=minSize,width:measured*Math.max(minScale,scale)};
}
export function applyMeasuredWordFit(word,{maxSize=22,minScale=.8}={}){
 const body=word.parentElement,style=getComputedStyle(word),bodyStyle=getComputedStyle(body);
 const available=Math.max(1,body.clientWidth-parseFloat(bodyStyle.paddingLeft)-parseFloat(bodyStyle.paddingRight)-.5);
 const text=word.textContent,font=`${style.fontStyle} ${style.fontWeight}`,family=style.fontFamily,spacing=parseFloat(style.letterSpacing)||0;
 const key=JSON.stringify([text,font,family,spacing,available,maxSize,minScale]);
 let fit=fits.get(key);
 if(!fit){
  canvasContext??=word.ownerDocument.createElement('canvas').getContext('2d');
  const measure=size=>{
   const key=JSON.stringify([text,font,family,spacing,size]);
   if(measurements.has(key))return measurements.get(key);
   canvasContext.font=`${font} ${size}px ${family}`;
   const m=canvasContext.measureText(text),width=Math.max(m.width,(m.actualBoundingBoxLeft||0)+(m.actualBoundingBoxRight||0))+spacing*Math.max(0,text.length-1);
   measurements.set(key,width);return width;
  };
  fit=fitMeasuredWord({available,maxSize,minScale,measure});fits.set(key,fit);
  if(fits.size>1500){fits.clear();measurements.clear();}
 }
 word.style.setProperty('--measured-word-size',fit.size+'px');
 word.style.setProperty('--measured-word-scale',String(fit.scale));
 word.dataset.wordFitReadable=String(fit.readable);
 if(body.parentElement.classList.contains('turn-sealed'))fitSeal(word);
 if(body.parentElement.classList.contains('frost-card'))fitCore(body);
}

function fitCore(body){
 const marker=body.querySelector('.frost-core-marker');
 if(!marker)return;
 const pos=body.querySelector('.pos-label').getBoundingClientRect();
 if(!pos.width)return; // Handheld sentence cards have no visible header.
 const gap=body.querySelector('.card-value').getBoundingClientRect().left-pos.right;
 marker.style.setProperty('--core-x',(pos.right+gap/2-body.getBoundingClientRect().left)+'px');
 marker.style.setProperty('--core-space',Math.max(0,gap)+'px');
}

// Mask around the actual scaled word after fitting, including after a page
// change or rotation. The slash is separate so drawing it never moves the text.
function fitSeal(word){
 const body=word.parentElement,box=body.getBoundingClientRect();
 body.toggleAttribute('data-tight',box.height<44);
 const range=word.ownerDocument.createRange();
 range.selectNodeContents(word);
 const ink=range.getBoundingClientRect(),style=getComputedStyle(word);
 canvasContext.font=`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
 const m=canvasContext.measureText(word.textContent);
 const base=ink.top+(m.fontBoundingBoxAscent??ink.height);
 const inkTop=m.fontBoundingBoxAscent?base-m.actualBoundingBoxAscent:ink.top;
 const inkBottom=m.fontBoundingBoxAscent?base+m.actualBoundingBoxDescent:ink.bottom;
 const top=body.querySelector('.card-topline').getBoundingClientRect().bottom;
 const desired=document.documentElement.dataset.handheld==='true'?16:22;
 const space=box.bottom-inkBottom;
 body.style.setProperty('--seal-size',Math.min(desired,Math.max(10,space))+'px');
 const stamp=body.querySelector('.word-seal');
 const origin=stamp.offsetLeft+stamp.parentElement.offsetLeft+stamp.offsetWidth*.82;
 const left=ink.left-box.left-origin-2,right=ink.right-box.left-origin+2;
 const y=inkTop-top-2,bottom=inkBottom-top+2;
 body.style.setProperty('--seal-start',(top-box.top)+'px');
 body.style.setProperty('--seal-origin',origin+'px');
 body.style.setProperty('--seal-mask',`polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${left}px ${y}px,${right}px ${y}px,${right}px ${bottom}px,${left}px ${bottom}px,${left}px ${y}px)`);
}
