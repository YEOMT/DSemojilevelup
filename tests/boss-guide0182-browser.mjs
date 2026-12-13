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
 // Keep the mounted module URL available after loading 50 sets of scene assets.
 await page.addInitScript(()=>performance.setResourceTimingBufferSize(4096));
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
  if(!touch)await check('0.22 all 50 preparation and combat lessons match their models',async()=>{
   const count=await page.evaluate(async()=>{
    const {targetGrammarModel}=await import('/src/ui/targetGrammar.js');
    const {describeBoss}=await import('/src/ui/bossGuide.js');
    const stages=[3,4,5,5,5,5,5,5,5,5,3],q=bossQA;
    let n=0;
    for(const [si,size] of stages.entries())for(let index=0;index<size;index++){
     const stage=si===10?'stage.final':'stage.'+String(si+1).padStart(2,'0');
     ++n;
     for(const preview of [true,false]){
      q.set(stage,index,preview?'preview':'combat');
      const guide=targetGrammarModel(q.state,{preview}),boss=describeBoss(q.state.combat.enemyState,{run:q.state,preview});
      const expectBoss=[7,12,17,22,27,32,37,42,47,48,49].includes(n);
      const links=q.root.querySelectorAll('.preparation-boss,.boss-guide-button');
      if(links.length!==Number(expectBoss)||!!boss!==expectBoss)throw Error('boss button '+n);
      if(!preview)q.root.querySelector('.target-grammar').click();
      const scope=preview?q.root:document.querySelector('dialog[open]');
      const text=scope.querySelector('.lesson-directive')?.textContent;
      const choices=guide.topics;
      if(!text||text!==(choices[guide.index]?.instruction??guide.instruction))throw Error('instruction '+n);
      const options=scope.querySelectorAll('.lesson-choice');
      if(options.length!==(choices.length>1?choices.length:0))throw Error('choices '+n);
      for(const [i,t] of choices.entries()){
       options[i]?.click();
       if(scope.querySelector('.lesson-directive').textContent!==(t.instruction??guide.instruction)||
          scope.querySelector('.target-example')?.getAttribute('aria-label')!==t.example)throw Error('example '+n+' '+t.label);
      }
      const inspect=node=>{
       const copy=node.textContent+[...node.querySelectorAll('[aria-label],[title]')].map(x=>x.ariaLabel+x.title).join(' ');
       if(/정상 판정|정상 공격|엔진|해금 상태|판정 근거|undefined|NaN|학습 구문/.test(copy))throw Error('copy '+n+' '+copy);
      };
      inspect(scope.querySelector('.student-lesson'));
      if(!preview)scope.close();
      if(boss){
       links[0].click();
       const dlg=document.querySelector('dialog[open]');
       if(!boss.strategy||dlg.querySelector('.boss-guide-mechanism strong')?.textContent!==boss.strategy)throw Error('strategy '+n);
       inspect(dlg);dlg.close();
      }
      if(q.before!==JSON.stringify(q.state)||q.commandCount)throw Error('guide mutated state '+n);
     }
    }
    return n;
   });
   assert.equal(count,50);return {count};
  });
  if(!touch)await boot(width,height,touch);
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
   const dialog=page.locator('.boss-guide-dialog[open]');await expect(dialog).toBeVisible();await expect(dialog.locator('.boss-guide-mechanism strong')).toHaveText(/\S/);
   await expect(dialog.locator('.boss-guide-key')).toHaveCount(0);
   await expect(dialog.locator('.boss-guide-actions button')).toBeInViewport();
   await expect(dialog.locator('.boss-guide')).not.toContainText('별도 방해 기믹 없음');
   const bounds=await dialog.evaluate(n=>{const r=n.getBoundingClientRect(),v=visualViewport;return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,vw:v.width,vh:v.height};});
   assert.ok(bounds.left>=-1&&bounds.top>=-1&&bounds.right<=bounds.vw+1&&bounds.bottom<=bounds.vh+1,JSON.stringify(bounds));
   await unchanged();
   if(stage==='stage.final'&&index===1){
    await expect(page.locator('.boss-status-compact .boss-status-line')).toHaveText(['루비 룬 봉인','현재완료','카드 2장 봉인']);await expect(dialog.locator('.boss-guide-mechanism')).toContainText('주절을 현재완료로 만드세요.');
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
   assert.deepEqual(result.displayed,['다음 턴에 룬 봉인','카드 2장 봉인']);
   await page.getByRole('button',{name:'보스 공략',exact:true}).click();await expect(page.locator('.boss-guide')).toContainText('봉인되지 않은 카드로 문장을 만드세요.');await expect(page.locator('.boss-guide')).not.toContainText(/루비 룬|1\.25배/);
   await page.locator('.boss-guide-dialog').getByRole('button',{name:'확인',exact:true}).click();await unchanged();return result;
  });
 }
}catch(error){report.errors.push(error.stack);console.error(error.message);}finally{
 await context?.close();await browser.close();
 report.status=report.errors.length||report.checks.some(c=>c.status==='FAIL')?'FAIL':'PASS';
 await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,checks:report.checks.length,captures:report.captures,errors:report.errors}));
 if(report.status==='FAIL')process.exitCode=1;
}
