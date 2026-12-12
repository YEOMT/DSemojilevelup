/** Assigned stage / registered cards; the controller calculates all five attacks. */
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const out=process.env.SB_GOLEM_OUT??'.local-validation/v021/golem';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],sizes=[],attacks=[];
async function mount(width,height){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1200});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.SB_BASE_URL??'http://127.0.0.1:5161/')+'?debug=1#lobby');
  await page.locator('#start-run').waitFor();
  await page.evaluate(mountCombatQA);
  await page.evaluate(async()=>{
    const {monsterViewFor}=await import('/src/ui/monsterArt.js'),s=q.c.getState();
    s.progress={stageId:'stage.03',roundIndex:4,battleNumber:12,contentBoundary:null};
    s.combat=null;s.milestoneIds=['STAGE1_CLEAR','STAGE2_CLEAR'];
    s.eligibility.runOwnUnlocks=['pack.svoo','rune.svoo','pack.time.past','pack.time.progressive','pack.time.perfect','pack.time.futureWill'];
    q.c._beginBattle(s);q.c._state=s;q.show();
    q.monster=()=>monsterViewFor(q.root.querySelector('.enemy-avatar'));
    q.clock=()=>{
      const clock=q.root.querySelector('.golem-clock');
      if(!clock)return null;
      const sprite=[...q.root.querySelectorAll('.monster-image')].find(n=>n.style.visibility==='visible');
      const a=sprite.getBoundingClientRect(),b=clock.getBoundingClientRect(),point=q.monster().impactPoint();
      return {phase:clock.dataset.phase,src:sprite.dataset.sourceFile,
        x:Math.round((point.x-a.x)*1312/a.width),y:Math.round((point.y-a.y)*1199/a.height),
        d:Math.round(b.width*1312/a.width),size:b.width,
        sweep:getComputedStyle(clock.querySelector('.golem-sweep')).animationDuration,
        bursts:[...clock.querySelectorAll('.golem-burst')].map(n=>n.dataset.bossAsset),
        generic:q.root.querySelectorAll('.combat-impact-core,.combat-impact-shield').length};
    };
  });
  await page.locator('.golem-clock').waitFor();
  await page.evaluate(()=>Promise.all([...document.querySelectorAll('.golem-clock img,.monster-image')].map(n=>n.decode())));
  return page;
}
try{
  let page;
  for(const [width,height] of [[1024,768],[390,690],[320,480],[844,390],[844,310],[1280,720]]){
    await page?.close();
    page=await mount(width,height);
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.handheld==='true'),width<1000);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
    const clock=await page.evaluate(()=>{
      const sprite=[...q.root.querySelectorAll('.monster-image')].find(n=>n.style.visibility==='visible');
      const a=sprite.getBoundingClientRect(),b=document.querySelector('.enemy-area > .golem-phases')?.getBoundingClientRect();
      if(b&&b.left<a.right+4)throw Error('Phase text obscured by the monster');
      if(!b){
        const list=q.root.querySelector('.enemy-mechanics'),guide=q.root.querySelector('.battle-target-guide');
        const m=list.getBoundingClientRect(),g=guide.getBoundingClientRect();
        if(!m.height||m.bottom>g.top+1||getComputedStyle(list).overflowY!=='auto')
          throw Error('Core list not independently scrollable: '+JSON.stringify({m,g}));
      }
      return q.clock();
    });
    assert.deepEqual([clock.x,clock.y,clock.d,clock.sweep],[434,447,236,'4.6s']);
    sizes.push({width,height,clock});
    await page.screenshot({path:out+'/past-'+width+'x'+height+'.png'});
  }
  for(const [text,phase,breaks,killed,speed] of [
    ['I see you.','PAST',false,false,2],['I ran.','PAST',false,false,1.5],
    ['I played games and you played games.','PAST',true,false,1],
    ['I play games and you play games.','PRESENT',true,false,2],
    ['I will play games and you will play games.','FUTURE',true,true,2],
  ]){
    const row=await page.evaluate(async({text,speed})=>{
      const ids=q.f.assignSentence(q.c,text),s=q.c.getState();
      if(text.includes(' and '))for(const id of ids)s.cardInstances[id].polishLevel=3;
      q.c._state=s;
      const r=q.f.checked(q.c,{type:'SUBMIT'}).resolution;
      q.show(true,s);q.view.beginPresentation();
      const a=q.p.createDOMPresentation(q.view.element),impact=a.impact,lunge=a.lunge;
      const result={text,phase:r.phaseId,loss:r.actualHpLoss,breaks:r.phaseBreak,excess:r.phaseExcess,killed:r.killed};
      a.lunge=data=>{lunge(data);result.before=q.clock();};
      a.impact=data=>{
        impact(data);result.hit=q.clock();
        const body=document.querySelector('.core-attack-body');
        if(body){
          const r=body.getBoundingClientRect(),css=getComputedStyle(body),m=new DOMMatrix(css.transform);
          const [x,y]=css.transformOrigin.split(' ').map(parseFloat),target=q.monster().impactPoint();
          result.landingError=Math.hypot(r.left+x*m.a-target.x,r.top+y*m.d-target.y);
        }
        q.monster().impact(r); // A duplicate must not replay the hit or create a second burst.
        result.duplicate=q.clock();
      };
      result.play=await q.p.playAttack(r,a,{speed});
      result.after=q.clock();
      if(text==='I ran.'){
        // Static and cancellation probes replay the same receipt on fresh views only.
        result.static=[];
        for(const setting of [{effectsOff:true},{reducedMotion:true},{}]){
          q.show(true,s);
          const deadline=performance.now()+5000;
          while(!q.root.querySelector('.golem-clock')||q.root.querySelector('.monster-image:not([data-ready=true])')){
            if(performance.now()>deadline)throw Error('Golem sprites did not decode after remount');
            await new Promise(resolve=>requestAnimationFrame(resolve));
          }
          const view=q.monster();view.begin(setting,r);
          view.impact({...r,coordinated:true,staticMotion:!!(setting.effectsOff||setting.reducedMotion)});
          const sweep=getComputedStyle(q.root.querySelector('.golem-sweep')).display;
          const during=q.clock();
          view.reset(false,r.bossStateAfter);
          result.static.push([sweep,during.phase,during.bursts.length,q.clock().bursts.length]);
        }
      }
      q.f.checked(q.c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
      return result;
    },{text,speed});
    attacks.push(row);
    assert.equal(row.play.status,'FINISHED',JSON.stringify(row));
    assert.deepEqual([row.before.phase,row.phase,row.breaks,row.killed],[phase,phase,breaks,killed]);
    assert.equal(row.loss>0,text!=='I see you.');
    assert.equal(row.excess>0,breaks);
    assert.deepEqual(row.hit.bursts,breaks?['core_hit','core_break']:row.loss?['core_hit']:[]);
    assert.deepEqual(row.duplicate,row.hit);
    if(row.loss)assert.ok(row.landingError<1,JSON.stringify(row));
    if(row.static){
      assert.deepEqual(row.static.slice(0,2),[['none','PAST',0,0],['none','PAST',0,0]]);
      assert.deepEqual(row.static[2].slice(1),['PAST',1,0]);
    }
    assert.equal(row.hit.generic,0);
    const target=phase==='PAST'?(row.loss?[470,418,236]:[434,447,236]):phase==='PRESENT'?[609,373,286]:[758,439,246];
    assert.deepEqual([row.hit.x,row.hit.y,row.hit.d],target);
    assert.equal(row.after?.phase,breaks?{PAST:'PRESENT',PRESENT:'FUTURE'}[phase]:phase);
    assert.equal(row.after?.bursts.length??0,0);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS #12',sizes.map(s=>s.clock.size.toFixed(1)),attacks.map(r=>[r.phase,r.loss,r.breaks]));
}finally{
  await fs.writeFile(out+'/report.json',JSON.stringify({sizes,attacks,errors},null,2));
  await browser.close();
}
