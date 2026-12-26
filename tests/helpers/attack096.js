// Browser fixture. Keep assigned combat states in memory only; never write a profile to the results.
export async function mountAttackProbe(){
 const {harbor}=await import('/tests/helpers/harbor095.js');
 const {RunController}=await import('/src/game/runController.js');
 const {newProfile}=await import('/src/services/localStore.js');
 const {AudioManager}=await import('/src/services/audio.js');
 const {renderCombat}=await import('/src/ui/combat.js');
 const {checked,assignSentence}=q.f;
 const audio=new AudioManager();
 if(!await audio.unlock())throw Error('AudioContext unavailable');
 const ctx=audio.context;
 // The original long-sentence fixture uses an independent manager, without a BGM asset.
 // Keep that context independent of the app manager on both routes.
 q.audio.configure({bgmVolume:0,muted:true});
 const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 q.prepare=async({scene,source,difficulty=1,layer='full',restore=false,restorePolicy='boss.095.v1'})=>{
  const long=scene==='long',speed=long?2:1;
  audio.configure({volume:long?.6:1,bgmVolume:long?.8:0,muted:false});
  const visualAudio=['score','runes'].includes(layer)?null:audio;
  let c;
  if(source){
   // Validate a separate legal, first-turn baseline save through RESUME_RUN, then
   // mount the assigned test board (skips campaign milestones), like assignSentence.
   c=new RunController({profile:source.profile});
   if(restore){
    checked(c,{type:'RESUME_RUN',state:source.safe});
    if(c.getState().config.bossPolicy!==restorePolicy||c.getState().gradingPolicy!==source.safe.gradingPolicy)throw Error('Wrong restored policy');
   }
   c._state=structuredClone(source.state);
  }else if(long){
   q.reset();c=q.c;
   const s=c.getState(),keys=['svoo','polished','longSentence','clauseLink'];
   s.runes={slotLimit:4,orderedInstanceIds:keys,instances:Object.fromEntries(keys.map(id=>[id,{instanceId:id,runeId:'rune.'+id,level:3}]))};
   c._state=s;
   const ids=assignSentence(c,'I give you a book and you give me a book and they give her a book and we give him a good book.');
   const state=c.getState();
   state.eligibility.runOwnUnlocks.push('pack.svoo','pack.clauseLink');
   for(const id of ids)state.cardInstances[id].polishLevel=3;
   c._state=state;
  }else c=harbor({RunController,newProfile,...q.f,difficulty,current:true});
  const state=c.getState(),profile=c.getProfile();
  const safe=new RunController({profile});
  checked(safe,{type:'NEW_RUN',config:{difficulty,seed:state.config.seed}});
  checked(safe,{type:'START_BATTLE'});
  q.view?.cleanup();
  q.view=renderCombat(q.root,state,{command:cmd=>{if(cmd.type==='SUBMIT')q.pending=run(cmd);}});
  await q.view.imagesReady;
  await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));
  await document.fonts.ready;
  await raf();await raf();
  q.pending=null;
  q.reference=null;
  async function run(cmd){
   const click=performance.now();
   const result=checked(c,cmd).resolution,submit=performance.now()-click;
   const committed=JSON.stringify(c.getState());
   if(c.dispatch({type:'SUBMIT'}).ok)throw Error('Double submit');
   const r=source?.r??result;
   const signature=receipt=>JSON.stringify([receipt.attackId,receipt.status,receipt.enemyHpBefore,
    receipt.enemyHpAfter,receipt.finalPower,receipt.actualHpLoss,receipt.overkill,receipt.scoreTimeline]);
   if(signature(r)!==signature(result))throw Error('Different committed receipt');
   q.reference={r,state,profile,safe:safe.getState()};
   q.view.cleanup();
   q.view=renderCombat(q.root,state,{locked:true});
   q.view.beginPresentation();
   const root=q.view.element,view=q.p.createDOMPresentation(root,{audio:visualAudio});
   const now=()=>+(performance.now()-start).toFixed(2);
   const frames=[],callbacks=[],events=[],sounds=[],longTasks=[],flights=[],errors=[];
   const trace=layer!=='full'&&layer!=='video';
   let frameId,start,impact,impactFrame,unlock,first,hitCount=0,hidden=false,active=null,flying=null,impactHp;
   const onHide=()=>{if(document.hidden)hidden=true;};
   document.addEventListener('visibilitychange',onHide);
   const observer=trace&&new PerformanceObserver(list=>{
    for(const e of list.getEntries())longTasks.push([+(e.startTime-start).toFixed(1),e.duration]);
   });
   if(trace)observer.observe({entryTypes:['longtask']});
   const plan=q.p.buildPresentationTimeline(r,{speed});
   let target=0;
   const expected=[];
   for(const item of plan){
    if(item.kind==='SCORE')expected.push([target,item.duration,item.cue.cueKind]);
    target+=item.duration;
   }
   const number=()=>document.querySelector('.score-overlay-number');
   const frame=()=>{
    const t=now();
    frames.push(t);
    const n=number();
    if(n){
     first??=t;
     if(active){
      const value=Number(n.textContent);
      active.frame??=t;
      if(active.copy&&document.querySelector('.rune-fx-wave')?.dataset.after===String(active.after))active.arrival??=t;
      if(value!==active.before)active.rise??=t;
      if(value===active.after)active.visible??=t;
     }
    }
    if(flying){
     const progress=flying.animation?.effect?.getComputedTiming().progress;
     if(progress!=null&&progress>0){
      flying.row.first??=t;flying.row.last=t;flying.row.progress=+progress.toFixed(2);
     }
    }
    if(root.dataset.corePhase==='IMPACT'||root.dataset.corePhase==='RECOIL')impactFrame??=t;
    frameId=requestAnimationFrame(frame);
   };
   const wrap=(owner,key,callback)=>{
    const fn=owner[key];
    owner[key]=function(...args){return callback(()=>fn.apply(owner,args),...args);};
    return ()=>owner[key]=fn;
   };
   const restorers=[];
   const clock=()=>{
    const o=ctx.getOutputTimestamp?.();
    return {time:now(),context:ctx.currentTime,output:o?.contextTime,performance:o?+(o.performanceTime-start).toFixed(2):null};
   };
   for(const name of ['playScoreCue','playImpact'])restorers.push(wrap(audio,name,(call,event)=>{
    const launch=clock(),old=new Set(audio.voices),result=call();
    const added=[...audio.voices].filter(v=>!old.has(v));
    const row={key:event.eventId??'impact',...launch,voices:added.length,scheduled:added[0]?.start};
    sounds.push(row);
    q.audioProbe?.track(row,added);
    return result;
   }));
   view.onError=e=>errors.push(e.stack);
   for(const key of ['begin','setLocked','clearHighlights','highlight','onScore','pulseRune','flyRune',
    'setPower','powerCue','charge','lunge','impact','recoil','finish']){
    wrap(view,key,(call,a,b)=>{
     const t=now();
     if(trace)performance.mark('attack:'+key);
     if(key==='onScore'&&flying){
      flying.row.contact=flying.animation?.effect?.getComputedTiming().progress;
      flying=null;
     }
     const result=call();
     if(key==='onScore'){
      const i=events.length,[at,duration,kind]=expected[i];
      const e=r.scoreTimeline[i];
      const shape=x=>[x.eventId,x.runeInstanceId,x.sourceId,x.highlightCardIds,x.before,x.after];
      if(JSON.stringify(shape(a))!==JSON.stringify(shape(e)))errors.push('Event '+i);
      const entry={id:a.eventId,source:a.sourceId,copy:a.runeInstanceId,before:a.before,after:a.after,
       kind,at,duration,t,updated:now(),low:b.cue.lowBudget,delta:document.querySelector('.score-overlay-delta')?.textContent};
      if(duration)active=entry;
      events.push(entry);
     }
     if(key==='flyRune'){
      const node=document.querySelector('.rune-fx-carrier');
      // getAnimations() flushes pending styles. Inspect the motion clock only
      // in separate diagnostic/capture passes, never in the timing sample.
      const animation=layer==='full'?null:node?.getAnimations()[0];
      const row={id:a.eventId,t,delay:b.delay,duration:b.duration,painted:!!node,
       deadline:b.cue.arrivalAt?+(b.cue.arrivalAt-start).toFixed(2):null};
      flights.push(row);flying={row,animation};
     }
     if(key==='impact'){impact=t;hitCount++;impactHp=root.querySelector('[data-presentation="hp"]').textContent;}
     if(key==='setLocked'&&!a)unlock=now();
     if(trace)callbacks.push([key,t,+(now()-t).toFixed(2)]);
     return result;
    });
   }
   frameId=requestAnimationFrame(frame);
   if(document.hidden||ctx.state!=='running')throw Error('Background or audio locked');
   start=performance.now();
   const outcome=await q.p.playAttack(r,view,{speed});
   const elapsed=now();
   if(layer==='video')q.lastStart=performance.timeOrigin+start;
   cancelAnimationFrame(frameId);
   if(observer)observer.disconnect();
   document.removeEventListener('visibilitychange',onHide);
   for(const restore of restorers)restore();
   const stable=committed===JSON.stringify(c.getState());
   const finish={type:'FINISH_PRESENTATION',attackId:r.attackId};
   checked(c,finish);
   const nextInput=now(),settled=JSON.stringify(c.getState());
   const once=!c.dispatch(finish).ok&&settled===JSON.stringify(c.getState())&&c.getState().stats.attacks===1;
   const residual=[audio.voices.size,audio.attackSounds.size,Number(!!audio.impactDuck),
    document.querySelectorAll('.combo-particle,.rune-fx-node,.combat-impact-stage,.combat-impact-scenery-layer,.attack-overlay,.attack-core,.score-overlay').length,
    Number(root.dataset.presenting!=='false'),root.querySelectorAll('.combat-sentence .word-card[style*="opacity: 0"]').length];
   const clockEnd=clock();
   const samples=await q.audioProbe?.finish(start);
   return {scene,layer,speed,grading:r.sentenceSnapshot.gradingPolicy,submission:result.sentenceSnapshot.gradingPolicy,policy:state.config.bossPolicy,deck:state.config.starterDeckId,seed:state.config.seed,
    words:state.combat.sentenceSlots.length,polish:state.combat.sentenceSlots.map(s=>state.cardInstances[s.cardInstanceId].polishLevel),
    gear:Object.values(state.runes.instances).map(x=>[x.runeId,x.level]),verdict:r.status,
    restore,attackId:r.attackId,watchdogWork:outcome.viewWorkMs,paintOverrun:outcome.paintOverrunMs,
    submit,clickToPlay:start-click,first,impact,impactHp,impactFrame,unlock,nextInput,elapsed,stable,once,hitCount,hidden,errors,
    status:outcome.status,reason:outcome.reason,plan:outcome.plannedDuration,watchdog:outcome.watchdogMs,
    frames,events,sounds,flights,callbacks,longTasks,residual,power:r.finalPower,loss:r.actualHpLoss,
    hpBefore:r.enemyHpBefore,hpAfter:r.enemyHpAfter,overkill:r.overkill,volume:audio.volume,bgm:audio.bgmVolume,
    bgmSources:audio.bgmSources.size,audio:ctx.state,clockEnd,samples};
  }
 };
 q.probeManager=audio;
}
