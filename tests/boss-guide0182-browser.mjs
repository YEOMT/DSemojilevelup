/** Read-only assigned boss snapshots, not natural battles or physical-device QA. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const base=process.env.SB_BASE_URL||'http://127.0.0.1:5194/';
const out=process.env.SB_BOSS0182_OUT||'.local-validation/v0182/boss-browser';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch();
const report={scope:'Chromium assigned display states and actual pure resolver; no natural campaign, physical touch/audio NOT RUN',checks:[],captures:[],errors:[]};
let page,context;
async function check(name,fn){try{const evidence=await fn();report.checks.push({name,status:'PASS',evidence});console.log('PASS',name);}catch(error){report.checks.push({name,status:'FAIL',error:error.stack});console.error('FAIL',name,error.message);}}
async function unchanged(){assert.equal(await page.evaluate(()=>JSON.stringify(bossQA.state)),await page.evaluate(()=>bossQA.before),'opening/scrolling/closing a guide must not mutate the run');}
async function boot(width,height,touch){
 await context?.close();context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch});page=await context.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(base+'?debug=1#lobby');await page.locator('#start-run').waitFor();
 await page.evaluate(async()=>{
  const {RunController}=await import('/src/game/runController.js'),{newProfile}=await import('/src/services/localStore.js'),{renderCombat}=await import('/src/ui/combat.js'),{renderBetween}=await import('/src/ui/progression.js'),{getEncounter}=await import('/src/data/stages.js'),{PLAY_FEEDBACK_POLICY}=await import('/src/data/playFeedbackPolicy.js');
  const {createDustSupply}=await import('/src/game/emberDust.js');
  const c=new RunController({profile:{...newProfile('보스 공략 UI 검사'),guidedTutorialCompletedVersion:'0.2.1'}});
  for(const cmd of [{type:'NEW_RUN',config:{seed:'boss-guide0182.assigned'}},{type:'START_BATTLE'}]){const r=c.dispatch(cmd);if(!r.ok)throw Error(r.message);}
  const initial=c.getState(),root=document.querySelector('#app');
  window.bossQA={root,initial,renderCombat,renderBetween,getEncounter,PLAY_FEEDBACK_POLICY,view:null,cleanup:null,commandCount:0,
   set(stage,index,mode='combat'){
    this.cleanup?.();this.cleanup=null;this.view?.cleanup();this.view=null;
    const state=structuredClone(initial),enemy=getEncounter(stage,index,state.version,PLAY_FEEDBACK_POLICY);enemy.maxHp=enemy.hp;
    state.progress={...state.progress,stageId:stage,roundIndex:index,battleNumber:enemy.battleNumber};state.combat.enemyState=enemy;state.config.qaFixture=true;state.tutorial.visible=false;
    state.runes.slotLimit=4;state.runes.orderedInstanceIds=['boss.ruby','boss.emerald'];state.runes.instances={'boss.ruby':{instanceId:'boss.ruby',runeId:'rune.sv',level:2},'boss.emerald':{instanceId:'boss.emerald',runeId:'rune.svo',level:2}};
    const m=enemy.bossMechanic;
    if(m?.id==='FINALE_SURFACE')Object.assign(m,{layersRemaining:2,taskCursor:0,activeTask:{type:'FRAME',target:'SVO'},taskPlan:[{type:'FRAME',target:'SVO'},{type:'OWNED_VERB',target:'lex.help',lemma:'help'}],appliedAttackIds:[],layerReceipts:[],turnEndReceipts:[]});
    if(m?.id==='FINALE_DEEP')Object.assign(m,{orderedSealTargets:state.runes.orderedInstanceIds.map(id=>state.runes.instances[id]),completedRuneSeals:0,sealedRuneInstanceId:'boss.ruby',activeTask:{type:'TENSE',target:'PRESENT_PERFECT'},pendingNextRuneSeal:false,appliedAttackIds:[],sealedWordIds:state.combat.handIds.slice(0,2),sealedForTurnIndex:state.combat.turnIndex});
    if(m?.id==='TURN_HAND_SEAL')Object.assign(m,{sealedCardId:state.combat.handIds[0],sealedForTurnIndex:state.combat.turnIndex});
    if(m?.id==='LIBRARY_REGENERATION')state.combat.libraryTurnEnds=[];
    if(stage==='stage.07'){Object.assign(state.combat,createDustSupply(state));state.combat.drawIds.push(...state.combat.temporaryCardIds);}
    this.state=state;this.before=JSON.stringify(state);
    if(mode==='preview')this.cleanup=renderBetween(root,state,{encounterIndex:index,onNext:()=>this.commandCount++,onSaves:()=>this.commandCount++});
    else this.view=renderCombat(root,state,{command:()=>{this.commandCount++;throw Error('Read-only guide invoked a command');},openOverlay:()=>{}});
    return {name:enemy.nameKo,mechanic:m?.id??'NONE'};
   }
  };
 });
}
const bosses=[['stage.01',2],['stage.02',3],...[3,4,5,6,7,8,9,10].map(n=>[`stage.${String(n).padStart(2,'0')}`,4]),...Array.from({length:3},(_,i)=>['stage.final',i])];

try{
 for(const [width,height,touch]of [[1280,720,false],[390,690,true]]){
  await boot(width,height,touch);
  for(const [stage,index]of bosses)await check(`${width}x${height} ${stage}/${index+1} combat+preview`,async()=>{
   const result=await page.evaluate(([s,i])=>bossQA.set(s,i),[stage,index]);
   if(stage==='stage.01'||stage==='stage.final'&&index===2){
    // v0.18.3 explicitly omits guides for bosses without a blocking mechanic.
    for(const mode of ['combat','preview']){
     await page.evaluate(([s,i,m])=>bossQA.set(s,i,m),[stage,index,mode]);
     await expect(page.getByRole('button',{name:'보스 공략',exact:true})).toHaveCount(0);
     await expect(page.locator('[data-presentation="boss-status"]')).toHaveCount(0);
     await unchanged();
    }
    assert.equal(await page.evaluate(()=>bossQA.commandCount),0);
    return {...result,guide:'intentionally absent',commands:0};
   }
   const trigger=page.getByRole('button',{name:'보스 공략',exact:true});await expect(trigger).toHaveCount(1);await expect(trigger).toBeVisible();await trigger.click();
   const dialog=page.locator('.boss-guide-dialog[open]');await expect(dialog).toBeVisible();await expect(dialog.locator('.boss-guide-current')).toContainText('현재 상태');
   await expect(dialog.locator('.boss-guide-key')).toHaveCount(0);
   await expect(dialog.locator('.boss-guide-actions button')).toBeInViewport();
   await expect(dialog.locator('.boss-guide')).not.toContainText('별도 방해 기믹 없음');
   const bounds=await dialog.evaluate(n=>{const r=n.getBoundingClientRect(),v=visualViewport;return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,vw:v.width,vh:v.height};});
   assert.ok(bounds.left>=-1&&bounds.top>=-1&&bounds.right<=bounds.vw+1&&bounds.bottom<=bounds.vh+1,JSON.stringify(bounds));
   await unchanged();
   if(stage==='stage.final'&&index===1){
    await expect(dialog.locator('.boss-guide-current')).toContainText('봉인 · 루비 룬');await expect(dialog.locator('.boss-guide-current')).toContainText('해방 과제 · 현재완료');await expect(dialog.locator('.boss-guide-current')).toContainText('해방 진행도 0/2');
    if(touch){await page.screenshot({path:out+'/deep-guide-portrait.png'});report.captures.push('deep-guide-portrait.png');}
   }
   await dialog.getByRole('button',{name:'확인',exact:true}).click();await expect(dialog).toHaveCount(0);await unchanged();
   const status=await page.locator('[data-presentation="boss-status"] .boss-status-line').allTextContents();assert.ok(status.length>0&&status.length<=3);
   await page.evaluate(([s,i])=>bossQA.set(s,i,'preview'),[stage,index]);
   await page.getByRole('button',{name:'보스 공략',exact:true}).click();await expect(page.locator('.boss-guide')).toHaveAttribute('data-preview','true');await unchanged();
   // v0.18.4: preview shows mechanisms, never invented or unknown current tasks.
   await expect(page.locator('.boss-guide-current')).toHaveCount(0);
   assert.deepEqual(await page.locator('.boss-guide').evaluate(root=>{
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),stray=[];
    while(walker.nextNode())if(/^0+$/.test(walker.currentNode.textContent.trim()))stray.push(walker.currentNode.parentElement.className);
    return stray;
   }),[]);
   if(stage==='stage.final'&&index<2){await expect(page.locator('.boss-guide')).not.toContainText('전투 시작 후 과제 표시');await expect(page.locator('.boss-guide')).not.toContainText('현재완료');}
   await page.locator('.boss-guide-dialog').getByRole('button',{name:'확인',exact:true}).click();await unchanged();
   assert.equal(await page.evaluate(()=>bossQA.commandCount),0);
   return {...result,status,dialogBounds:bounds,commands:0};
  });
  await check(`${width}x${height} normal no boss button`,async()=>{
   for(const mode of ['combat','preview']){await page.evaluate(mode=>bossQA.set('stage.01',0,mode),mode);await expect(page.getByRole('button',{name:'보스 공략',exact:true})).toHaveCount(0);await unchanged();}
   return {combat:true,preview:true};
  });
  await check(`${width}x${height} Deep confirmed release and retained guide refresh`,async()=>{
   await page.evaluate(()=>bossQA.set('stage.final',1));
   const result=await page.evaluate(async()=>{
    // Vite HMR may give the mounted view a timestamped module URL. Import that
    // same module so its display-only WeakMap is not duplicated by this harness.
    const guideUrl=performance.getEntriesByType('resource').filter(e=>new URL(e.name).pathname==='/src/ui/bossGuide.js').at(-1)?.name??'/src/ui/bossGuide.js';
    const {registryForVersion,createSentenceSnapshot}=await import('/src/data/language/index.js'),{snapshotFromText,analyzeSentence}=await import('/src/engine/grammar/index.js'),{evaluateDeepRelease}=await import('/src/engine/finale.js'),{syncBossStatus}=await import(guideUrl);
    const q=bossQA,registry=registryForVersion(q.state.version),source=snapshotFromText('I have seen you.',{registry});
    const cards=source.orderedTokens.map((t,i)=>({instanceId:'guide.release.'+i,cardDefId:t.cardDefId,polishLevel:0,specialEffectId:null})),snapshot=createSentenceSnapshot(cards.map((c,i)=>({cardInstanceId:c.instanceId,selection:source.orderedTokens[i].selectionId})),cards,{languageVersion:q.state.version});
    const release=evaluateDeepRelease(analyzeSentence(snapshot,registry),100,q.state.combat.enemyState.bossMechanic,{attackId:'guide.release',submittedCards:cards});
    const before=q.before;syncBossStatus(q.root.querySelector('[data-presentation="boss-status"]'),{bossMechanic:release.bossStateAfter});
    const displayed=[...q.root.querySelectorAll('.boss-status-line')].map(n=>n.textContent),originalUnchanged=before===JSON.stringify(q.state);
    // Explicit next committed display snapshot, retaining the same monster DOM.
    q.state=structuredClone(q.state);q.state.combat.enemyState.bossMechanic=release.bossStateAfter;q.before=JSON.stringify(q.state);
    const avatar=q.root.querySelector('.enemy-avatar');q.view=q.renderCombat(q.root,q.state,{previous:q.view,command:()=>{q.commandCount++;},openOverlay:()=>{}});
    return {unsealedNow:release.unsealedNow,displayed,originalUnchanged,retained:avatar===q.root.querySelector('.enemy-avatar')};
   });
   assert.equal(result.unsealedNow,true);assert.equal(result.originalUnchanged,true);assert.equal(result.retained,true);
   assert.deepEqual(result.displayed,['다음 룬 봉인 · 다음 턴','해방 진행도 1/2','밀랍 표시 2장 봉인']);
   await page.getByRole('button',{name:'보스 공략',exact:true}).click();await expect(page.locator('.boss-guide-current')).toContainText('해방 진행도 1/2');await expect(page.locator('.boss-guide-current')).not.toContainText('루비 룬');
   await page.locator('.boss-guide-dialog').getByRole('button',{name:'확인',exact:true}).click();await unchanged();return result;
  });
 }
}catch(error){report.errors.push(error.stack);console.error(error.message);}finally{
 await context?.close();await browser.close();
 report.status=report.errors.length||report.checks.some(c=>c.status==='FAIL')?'FAIL':'PASS';
 await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,checks:report.checks.length,captures:report.captures,errors:report.errors}));
 if(report.status==='FAIL')process.exitCode=1;
}
