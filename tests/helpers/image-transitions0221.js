// Run inside a real page after the first attack. The transitions below start
// from assigned screens, not a 50-battle playthrough.
export async function assignedTransitions({dwell=950,onlyFinal=false}={}){
 const root=document.querySelector('#app');
 document.querySelectorAll('dialog[open]').forEach(d=>d.close());
 const {renderReward,renderBetween,renderStageClear,renderIntro}=await import('/src/ui/progression.js');
 const {renderCombat}=await import('/src/ui/combat.js');
 const {RunController}=await import('/src/game/runController.js');
 const {newProfile}=await import('/src/services/localStore.js');
 const {checked,assignedFinale,enterFinale,finish,placeTaskWitness,placeExistingText,FINALE_POWER_SENTENCE}=await import('/tests/helpers/finale-state.js');
 const now=()=>Math.round(performance.now()),times={},hold=()=>new Promise(r=>setTimeout(r,dwell));
 const wait=async check=>{
  const start=now();
  while(!check()){
   if(now()-start>20000)throw Error('Image never appeared: '+check);
   await new Promise(r=>requestAnimationFrame(r));
  }
 };
 const preview=()=>['.preparation-scene','.monster-preview-image'].every(s=>root.querySelector(s)?.style.visibility==='visible');
 const combat=()=>root.querySelector('.combat-backdrop')?.dataset.ready==='true'&&root.querySelector('.monster-image')?.style.visibility==='visible';
 let cleanup;
 const clear=()=>{cleanup?.();cleanup=null;document.querySelectorAll('dialog[open]').forEach(d=>d.close());};
 if(!onlyFinal){
  const c=new RunController({profile:{...newProfile('QA'),guidedTutorialCompletedVersion:'0.2.1'}});
  checked(c,{type:'NEW_RUN',config:{seed:'warm-0221'}});checked(c,{type:'START_BATTLE'});
  const s=c.getState();s.combat.enemyState.hp=0;c._settleVictory(s);c._state=s;
  times.reward=now();
  cleanup=renderReward(root,c.getState(),{command:cmd=>{
   const result=checked(c,cmd);clear();cleanup=renderBetween(root,c.getState());return result;
  }});
  await wait(()=>root.querySelector('.combat-backdrop')?.dataset.ready==='true');await hold();
  times.choose=now();document.querySelector('#skip-reward').click();
  await wait(preview);times.next=now();clear();
  const cleared={...s,status:'STAGE_CLEAR',progress:{stageId:'stage.02',roundIndex:3,battleNumber:7}};
  times.clear=now();
  cleanup=renderStageClear(root,cleared,{onNext:()=>{
   clear();cleanup=renderIntro(root,{...s,status:'STAGE_INTRO',combat:null,progress:{stageId:'stage.03',battleNumber:8,roundIndex:0}});
  }});
  await hold();times.advance=now();root.querySelector('#next-stage').click();
  await wait(()=>root.querySelector('.scene-backdrop')?.dataset.ready==='true');times.region=now();clear();
 }
 const {c}=assignedFinale();enterFinale(c);
 const submit=()=>finish(c,checked(c,{type:'SUBMIT'}).resolution);
 for(let n=48;n<=50;n++){
  if(n>48){
   times['preview'+n]=now();
   cleanup=renderBetween(root,c.getState());
   await wait(preview);times['ready'+n]=now();await hold();clear();
   checked(c,{type:'NEXT_BATTLE'});
  }
  times['start'+n]=now();
  const view=renderCombat(root,c.getState(),{command:()=>{},openOverlay:()=>{}});
  cleanup=view.cleanup;
  await wait(combat);times['boss'+n]=now();
  const bg=root.querySelector('.combat-backdrop').style.backgroundImage;
  if(!bg.includes(n+'_combat.png'))throw Error(bg);
  if(n===50)break;
  if(n===48)for(let i=0;i<2;i++){placeTaskWitness(c);submit();}
  if(c.getState().status==='BATTLE'){placeExistingText(c,FINALE_POWER_SENTENCE);submit();}
  if(c.getState().status!=='BETWEEN_BATTLES')throw Error(c.getState().status);
  clear();
 }
 return times;
}
