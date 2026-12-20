/** Assigned views on the dev server. No public requests or production test switches. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {base,boot,scene,settle} from './helpers/battle024.js';
import {reward,action} from './helpers/reward0241.js';
import {bossReward,checked} from './helpers/shop-flow-state.js';
import {RunController} from '../src/game/runController.js';
import {SHOP_BEFORE_ENTRY_POLICY} from '../src/game/shopFlow.js';

const sizes=[[1440,800],[390,844],[667,375],[320,568],[820,1180],[1180,820],[2048,1105],[1920,1080],[1366,768],[1280,720],[1024,768],[844,390],[430,932],[360,640]];
const baseline=process.argv.includes('--baseline');
const out=(process.env.SB_REVIEW_DIR||'.local-validation/v0242')+'/'+(baseline?'before':'after');
await mkdir(out,{recursive:true});
function shopAt(stage){
 const c=bossReward(stage,RunController),s=c.getState();
 s.config.shopFlowPolicy=SHOP_BEFORE_ENTRY_POLICY;
 checked(c,{type:'RESUME_RUN',state:s});
 checked(c,{type:'SKIP_REWARD',offerId:s.reward.offerId});
 return c.getState();
}
const shop=shopAt(3);
const b=await chromium.launch(),results=[],errors=[];
const selected=process.argv.slice(2).map(Number).filter(Boolean);
try{
for(const [width,height] of sizes){
 if(selected.length&&!selected.includes(width))continue;
 const touch=width<=1180,compare=[390,1440].includes(width);
 const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch});
 p.setDefaultTimeout(5500);
 const row={width,height};results.push(row);
 p.on('pageerror',e=>errors.push([width,e.message]));
 const check=(ok,n)=>{if(!ok)errors.push([width,n]);};
 const press=async l=>touch?l.tap():l.click();
 const close=async()=>{await press(p.locator('dialog[open] .dialog-header button').first());await p.locator('dialog[open]').waitFor({state:'hidden'});};
 async function shot(key,selector){
  const el=p.locator(selector).first();
  await el.waitFor({state:'visible'});await settle(p);
  if(key==='shop')await p.locator('.scene-backdrop[data-ready=true][style*="shop/background.png"]').waitFor();
  if(compare)await p.waitForTimeout(290);
  const before=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.body.dataset.stageTheme,document.body.dataset.stagePhase]);
  if(!baseline)check(before[0]<=before[1]+1,key+' document overflow '+before);
  row[key]=before;
  await p.screenshot({path:out+'/'+width+'-'+key+'.jpg',quality:88});
  await el.scrollIntoViewIfNeeded();
  const accessible=await el.evaluate(e=>{
    const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    return r.width>0&&r.height>0&&r.left>=-1&&r.right<=innerWidth+1&&e.contains(document.elementFromPoint(x,y));
  });
  if(!baseline)check(accessible,key+' hit '+selector);
 }
 const fonts=async s=>{
  const dev=await p.context().newCDPSession(p);await dev.send('DOM.enable');await dev.send('CSS.enable');
  const {root}=await dev.send('DOM.getDocument'),{nodeId}=await dev.send('DOM.querySelector',{nodeId:root.nodeId,selector:s});
  const {fonts}=await dev.send('CSS.getPlatformFontsForNode',{nodeId});await dev.detach();
  const [weight,fits]=await p.locator(s).first().evaluate(e=>{
   // Decorative pseudo elements can extend beyond an intro heading. Measure
   // actual text fragments, not the width of the ornamental light.
   const box=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);
   return [getComputedStyle(e).fontWeight,[...range.getClientRects()].every(r=>r.left>=Math.max(0,box.left)-2&&r.right<=Math.min(innerWidth,box.right)+2)];
  });
  const names=fonts.map(f=>f.postScriptName||f.familyName);
  (row.fonts??={})[s]=[names,weight,fits];
  if(!baseline){
   const family=s===action?/Pretendard/:s==='.card-word'?/Georgia|Times|Serif/:['.stage-path .active','.hero h1'].includes(s)?/Cinzel/:/Hahmlet/;
   check(names.some(name=>family.test(name))&&fits,s+' glyphs '+names+' fit '+fits);
   if(family.test('Hahmlet'))check(weight==='700',s+' title weight '+weight);
  }
 };
 const assign=async(stage,round=0)=>{await scene(p,{stage,round,board:3,slots:4});};
 const go=async(key,data)=>p.evaluate(async({key,data})=>{
   const g=await import('/src/ui/progression.js'),o=await import('/src/ui/overlays.js');
   const s=q.c.getState(),root=q.root;
   if(['entry','prepare','shop','result'].includes(key)){q.view?.cleanup();q.view=null;}
   if(key==='entry')g.renderIntro(root,{...s,combat:null,status:'STAGE_INTRO'});
   if(key==='prepare')g.renderBetween(root,{...s,status:'BETWEEN_BATTLES',progress:{...s.progress,roundIndex:2}});
   if(key==='shop')(await import('/src/ui/shop.js')).renderShop(root,data);
   if(key==='dictionary'){
    s.vocabulary={encounteredLexemeIds:(await import('/src/data/language/index.js')).registryForVersion(s).cards.map(c=>c.lexemeId)};
    o.openDictionary(s);
   }
   if(key==='settings')o.openSettings();
   if(key==='saves')o.openSaves({profile:q.c.getProfile(),state:s,store:{available:true,listSlots:async()=>[1,2,3].map(slot=>({slot,empty:true}))}});
   if(key==='records')o.openRecords(q.c.getProfile(),s);
   if(key==='result')g.renderResult(root,{...s,status:'DEFEAT'},{onRetrySeed:()=>{}});
  },{key,data});
 try{
  await p.goto(base);await shot('lobby','#start-run');
  if(compare){await fonts('.expedition-title h2');await fonts('.hero h1');await fonts('#start-run');}
  await press(p.locator('#open-hall-of-fame'));await p.locator('#hall-device').waitFor();await press(p.locator('#hall-device'));
  await shot('hall','.hall-dialog .dialog-header button');if(compare)await fonts('.hall-dialog h2');await close();
  await p.waitForFunction(()=>!history.state?.atlasRecords);
  await boot(p);await assign(1);await go('entry');await shot('entry','.intro-footer .primary');if(compare)await fonts('.intro-page h1');
  await assign(2,3);await go('prepare');await shot('prepare','#next-battle');if(compare)await fonts('.preparation-identity h1');
  await go('shop',shop);await shot('shop','#leave-shop');check(row.shop[2]==='stage.03','departure theme');
  await assign(2,3);await go('dictionary');await shot('dictionary','.dictionary-toolbar input');
  const search=p.locator('input[type=search]');await search.fill('xxxxyyyy');await p.getByText('검색 결과가 없습니다.').waitFor();
  await search.fill('주다');check(await p.locator('.dictionary-word').count()>0,'Korean search');await close();
  await assign(9);await go('dictionary');await shot('library','.dictionary-toolbar input');await close();
  await go('settings');await shot('settings','.settings-row select');await p.locator('.settings-row select').selectOption('1.5');await close();
  await go('saves');await shot('saves','.save-slots button');await close();
  await go('records');await shot('records','#records-grammar');await press(p.locator('#records-grammar'));await close();
  await assign(4,4);await shot('battle','#attack-submit');
  if(compare){await fonts('.stage-path h1');await fonts('.stage-path .active');await fonts('.card-word');}
  await press(p.locator('.rune-slot .rune-info').nth(1));await shot('rune','.rune-reader footer .quiet');
  if(baseline)await close();
  else{
   check(await p.locator('.rune-reader').getByRole('button',{name:/닫기/}).count()===1,'one close action');
   await press(p.locator('.rune-reader footer .quiet'));
   await p.locator('dialog[open]').waitFor({state:'hidden'});
  }
  await reward(p,0,{replace:true});await shot('reward',action);
  if(width===320&&!baseline){
   const body=p.locator('dialog[open] .dialog-body');
   const last=p.locator('.mixed-rewards .reward-choice').last();
   const cdp=await p.context().newCDPSession(p),r=await body.boundingBox();
   const swipe=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:64,y:r.y+y}]:[]});
   for(let n=0;n<4&&await body.evaluate(e=>e.scrollHeight-e.clientHeight-e.scrollTop>1);n++){
    await swipe('touchStart',r.height-12);
    for(let i=1;i<=8;i++){await swipe('touchMove',r.height-12-(r.height-26)*i/8);await p.waitForTimeout(20);}
    await swipe('touchEnd');await p.waitForTimeout(330);
   }
   const third=await last.boundingBox(),bar=await p.locator('dialog[open] .dialog-footer').boundingBox();
   check(third.y>=r.y-1&&third.y+third.height<=bar.y+1&&bar.y+bar.height<=height+1,'last choice vs footer '+JSON.stringify({third,bar}));
   await p.screenshot({path:out+'/320-last.jpg',quality:93});
  }if(compare)await fonts(action);
  await press(p.locator(action));await press(p.getByRole('button',{name:'교체 취소',exact:true}));await p.locator(action).waitFor();
  await p.evaluate(()=>document.querySelector('dialog[open]').close());
  if(compare)for(const round of [0,1,2]){await assign(11,round);await shot('final'+round,'#attack-submit');check(row['final'+round][3]===['surface','deep','universal'][round],'final phase');}
  await assign(4,4);await go('result');await shot('result','.defeat-summary button');
  console.log(width,'complete',errors.filter(r=>r[0]===width));
 }catch(e){errors.push([width,e.message]);console.log(width,e.stack.slice(0,535));await p.screenshot({path:out+'/'+width+'-fail.jpg'});}
 finally{await p.close();}
}
}finally{await b.close();await writeFile(out+'/screen'+(selected.join('-')||'all')+'.json',JSON.stringify({results,errors},null,2));}
assert.deepEqual(errors,[]);
