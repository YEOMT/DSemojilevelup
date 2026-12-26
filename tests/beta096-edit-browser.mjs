// Assigned battle layout only. All edits go through the regular pointer handlers
// and controller, with no network or leaderboard interaction.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {boot,settle,measure} from './helpers/battle024.js';

const out=process.env.BETA096_UI_DIR??'.local-validation/beta096/ui';
await mkdir(out,{recursive:true});
const rows=[];
// Optional extra checks reuse the same local page and run only after the
// original edit scene. This avoids another WebKit startup on slower devices.
const extra=process.argv.includes('--input097')?await import('./helpers/input097.js'):null;
const dimensions=[[320,568],[360,800],[390,844],[667,375],[844,390],[768,1024],[1024,768],[1366,768],[1920,1080]];
const engines=process.argv.includes('--chromium')?[chromium]:process.argv.includes('--webkit')?[webkit]:[chromium,webkit];
const center=b=>[b.x+b.width/2,b.y+b.height/2];
function overlap(a,b){
  if(!a||!b)return 0;
  return Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]))*
    Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]));
}

for(const engine of engines){
  const browser=await engine.launch();
  try{
    for(const touch of [true,false]){
      const group=dimensions.filter(([w])=>touch===(w<1366)&&(!process.env.BETA096_WIDTHS||process.env.BETA096_WIDTHS.split(',').includes(String(w))));
      if(!group.length)continue;
      const p=await browser.newPage({viewport:{width:group[0][0],height:group[0][1]},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
      p.setDefaultNavigationTimeout(180000);
      await p.routeWebSocket('**/*',()=>{});
      const errors=[];
      p.on('pageerror',e=>errors.push(String(e)));
      const cdp=touch&&engine===chromium?await p.context().newCDPSession(p):null;
      const press=loc=>touch?loc.tap():loc.click();
      const hand=p.locator('.hand-cards>.word-card:not([hidden])').first();
      const cards=p.locator('.combat-sentence .word-card');
      const ids=()=>p.evaluate(()=>q.c.getState().combat.sentenceSlots.map(s=>s.cardInstanceId));
      const runes=()=>p.evaluate(()=>q.c.getState().runes.orderedInstanceIds);
      async function drag(from,to){
        if(cdp){
          const send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
          await send('touchStart',...from);
          for(let i=1;i<=6;i++)await send('touchMove',...from.map((v,j)=>v+(to[j]-v)*i/6));
          // End at rest. A fling in Chromium can consume the following tap
          // before a click reaches the page, even when pointerup is unblocked.
          await p.waitForTimeout(180);
          await send('touchEnd');
        }else{
          await p.mouse.move(...from);await p.mouse.down();
          await p.mouse.move(...to,{steps:6});await p.mouse.up();
        }
        await settle(p);
      }
      await boot(p);
      if(extra)await p.evaluate(extra.mountInputScene);
      await p.evaluate(()=>{
        window.inputTrace=[];
        for(const type of ['pointerdown','pointerup','pointercancel','click','atlas:cancel-drag'])window.addEventListener(type,e=>{
          const row=[type,e.pointerType,e.pointerId,e.target.closest?.('button')?.className??e.target.className];
          inputTrace.push(row);
          if(inputTrace.length>16)inputTrace.shift();
          setTimeout(()=>row.push(e.defaultPrevented),0);
        },true);
      });
      for(const [width,height] of group){
        const tag=engine.name()+'-'+width;
        const shot=name=>p.screenshot({path:out+'/'+tag+'-'+name+'.png'});
        try{
          await p.setViewportSize({width,height});
          async function assigned(current){
            await p.evaluate(async current=>{
              const {harbor}=await import('/tests/helpers/harbor095.js');
              const {RunController}=await import('/src/game/runController.js');
              const {newProfile}=await import('/src/services/localStore.js');
              q.c=harbor({...q.f,RunController,newProfile,current});
              const s=q.c.getState();
              const hand=s.combat.drawIds.filter(id=>!s.cardInstances[id].cardDefId.startsWith('card.operation.')).slice(0,6);
              q.f.assignPiles(q.c,{hand,sentence:s.combat.sentenceSlots.slice(0,2)});
              q.show();
            },current);
            await p.waitForFunction(()=>document.querySelector('.monster-image[data-ready=true]')&&q.art()?.height>1);
            await settle(p);
            // Compare the same rendered pose. Three frames alone sample different
            // points of the entrance and the infinite breathing animation.
            await p.evaluate(async()=>{
              const avatar=document.querySelector('.enemy-avatar');
              await Promise.all(avatar.getAnimations().filter(a=>Number.isFinite(a.effect.getComputedTiming().endTime))
                .map(a=>a.finished));
              for(const a of avatar.querySelector('.monster-art-motion').getAnimations()){
                if(a.effect.getComputedTiming().iterations!==Infinity)continue;
                a.pause();
                a.currentTime=0;
              }
            });
            return p.evaluate(measure);
          }
          const legacy=await assigned(false);
          const geometry=await assigned(true);
          const covered=geometry.panel.map(panel=>overlap(panel,geometry.body));
          const oldCoverage=legacy.panel.map(panel=>overlap(panel,legacy.body));
          if(covered.some(Boolean))await shot('boss-panel');
          assert(covered.every((area,i)=>area<=oldCoverage[i]),tag+' boss '+JSON.stringify({oldCoverage,covered}));
          assert.equal(overlap(...geometry.panel),0,tag+' side panels');
          let previous=await ids();
          const original=await runes();
          await press(p.locator('.rune-info').first());
          await p.locator('.rune-reader').waitFor({timeout:6000});
          await press(p.locator('.rune-backward'));
          await p.waitForFunction(id=>q.c.getState().runes.orderedInstanceIds[1]===id,original[0]);
          await p.keyboard.press('Escape');
          await p.locator('.rune-reader').waitFor({state:'detached'});
          assert.deepEqual(await runes(),[...original].reverse());
          if(!touch){
            await p.locator('button.rune-toggle-number').first().click();
            const start=center(await p.locator('.rune-drag-handle').first().boundingBox());
            const target=await p.locator('[data-rune-index="1"]').boundingBox();
            await drag(start,[target.x+12,target.y+target.height*.8]);
            assert.deepEqual(await runes(),original);
          }
          const tapped=await hand.getAttribute('data-card-id');
          await press(hand.locator('.card-body'));
          await settle(p);
          previous.push(tapped);
          assert.deepEqual(await ids(),previous,tag+' click');
          for(const edge of ['first','middle','last']){
            const start=center(await hand.locator('.card-body').boundingBox());
            const added=await hand.getAttribute('data-card-id');
            const [a,b,z]=await Promise.all([cards.first().boundingBox(),cards.nth(1).boundingBox(),cards.last().boundingBox()]);
            const position=edge==='first'?0:edge==='middle'?1:previous.length;
            const point=edge==='first'?[a.x+2,a.y+a.height*.35]:
              edge==='middle'?[(a.x+a.width+b.x)/2,a.y+a.height*.35]:[z.x+z.width-2,z.y+z.height*.35];
            await drag(start,point);
            previous.splice(position,0,added);
            assert.deepEqual(await ids(),previous,tag+' '+edge);
          }
          assert.equal(await p.locator('.drag-ghost,.drop-before,.drop-after').count(),0);
          await press(p.locator('.rune-info').first());
          await p.locator('.rune-reader').waitFor({timeout:6000});
          await p.keyboard.press('Escape');
          await p.locator('.rune-reader').waitFor({state:'detached'});
          assert.deepEqual(errors,[]);
          if(width===390||width===1366)await shot('edits');
          const input097=extra?await extra.checkInput(p,touch,width):undefined;
          assert.deepEqual(errors,[]);
          rows.push({tag,width,height,oldCoverage,covered,drag:cdp?'touch':'mouse',press:touch?'tap':'click',insertions:3,runes:true,input097});
          console.log(tag,'edits OK, 095 / 096 panel intersection (px²)',oldCoverage,covered);
        }catch(error){
          await shot('edits-failure').catch(()=>{});
          console.error(tag,errors,error.message,await p.evaluate(()=>inputTrace));
          throw error;
        }
      }
      await p.close();
    }
  }finally{await browser.close();}
}
await writeFile(out+'/edits-'+engines.map(e=>e.name()).join('-')+'.json',JSON.stringify(rows,null,2));
