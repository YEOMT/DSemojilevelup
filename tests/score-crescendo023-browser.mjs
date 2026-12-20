/** Assigned encounters, real SUBMIT. The interruption matrix uses a controlled presentation clock. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const base=process.env.SB_BASE_URL||'http://127.0.0.1:5758/';
const out=process.env.SB_CRESCENDO_OUT||'.local-validation/v0230/crescendo';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch();
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'?debug=1#lobby');
 await page.locator('#start-run').waitFor();
 await page.evaluate(mountCombatQA);
 const results=await page.evaluate(async()=>{
  const ids=q.f.assignSentence(q.c,'I often read a useful book in the park.');
  const s=q.c.getState();
  for(const id of ids)s.cardInstances[id].polishLevel=1;
  const gear=['svo','polished'].map(id=>({instanceId:id,runeId:'rune.'+id,level:2}));
  s.runes.orderedInstanceIds=gear.map(x=>x.instanceId);
  s.runes.instances=Object.fromEntries(gear.map(x=>[x.instanceId,x]));
  q.c._state=s;
  const r=q.f.checked(q.c,{type:'SUBMIT'}).resolution;
  const committed=JSON.stringify(q.c.getState());
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  q.show(true,s);q.view.beginPresentation();
  const root=q.view.element,number=()=>document.querySelector('.score-overlay-number');
  const read=()=>[number()?.textContent,document.querySelector('.score-overlay-label')?.textContent,
    document.querySelector('.score-overlay')?.dataset.bursts,number()?.getAnimations().length].join('|');
  const leaks='.score-overlay,.rune-fx-node,.combo-particle,.attack-overlay,.combat-impact-stage';
  let previous=null;
  async function replay(speed,stop,options={}){
   let count=0,powers=0,flights=0,runes=0,phase,stale,soundError;
   const abort=new AbortController(),audio={
    playScoreCue(e,cue){
     try{
     check(Number(number().textContent)===e.after,'sound before number');
     if(e.sourceType==='RUNE'){
      runes++;
      if(!options.effectsOff&&!options.reducedMotion){
       const wave=[...document.querySelectorAll('.rune-fx-wave')].at(-1);
       check(wave?.dataset.after===String(e.after),'rune arrival out of sync');
      }
     }
     if(cue.cueKind==='MULTIPLY')check(document.querySelector('.score-overlay-label').textContent.includes('×'+e.operand.num/e.operand.den),'multiplier');
     count++;
     }catch(error){soundError=error;}
    },
    playPowerCue(){powers++;},
   };
   const view=q.p.createDOMPresentation(root,{audio});
   const score=view.onScore,fly=view.flyRune,power=view.powerCue,lunge=view.lunge;
   view.flyRune=(e,details)=>{
    phase='flight';
    const beat=q.p.buildPresentationTimeline(r,{speed}).find(s=>s.flight?.runeEvent===e).duration;
    const n=count;fly(e,details);flights++;
    check(n===count,'early score cue');
    if(!options.effectsOff&&!options.reducedMotion){
     const flight=[...document.querySelectorAll('.rune-flight')].at(-1);
     check(flight?.getAnimations()[0]?.effect.getTiming().duration===Math.round(150/speed),'flight speed');
     check(flight.getAnimations()[0].effect.getTiming().delay===beat-Math.round(150/speed),'lead in');
     check(details.duration+details.delay===beat,'flight and beat end together');
    }
   };
   view.onScore=(e,ctx)=>{
    phase='score';score(e,ctx);
    check(Number(number().textContent)===e.after,'after mismatch');
    const rendered=read(),n=count;
    score(e,ctx);
    if(previous)score(...previous);
    if(stale)score(...stale);
    check(rendered===read()&&count===n,'duplicate or stale score');
    stale=[e,ctx];
    if(ctx.cue.bonusOrdinal===2)document.dispatchEvent(new Event('atlas:viewport'));
   };
   view.powerCue=cue=>{phase='power';power(cue);power(cue);};
   view.lunge=details=>{phase='lunge';lunge(details);};
   const result=await q.p.playAttack(r,view,{speed,...options,signal:abort.signal,wait:async()=>{
    if(stop&&phase===stop)abort.abort();
    // Advance the test clock and release temporary particles between events.
    for(const anim of document.getAnimations())if(Number.isFinite(anim.effect?.getComputedTiming().endTime))anim.finish();
   }});
   if(soundError)throw soundError;
   previous=stale;
   if(stale)score(...stale);
   check(result.status===(stop?options.guided?'INTERRUPTED':'FAST_FORWARDED':'FINISHED'),result.reason||'status');
   check(!document.querySelector(leaks)&&root.dataset.presenting==='false','leaked effect or lock');
   check(JSON.stringify(q.c.getState())===committed,'presentation mutated controller');
   check(powers===(!stop||['power','lunge'].includes(stop)?1:0),'duplicate POWER');
   if(!stop)check(runes===flights&&runes===ids.length+1,'repeat rune count');
   return {speed,stop,count,powers,flights,runes,status:result.status};
  }
  const runs=[];
  for(const stop of ['score','flight','power','lunge'])runs.push(await replay(2,stop));
  runs.push(await replay(1,'flight',{guided:true}));
  for(const [speed,options]of [[1,{guided:true}],[1.5,{}],[2,{effectsOff:true}],[2,{reducedMotion:true}]])
   runs.push(await replay(speed,null,options));
  q.f.checked(q.c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
  const settled=JSON.stringify(q.c.getState());
  check(!q.c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok&&JSON.stringify(q.c.getState())===settled,'duplicate settlement');
  return runs;
 });
 assert.equal(new Set(results.filter(r=>!r.stop).map(r=>r.count)).size,1);
 console.log(JSON.stringify(results));

 // Capture the actual contact frame of two controlled 1-HP encounters; no synthetic score.
 for(const [name,text,remaining]of [['protected','I run.',5],['progress','I am as good as you.',3]]){
  const contact=await page.evaluate(async text=>{
   const {placeAssigned}=await import('/tests/helpers/snow-state.js');
   q.reset();
   const s=q.c.getState();
   s.progress={stageId:'stage.06',roundIndex:4,battleNumber:27,contentBoundary:null};
   s.config.qaFixture=true;s.tutorial.visible=false;s.combat=null;q.c._beginBattle(s);
   s.combat.enemyState.hp=1;q.c._state=s;
   placeAssigned(q.c,text);
   const before=q.c.getState();
   q.show(true,before);q.view.beginPresentation();
   await Promise.all([...q.root.querySelectorAll('.enemy-area img')].map(img=>img.decode()));
   const r=q.f.checked(q.c,{type:'SUBMIT'}).resolution;
   const a=q.p.createDOMPresentation(q.view.element);
   const impact=a.impact;
   let release,contact;
   const wait=new Promise(resolve=>release=resolve);
   const sample=new Promise(resolve=>contact=resolve);
   let atImpact=false;
   a.impact=data=>{
    impact(data);atImpact=true;a.setPaused(true);
    contact({loss:r.actualHpLoss,power:r.finalPower,remaining:r.bossStateAfter.crystalsRemaining,
     label:document.querySelector('.score-overlay-label').textContent,pose:q.root.querySelector('.enemy-avatar').dataset.monsterPose});
   };
   q.release=release;
   q.atBoss=q.p.playAttack(r,a,{guided:true,speed:2,wait:()=>atImpact?wait:Promise.resolve()});
   return sample;
  },text);
  assert.equal(contact.remaining,remaining);
  assert.equal(contact.loss,0);
  assert.ok(contact.power>0);
  assert.equal(contact.pose,'idle');
  assert.equal(contact.label.includes('파괴'),remaining===3);
  await page.screenshot({path:out+'/boss-'+name+'.png'});
  assert.equal(await page.evaluate(async()=>{q.release();return (await q.atBoss).status;}),'FINISHED');
  console.log(name,contact);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
