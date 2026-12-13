// Current scene and its selected successor share decoded Image references.
// A superseded warm download can finish, but it cannot paint or start more work.
const scenes=new Map(),requests=new Map();
let queue=null,flight=null;
const keyOf=url=>globalThis.document?.baseURI?new URL(url,document.baseURI).href:url;
function request(url,warm=false){
 if(!url)return null;
 const key=keyOf(url);
 let record=requests.get(key)??(flight?.key===key?flight:null);
 if(record){
  requests.set(key,record);
  if(!warm&&record.warm){
   record.warm=false;
   if('fetchPriority' in record.image)record.image.fetchPriority='auto';
  }
  return record;
 }
 const image=new Image();
 if(warm&&'fetchPriority' in image)image.fetchPriority='low';
 record={key,url,image,warm,status:'loading',promise:null};
 record.promise=new Promise(resolve=>{
  let settled=false;
  const finish=ok=>{if(settled)return;settled=true;image.onload=image.onerror=null;record.status=ok?'ready':'failed';resolve(ok);};
  image.onload=async()=>{
   try{await image.decode?.();}catch{/* Some browsers reject decode after a successful load. */}
   finish(image.naturalWidth>0&&image.naturalHeight>0);
  };
  image.onerror=()=>finish(false);image.decoding='async';image.src=url;
 });
 requests.set(key,record);return record;
}

function prune(retain){
 while(scenes.size>(queue?1:2))scenes.delete(scenes.keys().next().value);
 const active=new Set(queue?.keys);
 if(retain)active.add(keyOf(retain));
 for(const plan of scenes.values())for(const r of Object.values(plan.assets))if(r)active.add(r.key);
 for(const key of requests.keys())if(!active.has(key))requests.delete(key);
}

export function cancelWarmImages(retain){
 queue?.dispose();queue=null;prune(retain);
}

// A panorama may inherit an already warmed hit without fetching or displaying it.
export function prepareImages(key,urls,retain){
 const cached=scenes.get(key);
 if(cached&&!Object.values(cached.assets).some(r=>r?.status==='failed')){
  scenes.delete(key);scenes.set(key,cached);cancelWarmImages(retain);return cached;
 }
 // A failed hint is retried on real entry, never by the background queue.
 if(globalThis.navigator?.onLine!==false)for(const url of Object.values(urls)){
  if(url&&requests.get(keyOf(url))?.status==='failed')requests.delete(keyOf(url));
 }
 const assets=Object.fromEntries(Object.entries(urls).map(([name,url])=>[name,request(url)]));
 let timer;
 const ready=Promise.all([assets.background?.promise,assets.idle?.promise]);
 const gate=Promise.race([ready,new Promise(resolve=>{timer=setTimeout(resolve,600);})]).finally(()=>clearTimeout(timer));
 const plan={assets,gate};scenes.delete(key);scenes.set(key,plan);
 cancelWarmImages(retain);
 return plan;
}

export function canWarmImages(nav=globalThis.navigator,doc=globalThis.document){
 const c=nav?.connection;
 return nav?.onLine!==false&&!c?.saveData&&!['slow-2g','2g'].includes(c?.effectiveType)&&
  !doc?.hidden&&doc?.visibilityState!=='hidden';
}

// A slow request has one continuation, even across repeated route changes.
function finishFlight(){flight=null;queue?.schedule();}

/** One low-priority transfer at a time, after visible images and a paint.
 * Only the active owner may continue after a tab switch or a pending decode. */
export function warmImages(owner,urls,after){
 const doc=owner?.ownerDocument,win=doc?.defaultView;
 if(!win||!urls.length)return;
 const keys=new Set(urls.map(keyOf));
 let idle,frame,ready=false,closed=false;
 const plan={keys,dispose,schedule};
 function dispose(){
  closed=true;
  doc.removeEventListener('visibilitychange',schedule);
  win.removeEventListener('online',schedule);
  win.navigator.connection?.removeEventListener?.('change',schedule);
  if(frame!=null)win.cancelAnimationFrame(frame);
  if(idle!=null)(win.cancelIdleCallback??win.clearTimeout).call(win,idle);
 }
 // Detach callbacks, but leave the decoded records for the next synchronous mount.
 function stop(){if(queue===plan){dispose();queue=null;}}
 function active(){
  if(closed||queue!==plan)return false;
  if(!owner.isConnected){stop();return false;}
  return canWarmImages(win.navigator,doc);
 }
 function schedule(){
  if(!ready||flight||frame!=null||idle!=null||!active())return;
  frame=win.requestAnimationFrame(()=>{
   frame=null;
   if(!active())return;
   idle=win.requestIdleCallback?win.requestIdleCallback(pump,{timeout:300}):win.setTimeout(pump,16);
  });
 }
 function pump(){
  idle=null;
  if(flight||!active())return;
  const url=urls.find(u=>!requests.has(keyOf(u)));
  if(!url){dispose();return;}
  flight=request(url,true);
  flight.promise.then(finishFlight);
 }
 queue?.dispose();queue=plan;prune();
 doc.addEventListener('visibilitychange',schedule);
 win.addEventListener('online',schedule);
 win.navigator.connection?.addEventListener?.('change',schedule);
 Promise.resolve(after).then(ok=>{if(ok===false){stop();return;}ready=true;schedule();});
 return stop;
}

/** A displayed image owns its callbacks. Decoded pixels never decide pose or life state. */
export function bindPreparedImage(img,record,onReady){
 if(!record)return()=>{};
 let alive=true,settled=false,decoding=false;
 const finish=ok=>{if(!alive||settled)return;settled=true;img.onload=img.onerror=null;onReady(ok);};
 const check=async()=>{
  if(!alive||settled||decoding||!img.complete||!img.naturalWidth)return;
  decoding=true;
  try{if(record.status!=='ready')await img.decode?.();}catch{/* Use valid loaded intrinsic dimensions as fallback. */}
  finish(img.naturalWidth>0&&img.naturalHeight>0);
 };
 img.onload=check;img.onerror=()=>finish(false);img.src=record.url;
 record.promise.then(ok=>{if(!ok)finish(false);else check();});
 return()=>{alive=false;img.onload=img.onerror=null;};
}
