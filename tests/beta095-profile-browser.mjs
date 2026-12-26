// Fresh, isolated browser contexts. Do not submit any score to a public service.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const dir=process.env.BETA095_DIR??'.local-validation/beta095/profiles';
await mkdir(dir,{recursive:true});
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
  const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  await p.routeWebSocket('**/*',()=>{});
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'standalone',{value:true,configurable:true});
  });
  await p.goto(process.env.SB_BASE_URL??'http://127.0.0.1:5215/');
  await p.waitForSelector('#difficulty',{timeout:60000});
  await p.evaluate(async()=>{
   const {renderLobby}=await import('/src/ui/lobby.js');
   const {newProfile}=await import('/src/services/localStore.js');
   const profiles=[newProfile('새 여행자 A'),{...newProfile('여행자 B'),storyClearCount:1}];
   const render=id=>renderLobby(document.querySelector('#app'),{profiles,
    activeProfile:profiles.find(x=>x.playerId===id),onProfile:render,onStart:config=>window.choice=config});
   window.ids=profiles.map(x=>x.playerId);
   render(profiles[0].playerId);
  });
  const select=p.getByLabel('로컬 프로필 선택'),level=p.locator('#difficulty');
  const [a,b]=await p.evaluate(()=>window.ids);
  const locked=()=>level.locator('[value="2"]').evaluate(el=>el.disabled);
  assert(await locked());
  await select.selectOption(b);
  assert(!await locked());
  await level.selectOption('2');
  await p.locator('.vocabulary-segments label').nth(2).tap();
  assert.equal(await p.locator('.departure-choice').textContent(),'난이도 2 · 고급');
  await p.locator('#start-run').tap();
  const choice=await p.evaluate(()=>window.choice);
  assert.deepEqual([choice.profileId,choice.difficulty,choice.vocabularyMode],[b,2,'ADVANCED']);
  await select.selectOption(a);
  assert(await locked());
  assert.equal(await level.inputValue(),'1');
  const boards=await p.evaluate(async()=>{
   const {openHallOfFame}=await import('/src/ui/hallOfFame.js');
   const {DIFFICULTY_RULESETS,HALL_CURRENT_RULESET}=await import('/shared/hallLocalContract.js');
   window.boards=[];
   openHallOfFame({
    persistent:true,getStatus:async()=>({state:'LOCAL_ONLY',persistent:true}),
    listTop:async({rulesetId})=>{boards.push(rulesetId);return {uid:null,entries:[]};}
   },{rulesetId:DIFFICULTY_RULESETS[0]});
   return [...DIFFICULTY_RULESETS,HALL_CURRENT_RULESET];
  });
  const picker=p.locator('.hall-board-select');
  for(const board of boards){
   await picker.selectOption(board);
   await p.waitForFunction(id=>window.boards.at(-1)===id,board);
   await p.locator('.hall-empty').waitFor();
   const usable=await picker.evaluate(n=>{
    const b=n.getBoundingClientRect();
    return b.width>0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
   });
   assert(usable);
  }
  assert.deepEqual(await p.evaluate(()=>window.boards),boards);
  assert.deepEqual(errors,[]);
  await p.screenshot({path:dir+'/'+engine.name()+'-picker.png'});
  console.log(engine.name(),'profile switch, start and three board reads OK');
 }finally{await browser.close();}
}
