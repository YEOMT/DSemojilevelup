// Offline, separate evidence passes. Neither trace nor recording runs in
// tests/beta096-perf.mjs's timing rounds. WebM contains the actual attack bus.
import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
import {mountAttackProbe} from './helpers/attack096.js';
import {mountSoundProbe} from './helpers/attackAudio096.js';

const out=process.env.SB_CAPTURE_DIR??'.local-validation/beta096/capture';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5217/';
assert.equal(new URL(base).hostname,'127.0.0.1');
const browser=await chromium.launch();
await mkdir(out,{recursive:true});

async function movie(page){
 const cdp=await page.context().newCDPSession(page);
 let drawing=null,count=0;
 cdp.on('Page.screencastFrame',async({sessionId,data})=>{
  if(!drawing){
   drawing=page.evaluate(jpeg=>q.draw(jpeg),data);
   await drawing;count++;drawing=null;
  }
  await cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
 });
 await page.evaluate(()=>q.record());
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:83,maxWidth:1366,maxHeight:768,everyNthFrame:1});
 await page.waitForTimeout(300);
 return async()=>{
  await cdp.send('Page.stopScreencast');
  await drawing;
  const bytes=await page.evaluate(()=>q.stop());
  await writeFile(out+'/long.webm',Buffer.from(bytes,'base64'));
  const check=await page.evaluate(async bytes=>{
   const video=document.createElement('video');
   const decoded=Uint8Array.from(atob(bytes),char=>char.charCodeAt(0));
   video.src=URL.createObjectURL(new Blob([decoded],{type:'video/webm'}));
   video.muted=true;
   await video.play();
   const stream=video.captureStream();
   const description={width:video.videoWidth,height:video.videoHeight,audioTracks:stream.getAudioTracks().length,videoTracks:stream.getVideoTracks().length};
   video.pause();URL.revokeObjectURL(video.src);
   return description;
  },bytes);
  assert(count>30&&check.audioTracks===1&&check.videoTracks===1);
  return {...check,count};
 };
}
// Store the original compositor frames instead of waiting for an in-page
// encoder during the short impact. This is an independent evidence pass.
async function stills(page){
 const cdp=await page.context().newCDPSession(page);
 const frames=[];
 cdp.on('Page.screencastFrame',({sessionId,data,metadata})=>{
  frames.push({stamp:metadata.timestamp*1000,data});
  void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
 });
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,everyNthFrame:1});
 return async row=>{
  await cdp.send('Page.stopScreencast');
  const start=await page.evaluate(()=>q.lastStart);
  await mkdir(out+'/impact',{recursive:true});
  const times=[];
  for(const {stamp,data} of frames){
   const at=Math.round(stamp-start);
   if(at<row.impact-480||at>row.elapsed+200)continue;
   await writeFile(out+'/impact/'+at+'.jpg',Buffer.from(data,'base64'));
   times.push(at);
  }
  console.log({contact:row.impact,paint:row.impactFrame,frames:times});
  return times;
 };
}
async function run(scene,mode='sync'){
 const page=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'?debug=1#lobby',{timeout:150000});
 await page.locator('#player-name').click({timeout:90000});
 await page.evaluate(mountCombatQA);
 await page.evaluate(mountAttackProbe);
 await page.bringToFront();
 const record=mode==='movie';
 if(mode==='sync'||record)await page.evaluate(mountSoundProbe,{record});
 await page.evaluate(scene=>q.prepare({scene,layer:'video'}),scene);
 const finish=record?await movie(page):null;
 const snapshot=mode==='frames'?await stills(page):null;
 await page.locator('#attack-submit').click();
 const row=await page.evaluate(()=>q.pending);
 if(snapshot)row.captured=await snapshot(row);
 if(finish){
  await writeFile(out+'/'+scene+'-'+mode+'.json',JSON.stringify(row));
  row.video=await finish();
 }
 await writeFile(out+'/'+scene+'-'+mode+'.json',JSON.stringify(row));
 await page.close();
 assert.deepEqual(errors,[]);
 assert.equal(row.status,'FINISHED');
 assert.equal(row.hitCount,1);
 assert(row.stable&&row.once);
 if(snapshot){
  assert(row.captured.length>0);
  return;
 }
 const runeSounds=row.sounds.filter(s=>s.key==='impact'||row.events.some(e=>e.id===s.key&&e.copy));
 console.log(scene,mode,row.status,runeSounds.length,'sampled onsets',runeSounds.filter(s=>s.onset).length,row.video);
 assert.equal(runeSounds.length,scene==='long'?28:3);
 assert(runeSounds.every(s=>s.voices>0&&s.onset!=null));
 assert(row.samples.samples.length>0);
}
try{
 if(process.argv.includes('--frames-only'))await run('long','frames');
 else if(!process.argv.includes('--movie-only')){
  await run('harbor');await run('long');
 }
 if(!process.argv.includes('--sync-only')&&!process.argv.includes('--frames-only'))await run('long','movie');
}finally{await browser.close();}
