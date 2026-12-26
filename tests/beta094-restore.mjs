// Supply archived src, shared, tests and package.json under .local-validation/beta092/base<PR>.
import assert from 'node:assert/strict';
import {chromium,webkit} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5173/';
const useWebKit=process.argv.includes('--webkit');
const dir=process.env.SB_RESTORE_DIR??('.local-validation/beta094/ui'+(useWebKit?'-webkit':''));
await mkdir(dir,{recursive:true});
const b=await (useWebKit?webkit:chromium).launch(),summary=[];
try{
 for(const tag of [56,57,64,78,79,80,81,82,83,95]){
  const context=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const p=await context.newPage();
  p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
  p.on('pageerror',e=>console.log(e.message));
  await p.route('**/legacy.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><div id="app"></div>'}));
  await p.goto(base+'legacy.html');
  const prefix=tag===95?'':'/.local-validation/beta092/base'+tag;
  const originals=await p.evaluate(async prefix=>{
   const {assignedLibrary,assignPiles,checked}=await import(prefix+'/tests/helpers/library-state.js');
   const {LocalStore}=await import(prefix+'/src/services/localStore.js');
   const {registry}=await import(prefix+'/src/data/language/index.js');
   const store=await new LocalStore({registry}).init();
   const all=[];
   for(const n of [0,1,2,3]){
    const {c,slots}=assignedLibrary({version:'0.14.0',round:0,seed:'restore'+n,sentences:['I run','I feel what people think'],words:['person']});
    assignPiles(c,{sentence:slots[0]});
    const old=checked(c,{type:'SUBMIT'}).resolution;
    checked(c,{type:'FINISH_PRESENTATION',attackId:old.attackId});
    const s=c.getState(),words=slots[1];
    if(n%2)words[2].cardInstanceId=s.combat.temporaryCardIds.find(id=>s.cardInstances[id].cardDefId==='card.what');
    assignPiles(c,{hand:words.map(t=>t.cardInstanceId),discard:s.combat.discardIds});
    for(const [i,{cardInstanceId:cardId,selection:formId}] of words.entries()){
     checked(c,{type:'ADD_CARD',cardId});
     if(i===3){checked(c,{type:'SET_FORM',cardId,formId});checked(c,{type:'RETURN_CARD',cardId});checked(c,{type:'ADD_CARD',cardId})}
     if(i===3||n>=2)checked(c,{type:'SET_FORM',cardId,formId});
    }
    const id='qa'+n,initial=c.getState(),profile=c.getProfile();
    await store.saveRun(id,1,initial);
    const read=await store.loadRun(id,1);
    if(JSON.stringify(read)!==JSON.stringify(initial))throw Error('old read');
    if(!c.restoreRun(read).ok)throw Error('old reload');
    const r=checked(c,{type:'SUBMIT'}).resolution;
    all.push({initial,profile,id,power:r.finalPower,status:r.status});
   }
   store.db.close();return all;
  },prefix);
  await p.reload();
  await p.goto(base);await p.locator('#start-run').waitFor({timeout:45000});
  for(const [n,data] of originals.entries()){
   const loaded=await p.evaluate(async({id,profile})=>{
    const {LocalStore}=await import('/src/services/localStore.js'),{RunController}=await import('/src/game/runController.js');
    const {registry}=await import('/src/data/language/index.js'),{renderCombat}=await import('/src/ui/combat.js');
    window.gameStore??=await new LocalStore({registry}).init();
    const run=await gameStore.loadRun(id,1);
    const c=window.checkC=new RunController({profile,initialState:run});
    window.checkView?.cleanup();
    window.checkView=renderCombat(document.querySelector('#app'),c.getState(),{command:cmd=>{
     window.checkedCommand=cmd;return window.checkResult=c.dispatch(cmd);
    },openOverlay:()=>{}});
    return c.getState();
   },data);
   assert.deepEqual(loaded,data.initial);
   if(n===3){
    const tab=await context.newPage();await tab.goto('about:blank');await p.bringToFront();await tab.close();
    await p.screenshot({path:dir+'/save'+tag+'.png'});
   }
   await p.locator('#attack-submit').tap();
   const result=await p.evaluate(async id=>{
    const {RunController}=await import('/src/game/runController.js'),{libraryTargetEvidence}=await import('/src/engine/libraryEvidence.js');
    const c=checkC,r=checkResult.resolution;
    if(!r)throw Error(JSON.stringify([checkResult,checkedCommand]));
    const resumed=new RunController({initialState:c.getState(),profile:c.getProfile()});
    if(resumed.dispatch(checkedCommand).ok)throw Error('duplicate');
    const cmd={type:'FINISH_PRESENTATION',attackId:r.attackId};
    if(!resumed.dispatch(cmd).ok||resumed.dispatch(cmd).ok)throw Error('settle once');
    const done=resumed.getState();
    await gameStore.saveRun(id,2,done,null);
    const mixed=await gameStore.loadRun(id,2);
    if(JSON.stringify(mixed)!==JSON.stringify(done))throw Error('mixed round-trip');
    const proto=IDBObjectStore.prototype,put=proto.put;
    let rejected=false;
    try{
     proto.put=function(row){return put.call(this,{...row,revision:-1})};
     const old=(await gameStore.listSlots(id))[0];
     await gameStore.saveRun(id,1,done,old);
    }catch{rejected=true}finally{proto.put=put}
    if(!rejected)throw Error('readback mismatch accepted');
    const prior=(await gameStore.listSlots(id))[0];
    for(const reason of ['QuotaExceededError','AbortError']){
     let failed=false;
     try{
      proto.put=function(row){
       if(reason==='QuotaExceededError')throw new DOMException('quota',reason);
       const request=put.call(this,row);this.transaction.abort();return request;
      };
      await gameStore.saveRun(id,1,done,prior);
     }catch{failed=true}finally{proto.put=put}
     if(!failed||JSON.stringify((await gameStore.listSlots(id))[0])!==JSON.stringify(prior))throw Error(reason);
    }
    return {original:await gameStore.loadRun(id,1),old:mixed.stats.history.find(x=>x.attackId!==r.attackId),policy:r.sentenceSnapshot.gradingPolicy,
     grade:r.analysis.credit?.grade,goal:libraryTargetEvidence(r.analysis).map(k=>k.kind),
     dom:checkedCommand.displayedCards,receipt:r.sentenceSnapshot.orderedTokens.map(t=>({id:t.cardInstanceId,def:t.cardDefId,form:t.selectionId,surface:t.surface,temporary:!!mixed.cardInstances[t.cardInstanceId]?.temporary})),
     hp:mixed.combat.enemyState.hp,damage:r.actualHpLoss,power:r.finalPower,region:r.scoreTimeline.filter(e=>e.phase==='REGION').map(e=>e.operand)};
   },data.id);
   assert.deepEqual(result.original,data.initial);assert.deepEqual(result.old,data.initial.stats.history[0]);
   assert.deepEqual(result.dom,result.receipt);assert.equal(result.dom[2].temporary,!!(n%2));
   assert.equal(result.grade,'FULL');assert.equal(result.policy,'grading.097.v1');assert.deepEqual(result.goal,['NOMINAL_WHAT']);
   assert.equal(result.hp,data.initial.combat.enemyState.hp-result.damage);assert.ok(result.damage>0);
   assert.equal(result.region.length,1);assert.equal(result.region[0].num/result.region[0].den,1.25);
   const row={tag,n,old:data.status,prior:data.power,current:result.power,hp:result.hp,policy:result.policy};
   summary.push(row);console.log(JSON.stringify(row));
  }
  await context.close();
 }
}finally{await b.close();await writeFile(dir+'/saves.json',JSON.stringify(summary,null,2))}
