/** Synthetic renderer boundary cases on the real combat layout. No score or HP writes. */
import {mkdir} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5784/';
const out=process.env.SB_FIT_OUT??'.local-validation/v0230/fit';
await mkdir(out,{recursive:true});
const errors=[];
try{
 for(const [width,height,speed] of [[1366,768,1],[1280,720,1],[1024,768,1],[390,690,1.5],[844,310,2],[320,480,1]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<=1024,hasTouch:width<=1024});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+'?debug=1#lobby');await page.locator('#start-run').waitFor();await page.evaluate(mountCombatQA);
  const {peaks,bounds}=await page.evaluate(async speed=>{
   const {createScoreOverlay,scoreOverlayGeometry}=await import('/src/ui/scoreOverlay.js');
   const {createScoreEffects}=await import('/src/ui/scoreEffects.js');
   const {buildScoreCrescendoPlan}=await import('/src/engine/scoreCrescendo.js');
   const {scoreFeedbackLabel}=await import('/src/engine/scoreFeedback.js');
   q.f.assignSentence(q.c,'I have read books and you have read books.');
   const state=q.c.getState(),rune={instanceId:'fit',runeId:'rune.svo',level:3};
   state.runes={...state.runes,orderedInstanceIds:['fit'],instances:{fit:rune}};
   q.show(true,state);q.view.beginPresentation();
   await document.fonts.ready;
   await Promise.all([...q.root.querySelectorAll('img')].map(img=>img.decode()));
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const root=q.view.element,overlay=createScoreOverlay(root),fx=createScoreEffects(root,()=>({score:overlay.number,label:overlay.label}));
   const rect=node=>node.getBoundingClientRect();
   const layout=()=>JSON.stringify([...root.querySelectorAll('.combat-actions button,#clear-sentence,.word-card,.combat-sentence,.enemy-avatar,.rune-panel')].map(rect));
   const clear=root.querySelector('#clear-sentence'),initialVisibility=getComputedStyle(clear).visibility;
   const before=layout(),bodyWidth=document.documentElement.scrollWidth;
   const scoreTimeline=[99,100,999,1000,1500,2000,3000,123456789012344,10000,5000].map((after,i)=>{
    const num=after%2?3:2;
    return {eventId:'fit.'+i,sourceType:'RUNE',sourceId:'rune.svo',runeLevel:3,runeRarity:'RARE',operation:'MULTIPLY',
     before:after/num,after,operand:{num,den:1},labelKo:i===7?'주절과 연결된 문장에 적용된 긴 한글 보너스 설명':'3형식 문장'};
   });
   const plan=buildScoreCrescendoPlan({scoreTimeline});
   const blocked=root.querySelectorAll('.combat-sentence .word-card,.rune-art,.rune-panel,.enemy-info,.battle-target-guide,.boss-status');
   const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
   const check=(ok,message)=>{if(!ok)throw Error(overlay.number.textContent+' '+message);};
   const checkFrame=()=>{
    const {number,label}=overlay;
    const g=scoreOverlayGeometry(root),n=rect(number),l=rect(label);
    for(const r of [n,l]){
     check(r.top>=g.top-.5&&r.bottom<=g.bottom+.5&&r.left>=g.left-.5&&r.right<=g.right+.5,JSON.stringify({r,g}));
     for(const node of blocked)if(getComputedStyle(node).visibility!=='hidden'&&rect(node).width)check(!overlaps(r,rect(node)),node.className+' '+JSON.stringify({r,other:rect(node)}));
    }
    check(n.bottom<=l.top&&label.scrollWidth<=label.clientWidth+1,'label fit');
    if(overlaps(n,rect(clear)))check(getComputedStyle(clear).visibility==='hidden','recall button showing behind score');
    else if(document.documentElement.dataset.handheld==='true')check(getComputedStyle(clear).visibility===initialVisibility,'mobile recall button');
    check(layout()===before&&bodyWidth===document.documentElement.scrollWidth,'layout movement');
   };
   const peaks=[];
   for(const entry of plan){
    // Each independent boundary crossing starts with fresh threshold history.
    const options={speed,replaySessionId:'fit.'+entry.eventIndex};
    overlay.begin('fit',options);fx.begin(options);
    const {number,label}=overlay;
    const event=scoreTimeline[entry.eventIndex],detail=scoreFeedbackLabel(event);
    const cue={...entry,...options,actualDurationMs:entry.baseDurationMs/speed};
    overlay.score(event,cue,detail);fx.score(event,cue.bonusOrdinal,cue);
    check(number.parentElement.dataset.value===String(event.after)&&label.textContent===detail&&label.querySelector('b')?.textContent==='×'+event.operand.num,'committed value/operand');
    const [a,...extra]=number.getAnimations();
    check(a&&extra.length===0&&!label.getAnimations().length&&getComputedStyle(number).scale==='none','multiple transforms');
    const duration=a.effect.getTiming().duration;
    check(Math.abs(duration-cue.actualDurationMs*.6)<.01,'speed');
    a.pause();a.currentTime=duration;checkFrame();const resting=rect(number).width;
    a.currentTime=duration*.38;checkFrame();
    const peak=rect(number).width/resting;
    check(peak>=1&&peak<=1.1801,'peak '+peak);
    peaks.push(+peak.toFixed(4));
    await new Promise(resolve=>setTimeout(()=>requestAnimationFrame(resolve),180));
    check(number.textContent===String(event.after),'counter settled to exact committed value');
   }
   q.clean=()=>{fx.clear();overlay.clear();return layout()===before&&getComputedStyle(clear).visibility===initialVisibility;};
   const edges=node=>{const r=rect(node);return [r.left,r.top,r.right,r.bottom].map(v=>+v.toFixed(1));};
   return {peaks,bounds:{number:edges(overlay.number),label:edges(overlay.label),recall:edges(clear)}};
  },speed);
  if(width===1366)assert.ok(peaks.at(-1)>=1.1799,JSON.stringify(peaks));
  await page.screenshot({path:out+(width===320?'/peak.png':'/peak-'+width+'.png')});
  assert.equal(await page.evaluate(()=>q.clean()),true);
  assert.equal(await page.locator('.score-overlay,.combo-particle').count(),0);
  console.log('PASS',width,height,speed,JSON.stringify({peaks,bounds}));await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
