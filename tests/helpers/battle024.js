import {mountCombatQA} from './combat-ui-browser.js';
export const base=process.env.SB_BASE_URL||'http://127.0.0.1:5173/';
export async function boot(p){
 await p.goto(base);await p.locator('#start-run').waitFor();
 await p.evaluate(mountCombatQA);
 await p.evaluate(async()=>{
  const {monsterViewFor}=await import('/src/ui/monsterArt.js');
  q.art=()=>monsterViewFor(document.querySelector('.enemy-avatar')).visibleRect();
  q.assign=({stage=2,round=stage===2?1:0,count=6,board=0,words,comma=stage>=4,slots=stage===4?4:2}={})=>{
   q.reset();const s=q.c.getState();
   s.progress={stageId:stage===11?'stage.final':'stage.'+String(stage).padStart(2,'0'),roundIndex:round,
    battleNumber:[0,1,4,8,13,18,23,28,33,38,43,48][stage]+round,contentBoundary:null};
   s.combat=null;
   q.c._beginBattle(s);
   const hand=words|| (stage===4?['purpose','honest','have','dream','be','solution']:['hard','i','game','be','go','a']);
   const defs=[...hand,'information','remember','you','they','operation.nounSearch','necessary','and','take'];
   const card=(key,id,level=0)=>{
    s.activeCardIds.push(id);s.cardInstances[id]={instanceId:id,cardDefId:'card.'+key,polishLevel:level,specialEffectId:null};return id;
   };
   s.combat.handIds=Array.from({length:count},(_,i)=>card(defs[i%defs.length],'hand.'+i,i===7?3:0));
   const phrase=['i','be','go','to','the','park','and','you','will','read','a','book'];
   s.combat.sentenceSlots=Array.from({length:board},(_,i)=>({cardInstanceId:card(phrase[i%phrase.length],'board.'+i),selection:['form.i.subject','form.be.am','form.go.ing'][i%12]??null}));
   s.runes.instances=Object.fromEntries((slots===4?['discards','handSize','svoo','longSentence']:['discards','svoo']).slice(0,slots).map((key,i)=>['qa.'+key,{instanceId:'qa.'+key,runeId:'rune.'+key,level:i===0&&stage===4?2:1}]));
   s.runes.orderedInstanceIds=Object.keys(s.runes.instances);s.runes.slotLimit=Math.max(3,slots);
   s.combat.exchangesRemaining=stage===4?6:5;s.combat.rulesSnapshot.handLimit=Math.max(count,stage===4?12:10);
   s.combat.commaUnlocked=comma;s.economy.gold=stage===4?60:11;
   q.c._state=s;q.show();
  };
 });
}
export async function scene(p,options){
 await p.evaluate(o=>q.assign(o),options);
 await p.waitForFunction(()=>document.querySelector('.monster-image[data-ready=true]')&&q.art()?.height>1);
 await settle(p);
}
export async function settle(p){await p.evaluate(async()=>{await document.fonts.ready;await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done))));});}
export function measure(){
 const one=s=>document.querySelector(s),rect=s=>one(s)?.getBoundingClientRect(),font=s=>parseFloat(getComputedStyle(one(s)).fontSize);
 const box=s=>{const r=rect(s);return r?[r.x,r.y,r.width,r.height].map(round):null;};
 const round=v=>Math.round(v*10)/10;
 const hh=rect('.hand-section'),mid=rect('.sentence-area'),top=rect('.enemy-area'),head=rect('.game-header'),hand='.hand-cards>.word-card:not([hidden])';
 const card=rect(hand),rail=rect('.hand-page-row'),art=q.art(),width=innerWidth;
 const total=top.height+head.height+mid.height+hh.height;
 const hiddenWords=[...document.querySelectorAll('.hand-cards .word-card:not([hidden]) .card-word,.combat-sentence .card-word')].filter(word=>{
  const r=word.getBoundingClientRect(),body=word.closest('.card-body').getBoundingClientRect();
  return r.left<body.left-1||r.right>body.right+1;
 }).map(w=>w.textContent);
 return {hiddenWords,width,height:innerHeight,touch:navigator.maxTouchPoints,layout:document.documentElement.dataset.handheld==='true'?'phone':document.documentElement.dataset.portable==='true'?'touch':'wide',
 stage:document.body.dataset.stageTheme,name:one('.enemy-info h2')?.innerText,
 portions:[top.height+head.height,mid.height,hh.height].map(v=>round(v*100/total)),
 size:card&&[round(card.width),round(card.height),+(card.height/card.width).toFixed(3)],row:card&&[card.top-rail.top,rail.bottom-card.bottom].map(round),
 gap:card&&round(hh.bottom-card.bottom-parseFloat(getComputedStyle(one('.hand-section')).borderBottomWidth)),
 capacity:+one('.hand-cards').dataset.pageSize,visible:document.querySelectorAll(hand).length,
 word:card&&font(hand+' .card-word'),check:box(hand+' .card-select'),action:box('#attack-submit'),form:box('.combat-sentence .form-button'),board:box('.combat-sentence .word-card'),zone:box('.combat-sentence'),
 panel:[box('.enemy-tactics'),box('.enemy-info')],body:[art.left,art.top,art.width,art.height].map(round),
 silhouette:round(100*art.height/top.height),runes:box('.rune-panel'),hand:box('.hand-section'),header:box('.game-header'),
 overflow:['.status-panel','.rune-panel','.hand-section','.combat-sentence','#app'].map(s=>{const e=one(s);return e.scrollHeight-e.clientHeight})};
}
