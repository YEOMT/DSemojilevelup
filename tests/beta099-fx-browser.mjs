/** 0.9.9 assigned stage 8 encounter. Real physical slots, controller and attack.
 * No local profile writes, network ranking or gameplay rewards inferred. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const out=process.env.BETA099_ART_DIR??'.local-validation/beta099/fx/ui';
await mkdir(out,{recursive:true});
const sizes=[[1366,768],[1920,1080],[1024,768],[768,1024],[390,844],[844,390],[360,800]];
const errors=[],results=[];
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=process.env.SB_BASE_URL?null:await createServer({base:'/',server:{host:'127.0.0.1',port:5779,hmr:false}});
await server?.listen();
const browser=await chromium.launch();

async function assignedEncounter(difficulty){
 const {RunController}=await import('/src/game/runController.js');
 const {newProfile}=await import('/src/services/localStore.js');
 const {renderCombat}=await import('/src/ui/combat.js');
 const {openSettings,openRecords}=await import('/src/ui/overlays.js');
 const {GUIDED_VERSION}=await import('/src/game/guidedTutorial.js');
 const profile={...newProfile('UI QA'),guidedTutorialCompletedVersion:GUIDED_VERSION,
  firstRuneIntroSeen:true,difficulty2Unlocked:true,storyClearCount:1,finalClearIds:['qa.clear']};
 const c=q.c=new RunController({profile});
 q.f.checked(c,{type:'NEW_RUN',config:{seed:'stage8.runes',difficulty}});
 const s=c.getState();
 s.progress={stageId:'stage.08',roundIndex:0,battleNumber:33,contentBoundary:null};
 s.runes.orderedInstanceIds=['roseQuartz','moonstone','pinkDiamond'];
 s.runes.instances=Object.fromEntries(s.runes.orderedInstanceIds.map(instanceId=>
  [instanceId,{instanceId,runeId:'rune.'+instanceId,level:2}]));
 c._beginBattle(s);c._state=s;
 q.f.assignSentence(c,'I know the good teacher who was helped by you.');
 q.f.assignPiles(c,{hand:s.combat.handIds,sentence:c.getState().combat.sentenceSlots});
 q.settings={speed:2,muted:false,effectsOff:false};
 q.receipt=null;q.error=null;
 const submit=async cmd=>{
  try{
   const before=c.getState(),result=q.f.checked(c,cmd);
   const r=result.resolution;
   if(!r)throw Error('expected SUBMIT');
   q.show(true,before);q.view.beginPresentation();
   const sounds=[];
   const audio=new Proxy(q.audio,{get(target,key){
    if(key==='playBreakthrough')return (...args)=>{
     const played=target.playBreakthrough(...args);sounds.push([args[0],played]);return played;
    };
    return typeof target[key]==='function'?target[key].bind(target):target[key];
   }});
   const a=q.p.createDOMPresentation(q.view.element,{audio}),charge=a.charge;
   let detail;
   a.charge=payload=>{
    charge(payload);
    const label=document.querySelector('.score-overlay-label'),rect=label.getBoundingClientRect();
    detail={text:label.textContent,halves:document.querySelectorAll('.combat-impact-fracture svg path').length,
     chargeMs:payload.duration,
     fits:rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight&&
       label.scrollWidth<=label.clientWidth+1&&label.scrollHeight<=label.clientHeight+1};
   };
   const shown=await q.p.playAttack(r,a,q.settings);
   q.f.checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
   q.show();
   q.receipt={...detail,status:shown.status,sounds,elapsed:shown.plannedDuration,finalPower:r.finalPower,
    residue:document.querySelectorAll('.combat-impact-fracture,.score-overlay,.rune-fx-node').length};
   return result;
  }catch(error){q.error=String(error.stack);throw error;}
 };
 q.view?.cleanup();
 q.view=renderCombat(q.root,c.getState(),{
  command:submit,openOverlay:id=>{
   if(id==='settings')openSettings(q.settings,settings=>{q.settings=settings;});
   if(id==='records')openRecords(profile,c.getState());
  }});
}

try{
 for(const touch of [false,true]){
  const page=await browser.newPage({hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  page.setDefaultTimeout(13000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.SB_BASE_URL??server.resolvedUrls.local[0])+'?debug=1#lobby',{timeout:120000});
  await page.locator('#start-run').waitFor({timeout:60000});
  const press=target=>touch?target.tap():target.click();
  await press(page.locator('#player-name'));
  await page.evaluate(mountCombatQA);
  const button=name=>page.getByRole('button',{name,exact:true}).first();
  async function open(name){
   if(!await button(name).isVisible())await press(button('메뉴'));
   await press(button(name));
  }
  const close=()=>press(page.locator('dialog[open] .dialog-header button').first());
  for(const [width,height] of sizes.filter(([w])=>(w<1366)===touch)){
   const id=width+'x'+height;
   await page.setViewportSize({width,height});
   const difficulty=[1920,768,844].includes(width)?2:1;
   const reduced=width===360;
   await page.evaluate(assignedEncounter,difficulty);
   await page.locator('.combat-backdrop[data-ready=true]').waitFor();
   await page.evaluate(()=>document.fonts.ready.then(()=>document.querySelector('.enemy-avatar img')?.decode()));
   assert.equal(await page.locator('.normal-resistance').evaluate(line=>{
    const rect=line.getBoundingClientRect(),guide=line.closest('.enemy-info').querySelector('.battle-target-guide');
    return rect.height>0&&rect.top>=0&&rect.bottom<=innerHeight&&
     (!guide||guide.getBoundingClientRect().top>=rect.bottom);
   }),true,id+' resistance outside the target controls');
   await page.screenshot({path:out+'/'+id+'-combat.png'});
   await open('도감');
   await press(page.getByRole('tab',{name:'룬 도감'}));
   const catalog=page.locator('.rune-catalog-entry');
   assert.equal(await catalog.count(),27,id+' count');
   for(const key of ['roseQuartz','moonstone','pinkDiamond']){
    const card=page.locator('.rune-catalog-entry[data-rune-id="rune.'+key+'"]');
    await card.scrollIntoViewIfNeeded();
    assert.equal(await card.evaluate(async n=>{
     const img=n.querySelector('img');await img.decode();
     return img.naturalWidth===120&&img.offsetWidth>0&&n.scrollWidth<=n.clientWidth+1;
    }),true,id+' '+key);
   }
   await page.screenshot({path:out+'/'+id+'-catalog.png'});
   await close();
   await open('설정');
   const toggle=page.locator('input[aria-label="효과 감소"]');
   await press(toggle);
   assert.ok(await page.evaluate(()=>q.settings.effectsOff));
   if(!reduced)await press(toggle);
   await page.screenshot({path:out+'/'+id+'-settings.png'});
   await close();
   await press(page.locator('#attack-submit'));
   await page.waitForFunction(()=>q.receipt||q.error);
   const row=await page.evaluate(()=>q.receipt||q.error);
   console.log(id,JSON.stringify(row));
   assert.equal(row.status,'FINISHED');
   assert.equal(row.text,difficulty===1?'저항 돌파! 20% → 0%':'저항 관통! 35% → 17.5%');
   assert.equal(row.fits,true);
   assert.equal(row.halves,reduced?0:2);
   assert.equal(row.chargeMs,225);
   assert.deepEqual(row.sounds,[[difficulty===1?'BREAK':'PIERCE',true]]);
   assert.equal(row.residue,0);
   results.push({id,difficulty,reduced,...row});
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
 await writeFile(out+'/results.json',JSON.stringify(results,null,2));
}finally{await browser.close();await server?.close();}
