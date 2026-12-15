/** Read-only assigned preview states. Run --before against the base checkout,
 * then run without that flag against the new UI, with the same SB_PREP_OUT. */
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const base=process.env.SB_BASE_URL??'http://127.0.0.1:5173/';
const out=process.env.SB_PREP_OUT??'.local-validation/v0232/preparation';
const before=process.argv.includes('--before'),mode=before?'before':'after';
const previous=before?null:await fs.readFile(out+'/prep-before.json','utf8').then(JSON.parse,e=>{if(e.code!=='ENOENT')throw e;});
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch();
const result={browser:browser.version(),mode,source:'Assigned Chromium previews (CSS pixels). Small window simulates 200% layout reflow.',cases:[],errors:[]};
const cases=[
  [1363,936,'stage.01',1,'audit'],[1366,768,'stage.01',1,'normal'],
  [1280,720,'stage.10',4,'boss'],[1440,900,'stage.final',0,'final'],
  [1024,768,'stage.08',4,'tablet'],[820,1180,'stage.10',4,'wide-touch'],
  [390,690,'stage.01',0,'phone'],[320,480,'stage.01',0,'small'],
  [844,310,'stage.08',4,'landscape'],[640,360,'stage.10',4,'reflow']
];

function measure() {
  const node=s=>document.querySelector(s),rect=s=>node(s).getBoundingClientRect();
  const scene=rect('.preparation-panorama'),info=node('.preparation-scroll');
  const img=node('.monster-preview-image'),box=img.getBoundingClientRect();
  const canvas=document.createElement('canvas');
  canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
  const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  let top=canvas.height,bottom=0,left=canvas.width,right=0;
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]>=32){
    const x=(i>>2)%canvas.width,y=Math.floor((i>>2)/canvas.width);
    top=Math.min(top,y);bottom=Math.max(bottom,y+1);left=Math.min(left,x);right=Math.max(right,x+1);
  }
  const sx=box.width/canvas.width,sy=box.height/canvas.height;
  const buttons=[...document.querySelectorAll('.preparation-actions button')];
  const group=buttons.map(b=>b.getBoundingClientRect());
  const controls=buttons.map((b,i)=>({name:b.textContent,h:group[i].height,
    reachable:group[i].bottom<=innerHeight+1&&group[i].left>=-1&&group[i].right<=innerWidth+1&&
      b.contains(document.elementFromPoint(group[i].x+group[i].width/2,group[i].y+group[i].height/2))}));
  return {
    monster:node('.preparation-identity h1').textContent,
    alpha32:{width:(right-left)*sx,height:(bottom-top)*sy,foot:scene.bottom-box.y-bottom*sy,
      centerOffset:box.x+(left+right)*sx/2-innerWidth/2,top:box.y+top*sy-scene.y},
    panorama:scene.height,client:info.clientHeight,scroll:info.scrollHeight,controls,
    resourcesVisible:rect('.preparation-resources').bottom<=rect('.preparation-scroll').bottom+1,
    actionOffset:(group[0].left+group.at(-1).right-innerWidth)/2,
    documentHeight:document.documentElement.scrollHeight,documentWidth:document.documentElement.scrollWidth,
    guideOverflow:info.scrollWidth-info.clientWidth,canScroll:['auto','scroll'].includes(getComputedStyle(info).overflowY),
    example:node('.student-lesson').innerText.replaceAll('\n',' '),
  };
}

async function checkActions(page) {
  const checks={};
  for(const view of ['clear','shop','reward']){
    const selector=await page.evaluate(async view=>{
      const {bossReward,checked}=await import('/tests/helpers/shop-flow-state.js');
      const {renderStageClear,renderReward}=await import('/src/ui/progression.js');
      const {renderShop}=await import('/src/ui/shop.js');
      q.cleanup?.();
      const c=bossReward(1),s=c.getState();
      if(view==='shop'){s.config.shopFlowPolicy='BOSS_REWARD_FIRST_V1';c._state=s;}
      if(view!=='reward')checked(c,{type:'SKIP_REWARD',offerId:s.reward.offerId});
      const state=c.getState();
      if(state.status!==({clear:'STAGE_CLEAR',shop:'SHOP',reward:'REWARD'})[view])throw Error(state.status);
      q.saves=0;
      const handlers={onSaves(){q.saves++;},onDictionary(){},onLobby(){},onNext(){}};
      q.cleanup=({clear:renderStageClear,shop:renderShop,reward:renderReward})[view](q.root,state,handlers);
      return {clear:'.stage-clear-actions',shop:'.shop-footer',reward:'dialog[open] .dialog-footer'}[view];
    },view);
    const save=page.locator(selector+' .save-action'),forward=page.locator(selector+' button').last();
    await save.scrollIntoViewIfNeeded();
    const r=await save.boundingBox(),f=await forward.boundingBox();
    assert.equal(await save.textContent(),'저장하기');
    assert.ok(r.height>=44&&r.width>=44&&r.x>=-1&&r.y>=-1&&r.y+r.height<=page.viewportSize().height+1,JSON.stringify({view,r}));
    assert.ok(f.x>=-1&&f.x+f.width<=page.viewportSize().width+1&&
      (r.x+r.width<=f.x||r.y+r.height<=f.y),JSON.stringify({view,r,f}));
    if(view==='shop')assert.ok(f.x-r.x-r.width<=12&&Math.abs(f.y-r.y)<2);
    await save.click();
    assert.equal(await page.evaluate(()=>q.saves),1);
    checks[view]=[r.width,r.height];
  }
  return checks;
}

try {
  for(const [width,height,stage,index,id] of cases){
    const phone=['phone','small','landscape'].includes(id),desktop=['normal','audit','boss','final'].includes(id);
    const page=await browser.newPage({viewport:{width,height},hasTouch:!desktop&&id!=='reflow',isMobile:phone});
    page.setDefaultTimeout(9000);
    page.on('pageerror',e=>result.errors.push(e.message));
    try {
      await page.goto(base+'?debug=1#lobby');
      await page.locator('#start-run').waitFor();
      await page.evaluate(mountCombatQA);
      const introOffset=await page.evaluate(async()=>{
        const {renderBetween,renderIntro}=await import('/src/ui/progression.js');
        q.view.cleanup();
        const state=q.c.getState();state.status='STAGE_INTRO';state.combat=null;
        const clean=renderIntro(q.root,state,{onStart(){},onSaves(){}});
        const r=document.querySelector('.intro-footer button.primary').getBoundingClientRect();
        clean();q.preview=renderBetween;q.state=state;
        return r.x+r.width/2-innerWidth/2;
      });
      await page.evaluate(([stage,index])=>{
        const first=index===0;
        q.state.status=first?'STAGE_INTRO':'BETWEEN_BATTLES';
        q.state.progress.stageId=stage;q.state.progress.roundIndex=Math.max(0,index-1);
        q.input=JSON.stringify(q.state);
        q.cleanup=q.preview(q.root,q.state,{encounterIndex:index,first,onBack:first?()=>{}:null,onSaves(){},onNext(){},onDictionary(){},onLobby(){}});
      },[stage,index]);
      await page.waitForFunction(()=>['.preparation-scene','.monster-preview-image'].every(s=>document.querySelector(s)?.dataset.ready==='true'));
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));});
      const row={id,width,height,introOffset,...await page.evaluate(measure)};
      result.cases.push(row);
      const original=previous?.cases.find(c=>c.id===id);
      if(original)row.bodyRatio=row.alpha32.height/original.alpha32.height;
      if(['audit','boss','tablet','small'].includes(id))await page.screenshot({path:out+'/prep-'+id+'-'+mode+'.jpg',quality:87});
      if(!before){
        assert.equal(await page.evaluate(()=>q.input===JSON.stringify(q.state)),true);
        assert.ok(row.documentHeight<=height+1&&row.documentWidth<=width+1&&row.guideOverflow<=1);
        assert.ok(row.controls.every(c=>c.reachable&&c.h>=44));
        assert.equal(row.controls.at(-2).name,stage==='stage.01'&&index===0?'불러오기':'저장하기');
        assert.ok(row.alpha32.top>=-1&&row.alpha32.foot>=-1&&row.alpha32.width<=width);
        assert.ok(row.alpha32.height>0&&row.client>=72);
        if(desktop||id==='tablet'){
          assert.ok(row.resourcesVisible&&row.scroll<=row.client+2);
          assert.ok(Math.abs(row.actionOffset)<=8&&Math.abs(row.introOffset)<=8);
          if(original){
            assert.ok(row.bodyRatio>=.895&&row.bodyRatio<=1.001);
            assert.ok(Math.abs(row.alpha32.foot-original.alpha32.foot)<=2);
            assert.ok(Math.abs(row.alpha32.centerOffset-original.alpha32.centerOffset)<=2);
          }
        }
        if(row.scroll>row.client+2){
          assert.ok(row.canScroll);
          await page.locator('.preparation-scroll').evaluate(n=>n.scrollTop=n.scrollHeight);
          assert.ok(await page.evaluate(()=>document.querySelector('.preparation-resources').getBoundingClientRect().bottom<=document.querySelector('.preparation-scroll').getBoundingClientRect().bottom+1));
        }
        if(['normal','small','landscape'].includes(id))row.saveTargets=await checkActions(page);
      }
    } catch(e){result.errors.push(id+' '+e.message);console.error(id,e.message);}
    finally {await page.close();}
  }
} finally {
  await browser.close();
  await fs.writeFile(out+'/prep-'+mode+'.json',JSON.stringify(result,(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v,2)+'\n');
}
console.table(result.cases.map(r=>[r.id,r.monster,r.client,r.scroll,r.documentHeight,Math.round(r.alpha32.height),r.bodyRatio?.toFixed(3),Math.round(r.introOffset),Math.round(r.actionOffset)]));
assert.deepEqual(result.errors,[]);
