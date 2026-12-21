/** Resolve the real dialog tree and controls, including native focused/pressed styles. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {base,boot,scene,settle} from './helpers/battle024.js';
import {action,reward} from './helpers/reward0241.js';
const themes=[
 ['lobby','#101B38','#425D78','#D5F5FF'],
 ['stage.01','#142B24','#3D593E','#CADDBB'],
 ['stage.02','#132D3C','#315A69','#B8DCE5'],
 ['stage.03','#29282D','#584F48','#DED0C1'],
 ['stage.04','#1B2C49','#455F7D','#CFE5F5'],
 ['stage.05','#302439','#644E45','#E9D3AF'],
 ['stage.06','#172C40','#446377','#D2ECF6'],
 ['stage.07','#291D23','#5F3B30','#E8BEA6'],
 ['stage.08','#142E2C','#305A53','#B6DCD2'],
 ['stage.09','#27223E','#544A71','#DAD0EE'],
 ['stage.10','#191D3D','#414670','#CBCEEE'],
 ['stage.final.entry','#1C252E','#505E65','#E0ECEC'],
 ['stage.final.surface','#1B252E','#485760','#D4E0E4'],
 ['stage.final.deep','#142C34','#3D636B','#CAECEF'],
 ['stage.final.universal','#272D32','#5F676B','#EBF1F2']
];
const browser=await chromium.launch(),errors=[];
try{
 const p=await browser.newPage({viewport:{width:1440,height:800}});
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6500);
 const css=await p.context().newCDPSession(p);
 await css.send('DOM.enable');await css.send('CSS.enable');
 async function appearance(el,mode){
  return el.evaluate((e,mode)=>{
   const c=getComputedStyle(e),value=x=>c.getPropertyValue(x).trim();
   const ctx=document.createElement('canvas').getContext('2d');
   function hex(color){ctx.fillStyle=color;return ctx.fillStyle.toUpperCase();}
   const rgb=s=>s.match(/rgb\([^)]+\)/g)?.map(hex)||[];
   return {mode,base:hex(value('--stage-base')),face:rgb(c.backgroundImage),ink:hex(c.color),fill:hex(c.webkitTextFillColor),
    shadow:rgb(c.boxShadow),focus:hex(c.outlineColor),focusStyle:c.outlineStyle};
  },mode);
 }
 await boot(p);
 for(const [i,[id,bg,bevel,focus]] of themes.entries()){
  if(i>0)await scene(p,{stage:Math.min(i,11),round:Math.max(0,i-12),board:3});
  if(i===11)await p.evaluate(async()=>{
   const {renderIntro}=await import('/src/ui/progression.js');
   q.view.cleanup();q.view=null;renderIntro(q.root,{...q.c.getState(),status:'STAGE_INTRO',combat:null});
  });
  if(i===0)await p.evaluate(async()=>{
   const {renderLobby}=await import('/src/ui/lobby.js');
   renderLobby(q.root,{profiles:[],onStart(){},onLoad(){},onSettings(){}});
  });
  const selector=i===0?'#start-run':i===11?'.intro-footer .primary':'#attack-submit';
  const btn=p.locator(selector).first();await btn.waitFor();
  const {root}=await css.send('DOM.getDocument'),{nodeId}=await css.send('DOM.querySelector',{nodeId:root.nodeId,selector});
  for(const mode of ['normal','hover','focus-visible','active','restore']){
   await css.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:['normal','restore'].includes(mode)?[]:[mode]});
   try{
    await btn.evaluate(async el=>{
     const sample=()=>{
      const c=getComputedStyle(el),r=el.getBoundingClientRect();
      return JSON.stringify([c.color,c.background,c.boxShadow,c.outline,c.font,r.x,r.y,r.width,r.height]);
     };
     const stable=async()=>{
      await document.fonts.ready;
      let previous=sample(),frames=0;
      while(frames<3){
       await new Promise(requestAnimationFrame);
       const current=sample();
       const moving=el.getAnimations({subtree:true}).some(a=>
        a.effect?.getComputedTiming().iterations!==Infinity&&(a.pending||a.playState==='running'));
       frames=!moving&&current===previous?frames+1:0;
       previous=current;
      }
     };
     let timer;
     try{await Promise.race([stable(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error(sample())),4000);
     })]);}finally{clearTimeout(timer);}
    });
   }catch(error){
    await p.screenshot({path:`palette-${id}-${mode}.png`});
    console.error(id,mode,await appearance(btn,mode));
    throw error;
   }
   const r=await appearance(btn,mode);
   assert.equal(r.base,bg,JSON.stringify([id,r]));
   assert.ok(r.ink===r.fill&&r.face.length>=2,JSON.stringify([id,r]));
   if(mode==='focus-visible')assert.ok(r.focusStyle!=='none'&&r.focus===focus,JSON.stringify([id,r]));
   if(mode==='normal'||mode==='restore')assert.ok(r.shadow.includes(bevel),JSON.stringify([id,r]));
  }
  await p.evaluate(async()=>{(await import('/src/ui/overlays.js')).openSettings();});
  const d=p.locator('dialog[open]');await d.waitFor();
  assert.equal((await appearance(d.locator('.dialog-header button'),'close')).base,bg);
  await p.keyboard.press('Escape');await d.waitFor({state:'hidden'});
  if(i&&i!==11){
   await reward(p,0,{replace:true});await settle(p);
   const target=p.locator(action);
   const r=await appearance(target,'reward');
   assert.ok(r.shadow.includes(bevel)&&r.ink===r.fill,JSON.stringify([id,r]));
   if(i===4){
    await target.click();await p.getByText('교체할 룬을 선택하세요').waitFor();
    await p.keyboard.press('Escape');await p.locator('dialog[open] .mixed-rewards').waitFor();
    assert.equal((await appearance(p.locator('dialog[open] '+action),'return')).ink,r.ink);
   }
   await p.keyboard.press('Escape');await d.waitFor({state:'hidden'});
  }
  console.log('PASS',id);
 }
 await p.close();
 for(const block of ['none','static','both','delay']){
  const phone=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
  let release,held=new Promise(resolve=>{release=resolve;});
  await phone.route('**/Hahmlet*.woff2*',async route=>{
   if(block==='delay')await held;
   return block==='both'||block==='static'&&/\/Hahmlet-700(?:-[^/?]+)?\.woff2(?:\?|$)/.test(route.request().url())?route.abort():route.continue();
  });
  await phone.goto(base,{waitUntil:'domcontentloaded'});
  const input=phone.locator('#player-name');await input.fill('가나다');await input.selectText();
  assert.equal(await input.evaluate(e=>e.selectionEnd-e.selectionStart),3);
  await phone.locator('summary').filter({hasText:'원정 시드'}).tap();
  await phone.locator('#run-seed').fill('sky');
  await phone.setViewportSize({width:390,height:550});
  await phone.locator('#start-run').scrollIntoViewIfNeeded();
  release();await settle(phone);
  const probe=await phone.evaluate(()=>{
   const bounds=s=>document.querySelector(s).getBoundingClientRect();
   const bars=['.lobby-topbar','.lobby-footer'].map(s=>[bounds(s).left,bounds(s).right]);
   return {bars,visible:bounds('.expedition-title h2').height,copy:document.body.innerText,
    faces:[...document.fonts].filter(f=>f.family.startsWith('Hahmlet')).map(f=>[f.family,f.status])};
  });
  assert.ok(probe.visible>0&&probe.copy.includes('영문장 덱빌딩 로그라이트')&&probe.copy.includes('Every world begins with a word.')&&probe.copy.includes('Developed by YeomT'),JSON.stringify(probe));
  assert.ok(probe.bars.every(([l,r])=>Math.abs(l)<1&&r>=389),JSON.stringify(probe.bars));
  const faces=Object.fromEntries(probe.faces);
  if(block==='static')assert.equal(faces.Hahmlet,'loaded');
  if(['none','delay'].includes(block))assert.equal(faces.HahmletStatic,'loaded');
  if(block==='both')assert.ok(Object.values(faces).every(s=>s==='error'));
  console.log(block,faces);await phone.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
