/** T17. The same cue selectors and physical-card witnesses used by the game.
 * Equipment and levels are assigned explicitly, never published as player data.
 */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const current=process.argv.includes('--099');
const out=process.env.SB_095_FX_OUT??(current?'.local-validation/beta099/fx/browser':'.local-validation/beta095/fx/browser');
await mkdir(out,{recursive:true});
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=process.env.SB_BASE_URL?null:await createServer({base:'/',server:{host:'127.0.0.1',port:5779,hmr:false}});
await server?.listen();
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1366,height:768}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto((process.env.SB_BASE_URL??server.resolvedUrls.local[0])+'?debug=1#lobby');
 await page.locator('#start-run').waitFor();
 if(current)await page.locator('#player-name').click();
 await page.evaluate(mountCombatQA);
 const results=await page.evaluate(async current=>{
  const {resourceRuneCues,entryRuneTargets,drawRuneCue,victoryRuneCue}=await import('/src/ui/resourceRuneCues.js');
  const {createRuneEffects,runeFxVisibleBox}=await import('/src/ui/runeFX.js');
  const {runeFxProfile,RUNE_MOTIFS}=await import('/src/ui/runeFxProfiles.js');
  const {actualRuneEvents,runeWitnesses,runeWitnesses099}=await import('/tests/helpers/rune-fx-witnesses.js');
  const {buildScoreCrescendoPlan}=await import('/src/engine/scoreCrescendo.js');
  const {createScoreOverlay}=await import('/src/ui/scoreOverlay.js');
  const {RunController}=await import('/src/game/runController.js');
  const {newProfile}=await import('/src/services/localStore.js');
  const {renderReward}=await import('/src/ui/progression.js');
  const {runeForVersion}=await import('/src/data/runes.js');
  const checked=q.f.checked,rows=[];
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const start=(keys,level)=>{
   q.view?.cleanup();q.view=null;
   const c=new RunController({profile:{...newProfile('Test'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true}});
   checked(c,{type:'NEW_RUN',config:{seed:'rune095'}});
   const before=c.getState();
   before.runes.orderedInstanceIds=keys;
   before.runes.instances=Object.fromEntries(keys.map(instanceId=>[instanceId,{instanceId,runeId:'rune.'+instanceId,level}]));
   c._state=before;q.c=c;
   checked(c,{type:'START_BATTLE'});
   const after=c.getState();q.show();
   check(!resourceRuneCues(before,after,'RESUME_RUN').length,'no restore cues');
   check(!resourceRuneCues(after,after,'START_BATTLE').length,'no repeated grant');
   return [before,after];
  };
  const color=document.createElement('canvas').getContext('2d');
  const hex=css=>{color.fillStyle=css;return color.fillStyle.toUpperCase();};
  const read=(profile,root,level)=>{
   const node=document.querySelector('.rune-fx-node[data-rune-id="'+profile.id+'"]');
   const glyph=document.querySelector('.rune-glyph[data-motif="'+profile.motif+'"]');
   check(node&&glyph,profile.id+' visible');
   const main=hex(getComputedStyle(node).color),core=hex(getComputedStyle(glyph).stroke);
   check(main===profile.color&&core===profile.core&&glyph.firstChild.getAttribute('d')===RUNE_MOTIFS[profile.motif],profile.id+' paint');
   check(+node.dataset.level===level&&node.dataset.rarity===profile.rarity,profile.id+' level and border');
   return {id:profile.id,level,main,core,motif:profile.motif,trail:profile.trail,rarity:profile.rarity};
  };
  const resource=(root,cue,expected)=>{
   const p=runeFxProfile(cue.runeId,{runeLevel:cue.level,runeRarity:cue.rarity});
   const calls=[],fx=createRuneEffects(root,{audio:{playRune:voice=>calls.push(voice)}});
   fx.begin({},{attackId:cue.property+'.'+cue.level});
   fx.resource({...cue,delta:0});
   check(fx.active===0&&!calls.length,'no change '+cue.runeId);
   const slot=root.querySelector('[data-rune-id="'+cue.runeId+'"]');
   if(slot){
    slot.classList.add('rune-sealed');fx.resource(cue);
    check(!fx.active&&!calls.length,'sealed '+cue.runeId);slot.classList.remove('rune-sealed');
   }
   const targets=cue.anchors??[cue.anchor];
   check(cue.delta===expected&&targets.length&&targets.every(runeFxVisibleBox),cue.property+' amount / destination');
   fx.resource(cue);check(calls.length===1&&!document.querySelector('.rune-flight'),cue.runeId+' single resource voice');
   const data=read(p,root,cue.level);
   for(const target of targets){
    const at=runeFxVisibleBox(target);
    const arrived=[...document.querySelectorAll('.rune-fx-node')].some(node=>{
     if(node.dataset.runeId!==cue.runeId)return false;
     if(node.dataset.trail){
      const path=node.firstChild,pt=path.getPointAtLength(path.getTotalLength());
      return Math.hypot(pt.x-at.x,pt.y-at.y)<1;
     }
     return Math.hypot(parseFloat(node.style.left)-at.x,parseFloat(node.style.top)-at.y)<1;
    });
    check(arrived,'resource endpoint '+cue.property);
   }
   rows.push({...data,amount:cue.delta,destination:cue.property,targets:targets.length});
   fx.clear();check(!fx.active,'resource cleanup');
  };
  for(const level of [1,2,3]){
   const first=start(['openingHand','handSize','discards'],level);
   const cues=resourceRuneCues(...first,'START_BATTLE');
   check(cues.length===3,'opening resources');
   for(const cue of cues)resource(q.view.element,entryRuneTargets(q.view.element,cue),cue.property==='discardActions'?level:level+1);
   const second=start(['taaffeite','malachite'],level);
   const turns=resourceRuneCues(...second,'START_BATTLE');
   check(turns.length===1&&turns[0].property==='turnLimit','draw must wait');
   resource(q.view.element,entryRuneTargets(q.view.element,turns[0]),level===3?2:1);
   q.f.assignPiles(q.c,{hand:[]});
   const prepared=checked(q.c,{type:'PREPARE'});
   q.show();
   const drawn=drawRuneCue(q.view.element,q.c.getState(),prepared.bonusDrawIds);
   check(!drawRuneCue(q.view.element,q.c.getState(),[]),'no fictitious draw');
   resource(q.view.element,drawn,level);
   q.f.assignSentence(q.c,'I like games.');
   const {resolution:r}=checked(q.c,{type:'SUBMIT'});
   check(r.killed&&!r.scoreTimeline.some(e=>e.sourceType==='RUNE'),'resource runes never score');
   checked(q.c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
   const state=q.c.getState();
   q.view.cleanup();q.view=null;
   const cleanup=renderReward(q.root,state);
   const gold=victoryRuneCue(document,state);
   if(level===1)check(!gold,'no level one victory gold');
   else resource(q.root,gold,1);
   document.querySelectorAll('dialog').forEach(node=>node.remove());cleanup();
  }
  const keys=Object.keys(current?runeWitnesses099:runeWitnesses);
  // Isolate the SFX bus before the BGM mix. A fresh analyser per sample
  // keeps the previous crystal's decay out of the measurement.
  const sample=async name=>{
   const probe=q.audio.context.createAnalyser();
   probe.fftSize=32768;
   q.audio.sfx.connect(probe);
   try{
    await new Promise(resolve=>setTimeout(resolve,140));
    const values=new Float32Array(probe.fftSize);
    probe.getFloatTimeDomainData(values);
    let peak=0;
    for(const value of values)peak=Math.max(peak,Math.abs(value));
    check(peak>0&&peak<1,'SFX peak '+name+' '+peak);
    return peak;
   }finally{q.audio.sfx.disconnect(probe);}
  };
  if(current){
   await q.audio.unlock();
   check(q.audio.context?.state==='running','audio not running');
   for(const kind of ['BREAK','PIERCE']){
    q.audio.beginAttack(kind);
    check(q.audio.playBreakthrough(kind,kind,225),'play '+kind);
    check(!q.audio.playBreakthrough(kind,kind,225),'duplicate '+kind);
    await sample(kind);
    q.audio.endAttack(kind);
   }
  }
  for(const level of [1,2,3]){
   start([],level);
   for(const key of keys){
    const id='rune.'+key,data=actualRuneEvents(id,level,{current}),event=data.runes.runeEvents[0],s=q.c.getState();
    if(current){
     for(const card of data.cards){
      s.cardInstances[card.instanceId]=card;
      s.activeCardIds.push(card.instanceId);
     }
     s.combat.sentenceSlots=data.snapshot.orderedTokens.map(t=>({cardInstanceId:t.cardInstanceId,selection:t.selectionId}));
    }
    const instanceId=event.runeInstanceId;
    s.runes.orderedInstanceIds=[instanceId];
    s.runes.instances={[instanceId]:{instanceId,runeId:id,level}};
    q.show(true,s);q.view.beginPresentation();
    const root=q.view.element,p=runeFxProfile(id,event),overlay=createScoreOverlay(root);
    check(p.rarity===runeForVersion(id,s).rarity,'rarity '+id);
    overlay.begin(id);overlay.text('score',event.before);
    const fx=createRuneEffects(root,{score:()=>overlay.number});
    fx.begin({},{attackId:id+'.'+level});
    const slot=root.querySelector('.rune-slot');
    slot.classList.add('rune-sealed');fx.awaken(event);fx.transfer(event);fx.amplify(event);
    check(!fx.active,id+' no sealed score');slot.classList.remove('rune-sealed');
    fx.awaken({...event,after:event.before});check(!fx.active,id+' zero');
    fx.awaken(event);fx.transfer(event);
    if(current){
     if(key==='roseQuartz')check(document.querySelectorAll('.rune-fx-petal').length===1,'one rose petal per adjective');
     if(key==='moonstone')check(document.querySelector('.rune-fx-trail:not(.rune-flight)'),'adjunct to main clause');
     if(key==='pinkDiamond')check(document.querySelectorAll('.rune-fx-ray').length===4,'four structural rays');
    }
    const row=read(p,root,level),path=document.querySelector('.rune-flight');
    check(path?.dataset.trail===p.trail&&hex(getComputedStyle(path.firstChild).stroke)===p.color,'trail '+id);
    const at=runeFxVisibleBox(overlay.number),pt=path.firstChild.getPointAtLength(path.firstChild.getTotalLength());
    check(Math.hypot(pt.x-at.x,pt.y-at.y)<1,'score endpoint '+id);
    overlay.score(event,undefined,event.labelKo);fx.amplify(event);
    let peak;
    if(current){
     const session=id+'.'+level;
     q.audio.beginAttack(session);
     const [cue]=buildScoreCrescendoPlan({scoreTimeline:[event]});
     const play=()=>q.audio.playScoreCue(event,{...cue,replaySessionId:session,runeProfile:p,actualDurationMs:320});
     check(play()&&!play(),'one audio cue '+id);
     if(level===3&&['roseQuartz','moonstone','pinkDiamond'].includes(key))peak=sample(id);
    }
    const wave=document.querySelector('.rune-fx-wave');
    check(+wave.dataset.after===event.after&&+wave.dataset.before===event.before&&wave.dataset.operation===event.operation&&wave.dataset.eventId===event.eventId,'arrival '+id);
    // Sample the first lit frame, including the actual open path. A hidden
    // element, transparent outline or an empty metadata node must fail here.
    const light=wave.querySelector('path'),animation=wave.getAnimations()[0];
    animation.pause();animation.currentTime=65;
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const paint=getComputedStyle(light),style=getComputedStyle(wave),rect=light.getBoundingClientRect();
    check(wave.isConnected&&style.visibility==='visible'&&+style.opacity>.5&&rect.width>1&&rect.height>1&&
      rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight,'visible frame '+id);
    check(style.borderStyle==='none'&&style.boxShadow==='none'&&paint.fill==='none'&&
      !/[zZ]/.test(light.getAttribute('d'))&&hex(paint.stroke)===p.color&&parseFloat(paint.strokeWidth)>0,'open light '+id);
    const pieces=light.getAttribute('d').split('M').length-1;
    check(event.operation==='ADD'?pieces>=3&&pieces<=6:pieces===2,'operation lighting '+id);
    if(peak)row.peak=await peak;
    if(current)q.audio.endAttack(id+'.'+level);
    if(current&&key==='pinkDiamond')check(wave.dataset.families==='4','four-family arrival');
    if(current&&key==='adverbs'&&level===3){
     check(!wave.dataset.lastAdverb,'no early flare');
     for(const next of data.runes.runeEvents.slice(1)){
      fx.awaken(next);fx.transfer(next);fx.amplify(next);
     }
     check(document.querySelectorAll('.rune-fx-wave[data-last-adverb="true"]').length===1,'one final adverb flare');
    }
    rows.push({...row,destination:'score',amount:event.after-event.before});
    fx.clear();overlay.clear();
   }
  }
  check(!document.querySelector('.rune-fx-node,.score-overlay,.combo-particle'),'residue');
  return rows;
 },current);
 assert.equal(results.length,current?83:74);
 assert.equal(new Set(results.map(r=>r.id)).size,current?27:24);
 assert.equal(results.filter(r=>r.destination==='score').length,current?66:57);
 assert.deepEqual(errors,[]);
 await writeFile(out+'/runes.json',JSON.stringify(results,null,2));
 console.log(current?'099 PASS · 66 score and audio cues, 17 resource cues, evidence / sealed / inactive / cleanup':
   'T17 PASS · 57 score cues, 15 resource levels, two extra victory cues, sealed / inactive / cleanup');
}finally{await browser.close();await server?.close();}
