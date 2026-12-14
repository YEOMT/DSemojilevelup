/** Assigned region states + real audio files/Controller attacks; not a natural campaign or physical listening. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {buildFinaleUiPlan} from './helpers/finale-ui-plan.js';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5185/';
const out=process.env.SB_SCENES_OUT??'.local-validation/scene-restore/browser';
await fs.mkdir(out,{recursive:true});
console.log('Launching isolated Chromium');
const browser=await chromium.launch({timeout:30000,args:['--proxy-server=direct://','--proxy-bypass-list=*']}),page=await browser.newPage({viewport:{width:1366,height:768}});
console.log('Chromium page ready');
const report={scope:'Assigned region UI, real media decode/playback clock and Controller attacks. Physical listening NOT RUN.',files:[],regions:[],shops:[],final:[],errors:[]};
page.on('pageerror',e=>report.errors.push(e.message));
page.on('requestfailed',r=>console.error('REQUEST FAILED',r.url(),r.failure()?.errorText));
page.on('console',m=>{if(m.type()==='error')console.error('BROWSER',m.text());});
page.setDefaultTimeout(15000);
const ready=selector=>expect(page.locator(selector)).toHaveAttribute('data-ready','true');
const musicReady=stage=>page.waitForFunction(stage=>q.audio.bgmStatus==='PLAYING'&&q.audio.currentBgm?.assetId===stage,stage);
const snapshot=()=>page.evaluate(()=>q.audio.bgmSnapshot());
const background=selector=>page.locator(selector).evaluate(n=>n.style.backgroundImage||n.getAttribute('src'));
function sameSource(a,b){assert.equal(b.sources.length,1);assert.equal(a.sources[0].startedAt,b.sources[0].startedAt);assert.equal(a.sources[0].assetId,b.sources[0].assetId);assert.ok(b.sources[0].position>=a.sources[0].position);}
try{
 await page.goto(base+'#lobby');await page.locator('#start-run').waitFor();console.log('Lobby ready');
 await page.locator('.sound-toggle').click();await page.keyboard.press('Escape');
 await page.waitForFunction(async()=>{const {audio}=await import('/src/services/audio.js');return audio.bgmStatus==='PLAYING';});
 await page.evaluate(async()=>{
  const {RunController}=await import('/src/game/runController.js'),{newProfile}=await import('/src/services/localStore.js'),{GUIDED_VERSION}=await import('/src/game/guidedTutorial.js');
  const f=await import('/tests/helpers/waterways-state.js'),{renderCombat}=await import('/src/ui/combat.js'),{renderIntro,renderBetween}=await import('/src/ui/progression.js'),{renderShop}=await import('/src/ui/shop.js');
  const {getEncounter}=await import('/src/data/stages.js'),{audio}=await import('/src/services/audio.js'),{createMusicDirector}=await import('/src/services/musicContext.js'),p=await import('/src/engine/presentation.js');
  const {SCENE_ASSETS,MONSTER_ASSETS}=await import('/src/services/sceneAssets.js');
  const {cleanupTemporaryCards}=await import('/src/game/temporaryCards.js');
  window.q={audio,p,root:document.querySelector('#app'),director:createMusicDirector(audio),owner:{},trace:[],SCENE_ASSETS,MONSTER_ASSETS,
   clean(){this.view?.cleanup();this.view=null;this.cleanup?.();this.cleanup=null;},
   setup(stage,index=0){this.clean();this.lastAttack=null;this.attackError=null;this.presenting=false;this.c=new RunController({profile:{...newProfile('Scene assets QA'),guidedTutorialCompletedVersion:GUIDED_VERSION}});f.checked(this.c,{type:'NEW_RUN',config:{seed:'scene.restore.qa'}});f.checked(this.c,{type:'START_BATTLE'});f.assignSentence(this.c,'I run.');const s=this.c.getState(),sentence=s.combat.sentenceSlots,enemy=getEncounter(stage,index,s.version);cleanupTemporaryCards(s);s.combat=null;s.progress={...s.progress,stageId:stage,roundIndex:index,battleNumber:enemy.battleNumber};this.c._beginBattle(s);this.c._state=s;f.assignPiles(this.c,{sentence,hand:s.combat.handIds.filter(id=>!sentence.some(slot=>slot.cardInstanceId===id))});},
   sync(state=this.c.getState()){this.director.sync('#game',state,this.owner);},
   show(kind){const s=this.c.getState(),visible=kind==='entry'?{...s,status:'STAGE_INTRO'}:kind==='prep'?{...s,status:'BETWEEN_BATTLES'}:s;this.clean();if(kind==='entry')this.cleanup=renderIntro(this.root,visible,{onStart:()=>this.show('prep')});else if(kind==='prep')this.cleanup=renderBetween(this.root,visible,{first:true,encounterIndex:s.progress.roundIndex,onNext:()=>this.show('battle')});else this.view=renderCombat(this.root,s,{command:cmd=>this.command(cmd),openOverlay:()=>{}});this.sync(visible);},
   async command(cmd){this.presenting=true;this.attackError=null;try{const before=this.c.getState(),r=f.checked(this.c,cmd);if(r.resolution){this.view=renderCombat(this.root,before,{locked:true,previous:this.view,command:()=>{},openOverlay:()=>{}});this.view.beginPresentation();this.sync();await p.playAttack(r.resolution,p.createDOMPresentation(this.view.element,{audio}),{speed:2,reducedMotion:true});f.checked(this.c,{type:'FINISH_PRESENTATION',attackId:r.resolution.attackId});this.lastAttack={accepted:r.resolution.accepted,damage:r.resolution.actualHpLoss,attacks:this.c.getState().stats.attacks};}this.show('battle');}catch(e){this.attackError=e.message;}finally{this.presenting=false;}},
   async shop(next){this.clean();const s=this.c.getState(),{createShop}=await import('/src/game/shop.js');s.combat=null;s.progress.stageId=next;s.status='SHOP';s.shop=null;s.entryGrants[next]={applied:true,cardDefIds:[],cardInstanceIds:[]};createShop(s);this.shopState=s;this.cleanup=renderShop(this.root,s,{command:()=>{}});this.sync(s);return {target:s.shop.stageId,place:document.body.dataset.stage};}
  };
  audio.subscribe(()=>q.trace.push({time:audio.context?.currentTime,status:audio.bgmStatus,sources:[...audio.bgmSources].map(v=>v.assetId)}));
 });
 // Every registered file is fetched in the browser; every PNG is actually decoded.
 report.files=await page.evaluate(async()=>{
  const paths=[...new Set([...Object.values(q.SCENE_ASSETS).flatMap(v=>[v.background,v.entry,v.combat,v.bgm,...Object.values(v.combatByEnemy??{}),...Object.values(v.bgmByEnemy??{})]),...Object.values(q.MONSTER_ASSETS).flatMap(v=>[v.idle,v.hit,...Object.values(v.states??{}).flatMap(s=>[s.idle,s.hit])])].filter(Boolean))],rows=[];
  for(const path of paths){const r=await fetch('/'+path).catch(e=>{throw Error(path+' after '+rows.length+' files: '+e.message);});if(!r.ok)throw Error(path+': '+r.status);const bytes=await r.arrayBuffer(),sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');let size;
   if(path.endsWith('.png')){const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'})),image=new Image();try{image.src=url;await image.decode();size=[image.naturalWidth,image.naturalHeight];}finally{URL.revokeObjectURL(url);}}
   rows.push({path,status:r.status,bytes:bytes.byteLength,sha256,size});
  }return rows;
 });
 // v0.20 adds three supplied backgrounds and four supplied music files.
 assert.equal(report.files.length,146);console.log('PASS 146 registered file HTTP / PNG decode checks');
 const originals=JSON.parse(await fs.readFile(new URL('./fixtures/stage-scene-assets.json',import.meta.url),'utf8'));
 for(const original of originals){const actual=report.files.find(f=>f.path===original.path);assert.equal(actual.sha256,original.sha256);}
 report.lobby=await snapshot();assert.equal(report.lobby.sources[0].assetId,'lobby');
 const shopTargets={1:'stage.02',3:'stage.04',5:'stage.06',7:'stage.08',9:'stage.10',10:'stage.final'};
 for(let n=1;n<=10;n++){
  const stage='stage.'+String(n).padStart(2,'0'),folder='stage-'+String(n).padStart(2,'0');
  await page.evaluate(stage=>{q.setup(stage);q.trace=[];q.show('entry');},stage);
  await ready('.scene-backdrop-full');assert.match(await background('.scene-backdrop-full'),new RegExp(folder+'/entry.png'));
  await musicReady(stage);const entry=await snapshot();assert.equal(entry.sources.length,1);assert.equal(entry.gain,Math.fround(.8));assert.equal(entry.sources[0].loop,true);assert.ok(entry.sources[0].duration>1);
  const transition=await page.evaluate(()=>q.trace);
  if(n>1){const gap=transition.find(t=>t.status==='SILENT_GAP'),start=transition.find(t=>t.status==='FADING_IN');assert.ok(transition.some(t=>t.status==='FADING_OUT'));assert.ok(gap&&start&&start.time-gap.time>=1);assert.ok(transition.every(t=>t.sources.length<=1));}
  const before=await page.evaluate(()=>JSON.stringify(q.c.getState()));
  await page.locator(n===1?'#start-battle':'#enter-stage').click();await ready('.preparation-scene');assert.match(await background('.preparation-scene'),new RegExp(folder+'/combat.png'));
  assert.equal(await page.evaluate(()=>JSON.stringify(q.c.getState())),before);sameSource(entry,await snapshot());
  if(n===3)await page.screenshot({path:out+'/stage03-preparation.png'});
  await page.locator('#first-battle-start').click();await ready('.combat-backdrop');assert.match(await background('.combat-backdrop'),new RegExp(folder+'/combat.png'));sameSource(entry,await snapshot());
  await page.locator('#attack-submit').click();await page.waitForFunction(()=>q.presenting===false);assert.equal(await page.evaluate(()=>q.attackError),null,stage+' attack');
  const attack=await page.evaluate(()=>q.lastAttack);assert.equal(attack.accepted,true);assert.equal(attack.attacks,1);sameSource(entry,await snapshot());
  // A real decoded buffer, running playback clock and nonzero PCM; this is not a claim of device listening.
  const pcm=await page.evaluate(()=>{const data=q.audio.currentBgm.source.buffer.getChannelData(0);let peak=0;for(let i=0;i<data.length;i+=128)peak=Math.max(peak,Math.abs(data[i]));return peak;});assert.ok(pcm>0);
  if(n===6||n===10)await page.screenshot({path:out+`/stage${String(n).padStart(2,'0')}-combat.png`});
  if(shopTargets[n]){const target=shopTargets[n];await page.evaluate(target=>q.shop(target),target);await ready('.scene-backdrop-full');assert.match(await background('.scene-backdrop-full'),/assets\/shop\/background.png/);sameSource(entry,await snapshot());report.shops.push({target,visibleRegion:stage,music:await snapshot()});}
  report.regions.push({stage,entry,attack,after:await snapshot(),pcmPeak:pcm,transition});console.log('PASS',stage,'entry/prep/battle/attack/BGM');
 }
 // Drive the post-shop campaign with the controller's exact commands. No invented BETWEEN_BATTLES state.
 const {profile,initialState,transcript}=buildFinaleUiPlan({postBossShop:true});
 const requests=[];
 page.on('request',r=>{if(/stage-11\/(48|49|50)_/.test(r.url()))requests.push(r.url().split('/').pop());});
 await page.evaluate(async({profile,initialState,commands})=>{
  const {RunController}=await import('/src/game/runController.js'),{checked}=await import('/tests/helpers/finale-state.js');
  const {createFirstPreparationGate}=await import('/src/ui/firstPreparation.js');
  const {renderIntro,renderBetween}=await import('/src/ui/progression.js');
  const gate=createFirstPreparationGate();
  q.clean();q.c=new RunController({profile});checked(q.c,{type:'RESUME_RUN',state:initialState});
  function step(type){
   const command=commands.shift();
   if(command?.type!==type)throw Error('Expected '+type+', received '+command?.type);
   checked(q.c,command);return q.c.getState();
  }
  q.preview=()=>{
   q.clean();
   const s=q.c.getState(),first=s.status==='STAGE_INTRO';
   if(first&&!gate.open(q.c,s))throw Error('Missing first panorama');
   if(!first&&s.status!=='BETWEEN_BATTLES')throw Error('Unexpected '+s.status);
   q.trace=[];
   q.cleanup=renderBetween(q.root,s,{first,encounterIndex:first?0:s.progress.roundIndex+1,onNext:()=>{
    step(first?gate.take(q.c,s).type:'NEXT_BATTLE');q.show('battle');
   }});
   q.director.sync('#game',s,q.owner,gate.current(q.c,s));
  };
  q.fight=()=>{
   while(q.c.getState().status==='BATTLE'){
    const s=step(commands[0].type);
    if(s.status==='BATTLE')q.sync(s);
   }
   return q.c.getState().status;
  };
  q.fight();q.sync();step('SKIP_REWARD');q.sync();
  if(q.c.getState().status!=='SHOP'||q.audio.bgmSnapshot().requested!=='stage.10')throw Error('Wrong final shop');
  const intro=step('LEAVE_SHOP');q.sync(intro);
  q.cleanup=renderIntro(q.root,intro,{onStart:q.preview});
 },{profile,initialState,commands:transcript.map(t=>t.command)});
 await ready('.scene-backdrop-full');assert.match(await background('.scene-backdrop-full'),/stage-11\/entry.png/);
 await page.waitForFunction(()=>q.audio.bgmSources.size===0&&!q.audio.bgmTransition);
 assert.equal((await snapshot()).requested,null);assert.ok(!requests.some(f=>f.endsWith('.mp3')));
 await page.locator('#enter-stage').click();
 for(let index=0;index<3;index++){
  const number=48+index;
  if(index)await page.evaluate(()=>q.preview());
  await ready('.preparation-scene');assert.match(await background('.preparation-scene'),new RegExp(number+'_combat.png'));
  const musicKey='stage.final.'+(48+index);await musicReady(musicKey);const music=await snapshot();assert.equal(music.requested,musicKey);assert.equal(music.sources.length,1);assert.equal(music.sources[0].assetId,musicKey);assert.equal(music.sources[0].loop,true);assert.equal(music.gain,Math.fround(.8));assert.ok(music.sources[0].duration>1);
  const transition=await page.evaluate(()=>q.trace);
  if(index){
   const gap=transition.find(t=>t.status==='SILENT_GAP'),start=transition.find(t=>t.status==='FADING_IN');
   assert.ok(transition.some(t=>t.status==='FADING_OUT')&&gap&&start&&start.time-gap.time>=1);
  }
  assert.ok(transition.every(t=>t.sources.length<=1));
  const pcm=await page.evaluate(()=>{const data=q.audio.currentBgm.source.buffer.getChannelData(0);let peak=0;for(let i=0;i<data.length;i+=128)peak=Math.max(peak,Math.abs(data[i]));return peak;});assert.ok(pcm>0);
  await page.screenshot({path:out+'/'+number+'-prepare.png'});
  await page.locator(index?'#next-battle':'#first-battle-start').click();
  await ready('.combat-backdrop');assert.match(await background('.combat-backdrop'),new RegExp(number+'_combat.png'));
  const battle=await snapshot();sameSource(music,battle);
  await page.screenshot({path:out+'/'+number+'-battle.png'});
  const status=await page.evaluate(()=>q.fight());
  assert.equal(status,index===2?'CONTENT_COMPLETE':'BETWEEN_BATTLES');
  sameSource(music,await snapshot());
  assert.equal(requests.filter(f=>f===number+'_bgm.mp3').length,1);
  assert.ok(requests.every(f=>parseInt(f,10)<=number),requests.join(','));
  report.final.push({battle:number,background:await background('.combat-backdrop'),music,entered:battle,pcmPeak:pcm,transition,requests:[...requests]});
  console.log('PASS',number,'panorama → battle, controller commands, one MP3 source');
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';
}catch(e){report.status='FAIL';report.failure=e.stack;throw e;}finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
