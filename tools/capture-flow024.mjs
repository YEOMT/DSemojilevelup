/** Local review media. Run node tools/capture-flow024.mjs before|after A B C or after matrix.
 * Add --sfx to record just the effect bus, without video capture overhead.
 * SB_BASE_SOURCE points at the original checkout (src, shared, tests, spec, index.html).
 * Both use the same assets. All input and recording hooks live only in the Playwright page. */
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {setup,record,captureFrames,mux} from './capture-crescendo023.mjs';

function observe(){
  window.arrangeAttack=(c,{scene},assign)=>{
    const sky=scene==='sky',s=c.getState();
    s.progress=sky?{stageId:'stage.04',battleNumber:17,roundIndex:4,contentBoundary:null}
                  :{stageId:'stage.02',battleNumber:5,roundIndex:1,contentBoundary:null};
    s.eligibility.runOwnUnlocks.push('pack.svoo');
    if(sky){
      s.eligibility.runOwnUnlocks.push('pack.clauseLink','pack.time.perfect');
      s.runes.slotLimit=4;
      for(const runeId of ['rune.svo','rune.polished','rune.perfectSentence','rune.clauseLink']){
        const instanceId='qa.'+runeId;
        s.runes.orderedInstanceIds.push(instanceId);
        s.runes.instances[instanceId]={instanceId,runeId,level:2};
      }
    }
    c._beginBattle(s);c._state=s;
    const ids=assign(c,sky?'I have read books and you have read books.':scene==='one'?'Run.':scene==='going'?'I am going.':'I go.');
    const t=c.getState();
    if(sky)ids.slice(0,3).forEach((id,i)=>t.cardInstances[id].polishLevel=3-i);
    const hand=sky?['purpose','honest','have','dream','be','solution']:['hard','game','a',...(scene==='going'?[]:['be'])];
    t.combat.handIds=hand.map(word=>{
      const id='held.'+word;
      t.activeCardIds.push(id);t.cardInstances[id]={instanceId:id,cardDefId:'card.'+word,polishLevel:0,specialEffectId:null};
      return id;
    });
    c._state=t;
  };
  const q=s=>document.querySelector(s),measure=n=>{
    if(!n)return null;
    const r=n.getBoundingClientRect();
    return [r.x+r.width/2,r.y+r.height/2,r.width,r.height,+getComputedStyle(n).opacity].map(v=>+v.toFixed(2));
  };
  window.rhythmProbe=({plan,row,trace:t,ms,args})=>{
    if(plan){
      t.epoch=Date.now()-ms();
      t.effective=plan.map(s=>[s.kind,s.duration,s.event?.phase]);
      t.samples=[];
      t.board=measure(q('.combat-sentence'));
      const actor=q('.monster-impact-motion'),viewport=window.visualViewport;
      t.geometry={scale:viewport?.scale,dpr:devicePixelRatio,scroll:q('.combat-sentence').scrollTop,
        images:[...actor.querySelectorAll('img')].map(img=>[img.complete,img.naturalWidth,img.naturalHeight])};
      const sample=()=>{
        const body=q('.core-attack-body'),orb=q('.attack-core'),reaction=q('.monster-impact-motion');
        const phase=q('.responsive-battle')?.dataset.corePhase;
        if(phase&&['CHARGE','LUNGE','IMPACT','RECOIL'].includes(phase)){
          if(body&&!t.layer){
            const style=getComputedStyle(body.parentNode);
            t.layer=[style.position,style.zIndex,style.overflow,style.opacity,getComputedStyle(body).transformOrigin];
          }
          t.samples.push({phase,at:ms(),sameView:actor===reaction,orb:measure(orb),card:measure(body?.firstElementChild),
            number:measure(q('.score-overlay-number')),pose:measure(reaction),particles:document.querySelectorAll('.combat-impact-particle,.combat-impact-ember').length});
        }
        if(!t.timings.complete)requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    }else if(row.step==='onScore')row.phase=args[0].phase;
    else if(row.step==='flyRune')Object.assign(row,{delay:args[1].delay,travel:args[1].duration});
  };
}

const sfxOnly=process.argv.includes('--sfx');
const [build,...requested]=process.argv.slice(2).filter(x=>x!=='--sfx');
assert.ok(['before','after'].includes(build));
const dir='.local-validation/v024/av',out=dir+'/'+build+(sfxOnly?'-sfx':''),port=5798;
const server=await createServer({configFile:false,root:path.resolve(build==='before'?(process.env.SB_BASE_SOURCE||dir+'/main'):'.'),
  publicDir:path.resolve('public'),envDir:false,envPrefix:'QA_LOCAL_ONLY_',cacheDir:path.resolve(dir,'cache-'+build),
  server:{fs:{allow:[process.cwd()]},watch:null,hmr:false,port,strictPort:true,host:'127.0.0.1'}});
const browser=await chromium.launch();
const scenes={A:[2048,1243,'port',1],B:[1796,1005,'sky',1,true],C:[2048,1280,'going',2],one:[1366,768,'one',2]};
for(const [width,height] of [[1366,768],[1180,820],[820,1180],[844,390],[390,844]]){
  for(const speed of [1,1.5,2])for(const scene of ['port','sky'])scenes[[width,scene,speed].join('-')]=[width,height,scene,speed,width<1300];
}
const all=Object.keys(scenes).filter(k=>!requested.length||requested.includes(k)||requested.includes('matrix')&&k.includes('-'));
assert.ok(all.length);
async function capture(key){
  const [width,height,scene,speed,touch=false]=scenes[key],file=out+'/'+key;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:width<1200,serviceWorkers:'block'});
  try{
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:'+port?r.continue():r.abort());
    await p.goto('http://127.0.0.1:'+port+'/?debug=1#lobby');
    await p.locator('#start-run').waitFor({timeout:60000});
    await p.locator('#player-name').click();
    await p.evaluate(observe);
    await p.evaluate(setup,{arrange:true,scene,speed});
    await p.waitForFunction(()=>audio.bgmStatus==='PLAYING');
    // Lower encoder cost on busy review hosts without changing CSS px, time
    // scale, submitted cards, animation settings or the gameplay watchdog.
    const clip=process.env.SB_LIGHT_CAPTURE?{quality:78,maxWidth:960,maxHeight:720}:{quality:85,maxWidth:1280,maxHeight:1000};
    const stop=sfxOnly?null:await captureFrames(p,clip);
    const zero=await p.evaluate(record,{sfxOnly});
    await p.waitForTimeout(360);
    await p.locator('#attack-submit')[touch?'tap':'click']();
    await p.waitForFunction(()=>trace.error||trace.timings.ready,null,{timeout:45000});
    await p.waitForTimeout(400);
    const sound=await p.evaluate(()=>finishRecording()),frames=stop?await stop():[];
    const t=await p.evaluate(()=>trace);
    t.remaining=await p.locator('.attack-overlay,.attack-projectile,.combat-impact-stage,.score-overlay').count();
    t.clip=clip;
    t.startMs=t.epoch-zero;
    t.captureTimes=frames.map(([at])=>Math.round(at-t.epoch));
    await writeFile(file+'.json',JSON.stringify(t));
    console.log(key,t.status,t.result.finalPower,t.result.actualHpLoss,t.result.status,t.frames,t.media,t.error,errors);
    assert.deepEqual(errors,[]);assert.ok(!t.error,t.error);assert.equal(t.status,'FINISHED');assert.equal(t.result.attacks,1);
    assert.equal(t.result.status,scene==='sky'?'REWARD':'BATTLE');
    assert.ok(t.media.peak>0&&t.media.seconds>t.timings.complete/1000);
    const scores=t.rows.filter(r=>r.step==='onScore');
    assert.equal(scores.length,t.effective.filter(s=>s[0]==='SCORE').length);
    for(const r of scores)assert.equal(r.value,r.after);
    if(sfxOnly){
      await writeFile(file+'.webm',Buffer.from(sound,'base64'));
      return;
    }
    const core=t.samples.filter(s=>s.phase==='CHARGE'&&s.orb?.[4]>.8);
    const shots={core:core.at(-1),flight:t.samples.filter(s=>s.phase==='LUNGE').at(-2),
      impact:t.rows.find(r=>r.step==='impact'),fade:t.samples.filter(r=>r.phase==='RECOIL').at(-3)};
    for(const [name,s] of Object.entries(shots)){
      if(!s)continue;
      const index=t.captureTimes.reduce((i,x,j)=>Math.abs(x-s.at)<Math.abs(t.captureTimes[i]-s.at)?j:i,0);
      await writeFile(file+'-'+name+'.jpg',frames[index][1]);
    }
    await mux(frames,sound,zero,t.media.seconds,file+'.webm',out);
    assert.equal(t.remaining,0);assert.ok(t.samples.every(s=>s.sameView));
    assert.equal(t.rows.filter(r=>r.cue==='playImpact'&&r.scheduled?.length).length,1);
    const runes=scores.filter(r=>r.source?.startsWith('rune.'));
    assert.ok(runes.every(r=>r.cue==='playScoreCue'&&r.scheduled?.length));
    if(build==='after'){
      assert.ok(core.length>0,'visible condensation frame');
      assert.ok(core.every(s=>Math.hypot(s.orb[0]-t.board[0],s.orb[1]-t.board[1])<1),'visible board center');
    }
  }finally{await p.close()}
}
try{
  await mkdir(out,{recursive:true});await server.listen();
  for(const key of all){
    try{await capture(key);}
    catch(error){console.error(key,error);process.exitCode=1;}
  }
}finally{await browser.close();await server.close()}
