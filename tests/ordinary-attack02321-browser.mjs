/** Local Vite only. Start a clean, non-debug run through the real lobby and tutorial menu. */
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {captureFrames,record,mux} from '../tools/capture-crescendo023.mjs';

const before=process.argv.includes('--before'),tag=before?'before':'after';
const base=process.env.SB_BASE_URL||'http://127.0.0.1:5173/';
const out=process.env.SB_FINAL_OUT||'.local-validation/v02321';
const capture=process.argv.includes('--video');
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
try{
 for(const [width,height] of [[1366,768],[1440,900],[1920,1080]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference',serviceWorkers:'block'});
  const errors=[],file=out+'/ordinary-'+width+'-'+tag;
  p.on('pageerror',e=>errors.push(e.message));
  const click=s=>p.locator(s).click(),button=name=>p.getByRole('button',{name,exact:true});
  await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  await p.goto(base+'#lobby');
  await p.fill('#player-name','가람');await click('.seed-details summary');await p.fill('#run-seed','crescendo.1');
  await click('#start-run');await click('#start-battle');await button('튜토리얼 메뉴').click();
  await click('#guided-skip');await button('건너뛰기').click();
  for(const token of [/^I$/i,/^run$/i])await p.locator('.hand-cards .card-word').filter({hasText:token}).first().click();
  await p.evaluate(async()=>{
   await document.fonts.ready;
   window.audio=(await import('/src/services/audio.js')).audio;
   const root=document.querySelector('.responsive-battle'),q=s=>document.querySelector(s);
   const bounds=n=>{if(!n)return null;const r=n.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width,r.height,+getComputedStyle(n).opacity].map(v=>Math.round(v*100)/100);};
   const t=window.trace={samples:[],hp:q('[data-presentation="hp"]')?.textContent};
   const watch=()=>{
    const phase=root.dataset.corePhase,body=q('.core-attack-body'),card=body?.firstElementChild,orb=q('.attack-core');
    if(phase&&phase!=='FINISHED'){
     const layer=body&&getComputedStyle(body.parentNode);
     const clock=(phase==='CHARGE'?card:body)?.getAnimations()[0];
     if(layer&&!t.layer)t.layer=[layer.position,layer.zIndex,layer.overflow,layer.transform];
     t.samples.push({at:Date.now(),phase,progress:clock?.effect.getComputedTiming().progress,state:clock?.playState,
      card:bounds(card),count:body?.querySelectorAll('.word-card').length,orb:bounds(orb),score:bounds(q('.score-overlay-number')),
      original:[...root.querySelectorAll('.combat-sentence .word-card')].map(n=>getComputedStyle(n).opacity),
      label:q('.score-overlay-label')?.textContent,hp:q('[data-presentation="hp"]')?.textContent});
    }
    if(root.dataset.coreFallbackReason)t.fallback=root.dataset.coreFallbackReason;
    if(root.isConnected&&phase!=='FINISHED')requestAnimationFrame(watch);
    else t.done=true;
   };
   requestAnimationFrame(watch);
  });
  const stop=capture?await captureFrames(p):null,zero=capture?await p.evaluate(record):null;
  await p.waitForTimeout(330);await click('#attack-submit');
  await p.waitForFunction(()=>trace.done);
  await p.waitForTimeout(350);
  const audio=capture?await p.evaluate(()=>finishRecording()):null;
  const frames=stop?await stop():[];
  const t=await p.evaluate(()=>({...trace,leaks:document.querySelectorAll('.attack-overlay,.attack-core,.combat-sentence .word-card[style*="opacity: 0"]').length}));
  const charge=t.samples.filter(s=>s.phase==='CHARGE'),flight=t.samples.filter(s=>s.phase==='LUNGE'),hit=t.samples.find(s=>s.phase==='IMPACT')??t.samples.find(s=>s.phase==='RECOIL');
  console.log(file,charge.length,flight.length,hit?.label,t.fallback,errors);
  await writeFile(file+'.json',JSON.stringify(t));await p.close();
  assert.deepEqual(errors,[]);assert.ok(!t.fallback&&charge.length&&flight.length&&hit);assert.equal(t.leaks,0);
  assert.ok([...charge,...flight].every(r=>r.count===2&&r.original.join()==='0,0'));
  assert.ok(charge.some(s=>s.card[2]>20&&s.card[4]>.5&&s.state==='running'));
  if(!before){
   assert.ok(charge.some(s=>s.orb?.[4]>.8&&s.card[4]<.4));
   const path=flight.filter(s=>s.orb?.[4]>.8).map(s=>s.orb[1]);
   assert.ok(path[0]-path.at(-1)>35,'core must reach the enemy');
  }
  if(capture){
   for(const [name,s] of Object.entries({start:charge[0],middle:charge[Math.floor(charge.length*.45)],core:charge.at(-2),flight:flight[Math.floor(flight.length*.67)],hit})){
    const best=frames.reduce((a,b)=>Math.abs(a[0]-s.at)<Math.abs(b[0]-s.at)?a:b);
    await writeFile(file+'-'+name+'.jpg',best[1]);
   }
   await mux(frames,audio,zero,t.media.seconds,file+'.webm',out);
  }
 }
}finally{await browser.close();}
