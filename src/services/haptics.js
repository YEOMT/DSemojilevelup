// This preference belongs to the device. It is never included in a profile,
// an attack receipt, the audio preferences or the expedition save.
const key='syntax-atlas.impact-vibration';

export function createImpactHaptics(host=globalThis){
 const doc=host.document,attempted=new WeakSet();
 let owner=null,until=0,sessionPreference;
 const supported=()=>{
  try{return typeof host.navigator?.vibrate==='function';}catch{return false;}
 };
 const enabled=()=>{
  if(sessionPreference!==undefined)return sessionPreference;
  try{return host.localStorage?.getItem(key)==='on';}catch{return false;}
 };
 const hide=()=>{if(doc.hidden)cancel();};
 const storage=e=>{if((!e.key||e.key===key)&&!enabled())cancel();};
 function cancel(session){
  if(!owner||session&&session!==owner)return;
  owner=null;
  doc.removeEventListener('visibilitychange',hide);
  host.removeEventListener('pagehide',onExit);
  host.removeEventListener('storage',storage);
  if(host.performance.now()<until)try{host.navigator.vibrate(0);}catch{/* Optional device output. */}
 }
 function onExit(){cancel();}
 function setEnabled(value){
  if(!value)cancel();
  try{host.localStorage.setItem(key,value?'on':'off');sessionPreference=undefined;}
  catch{sessionPreference=!!value;} // Storage may be blocked in a private tab.
 }
 function hit(receipt,profile,settings){
  const session=settings.replaySessionId;
  if(!settings.liveAttack||!session||!receipt?.attackId||attempted.has(receipt))return;
  attempted.add(receipt);
  if(!profile.vibrationMs||!receipt.actualHpLoss||settings.signal?.aborted||doc?.hidden||
    settings.effectsOff||settings.reducedMotion||host.matchMedia?.('(prefers-reduced-motion: reduce)').matches||
    !supported()||!enabled())return;
  cancel();
  try{
   if(host.navigator.vibrate(profile.vibrationMs)===false)return;
  }catch{return;}
  owner=session;until=host.performance.now()+profile.vibrationMs;
  doc.addEventListener('visibilitychange',hide);
  host.addEventListener('pagehide',onExit);
  host.addEventListener('storage',storage);
 }
 return {supported,enabled,setEnabled,hit,cancel};
}

export const impactHaptics=createImpactHaptics();
