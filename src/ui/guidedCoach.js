import {audio} from '../services/audio.js';
import {el,button,confirmDialog,modal} from './dom.js';
import {isGuided,isCombatFirst,tutorialCardId as id,tutorialCommand,tutorialPanel} from '../game/guidedTutorial.js';
export const GUIDED_TEXT={
 1:'두 문장을 만들어 공격을 연습하세요.',2:'be 카드를 누르세요.',3:'happy를 be 뒤에 놓으세요.',
 4:'조합대의 happy를 눌러 손패로 돌려보내세요.',5:'happy를 다시 올리세요.',6:'주어로 쓸 카드를 새로 받으세요.',
 7:'주어가 필요합니다. run 아래의 체크 상자를 누르세요.',8:'‘1장 버리기’를 눌러 새 카드를 받으세요.',
 9:'I를 조합대에 올리세요.',10:'I를 맨 앞으로 옮기세요.',11:'이번에는 일부러 be의 형태를 바꾸지 않고 공격하세요.',
 13:'주어가 I일 때는 be동사 am을 사용합니다.',
 14:'버린 카드 더미를 열고 닫으세요.',15:'사전에서 단어를 확인하세요.',16:'뽑을 카드 더미를 열고 닫으세요.',
 17:'사전에서 단어 뜻을 살펴본 뒤 닫으세요.',18:'룬은 장착하면 힘을 더합니다.',19:'첫 공격 뒤 새 카드 세 장을 받았습니다.',
 20:'he, very, fast를 차례로 올리세요.',21:'‘턴 넘기기’를 눌러 카드를 더 받으세요. 조합대의 카드는 그대로 남습니다.',
 22:'run을 he 뒤에 넣으세요.',23:'run의 형태 버튼을 누르세요.',24:'주어 He에 맞게 runs를 고르세요.',25:'‘공격’을 누르세요.',
 26:'사용한 카드의 점수를 더합니다.',27:'완전한 문장 보너스를 받습니다.',28:'문형과 수식 보너스를 더한 위력으로 공격합니다.',
 29:'He runs very fast.',30:'남은 턴만큼 추가 골드를 받습니다.',31:'연습을 마쳤습니다. 다음 전투부터 내 덱으로 도전하세요.'
};
function correction(){
 return el('p',{},GUIDED_TEXT[13],' I ',el('b',{class:'guided-am',text:'am'}),' happy.');
}
const card=(i,part='.card-body')=>`[data-card-id="${id(i)}"] ${part}`;
export function targetSelector(run){const s=run.tutorialSession.step;return({1:'.enemy-hp',2:card(0),3:card(1),4:card(1),5:card(1),6:'.hand-cards',7:card(2,'.card-select'),8:'#discard-selected',9:card(6),10:card(6),11:'#attack-submit',13:'.enemy-hp',14:'.pile-discard',15:'[data-overlay=dictionary]' ,16:'.pile-button',17:'[data-overlay=dictionary]',18:'.rune-panel',19:'.turn-count',20:card([7,8,9][run.combat.sentenceSlots.length]??9),21:'.prepare-button',22:card(10),23:card(10,'.form-button'),24:card(10,'.form-button'),25:'#attack-submit',30:'.turn-count',31:'.enemy-hp'})[s]??'.score-stage';}
/** Position against live DOM geometry; listeners belong to this one rendered cue. */
function placeCoach(root,bubble,selector,destination=null){
 const ring=el('div',{class:'guided-spotlight','aria-hidden':'true'}),arrow=el('div',{class:'guided-arrow','aria-hidden':'true',text:'➜'});root.append(ring,arrow);
 const drop=destination?el('div',{class:'guided-destination','aria-hidden':'true'}):null;if(drop)root.append(drop);
 let frame=0;
 function place(){const viewport=window.visualViewport;
 const vx=viewport?.offsetLeft??0,vy=viewport?.offsetTop??0,vw=viewport?.width??innerWidth,vh=viewport?.height??innerHeight;
 const candidatesForCue=[...root.querySelectorAll(selector)];
 // Only navigate the existing hand pager; never reorder or grant a tutorial card.
 const paged=candidatesForCue.find(n=>n.closest('.hand-cards>.word-card[hidden]'));
 if(paged){const card=paged.closest('.word-card'),zone=card.parentElement,targetPage=Math.floor(Number(card.dataset.absoluteIndex)/Number(zone.dataset.pageSize));
  for(let i=0;i<24&&Number(zone.dataset.page)!==targetPage;i++){const label=Number(zone.dataset.page)<targetPage?'다음 손패 페이지':'이전 손패 페이지',button=zone.closest('.hand-section')?.querySelector(`[aria-label="${label}"]`);if(!button||button.disabled)break;button.click();}}
 const visible=n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0&&r.right>vx&&r.left<vx+vw&&r.bottom>vy&&r.top<vy+vh;};
 const target=candidatesForCue.find(visible),b=target?.getBoundingClientRect();bubble.toggleAttribute('data-target-missing',!target);ring.hidden=!target;arrow.hidden=!target;if(b)Object.assign(ring.style,{left:`${b.left-4}px`,top:`${b.top-4}px`,width:`${b.width+8}px`,height:`${b.height+8}px`});
  if(drop){drop.hidden=false;const zone=root.querySelector('.combat-sentence'),cards=[...zone.querySelectorAll('.word-card')],at=cards[destination.index],z=(at??zone).getBoundingClientRect();Object.assign(drop.style,{left:`${at?z.left-3:z.right-14}px`,top:`${z.top+8}px`,height:`${Math.max(44,z.height-16)}px`});}
  // Protect the entire empty drop surface and hand dock, not just existing cards.
  const protectedRects=[...root.querySelectorAll('.combat-sentence,.hand-section,#attack-submit,#discard-selected,.prepare-button,.game-header button')].filter(visible).map(n=>n.getBoundingClientRect());if(b)protectedRects.push(b);
  const header=root.querySelector('.game-header')?.getBoundingClientRect(),stage=root.querySelector('.enemy-area')?.getBoundingClientRect();
  // #app already pays native safe-area insets once. Intersect its real box with
  // the visual viewport so fixed coach controls cannot drift into a notch.
  const host=root.getBoundingClientRect();
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n)),left=Math.max(vx,host.left)+8,right=Math.min(vx+vw,host.right)-8,top=Math.max(vy,host.top)+4,bottom=Math.min(vy+vh,host.bottom)-4;
  const preferredTop=Math.max(top,header?.bottom??stage?.top??top)+3;
  const candidates=[];
  for(const w of [...new Set([Math.min(920,right-left),Math.min(660,right-left),Math.min(480,right-left)])]){
   bubble.style.width=`${w}px`;const h=bubble.getBoundingClientRect().height;
   const xs=[left,left+(right-left-w)/2,right-w,...protectedRects.flatMap(r=>[r.left-w-6,r.right+6])];
   const ys=[preferredTop,top,...protectedRects.flatMap(r=>[r.top-h-6,r.bottom+6])];
   for(const x0 of xs)for(const y0 of ys){const x=clamp(x0,left,right-w),y=clamp(y0,top,bottom-h);
    const area=r=>Math.max(0,Math.min(x+w,r.right)-Math.max(x,r.left))*Math.max(0,Math.min(y+h,r.bottom)-Math.max(y,r.top));
    candidates.push({x,y,w,h,overlap:protectedRects.reduce((sum,r)=>sum+area(r),0),distance:Math.abs(y-preferredTop)*5+Math.abs(x+w/2-(vx+vw/2))*.1+(920-w)*.01});
   }
  }
  candidates.sort((a,c)=>a.overlap-c.overlap||a.distance-c.distance);const p=candidates[0];
  Object.assign(bubble.style,{left:`${p.x}px`,top:`${p.y}px`,width:`${p.w}px`});bubble.dataset.positioned='true';bubble.dataset.safe=String(p.overlap===0);
  if(b)Object.assign(arrow.style,{left:`${clamp(b.left-23,vx,vx+vw-24)}px`,top:`${clamp(b.top+b.height/2-12,vy,vy+vh-26)}px`});
 }
 const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(place);};place();const observer=new ResizeObserver(update);observer.observe(root);observer.observe(bubble);const hand=root.querySelector('.hand-cards'),mutation=new MutationObserver(update);if(hand)mutation.observe(hand,{subtree:true,attributes:true,attributeFilter:['hidden','data-page']});window.addEventListener('resize',update);window.addEventListener('scroll',update,true);window.addEventListener('orientationchange',update);document.addEventListener('atlas:viewport',update);window.visualViewport?.addEventListener('resize',update);window.visualViewport?.addEventListener('scroll',update);
 return()=>{cancelAnimationFrame(frame);observer.disconnect();mutation.disconnect();window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true);window.removeEventListener('orientationchange',update);document.removeEventListener('atlas:viewport',update);window.visualViewport?.removeEventListener('resize',update);window.visualViewport?.removeEventListener('scroll',update);ring.remove();arrow.remove();drop?.remove();};
}
export function attachGuidedCoach(root,run,command,{onInterrupt}={}){
 if(!isGuided(run))return()=>{};const t=run.tutorialSession,s=t.step;
 const send=cmd=>command(tutorialCommand(run,cmd));
 const actions=el('div',{class:'guided-actions'});
 if((isCombatFirst(run)?[1,13,31]:[1,6,13,18,19,30,31]).includes(s))actions.append(button(s===31?'모험 시작':s===1?'튜토리얼 시작':'확인',()=>send({type:'TUTORIAL_ACK'}),'primary',{id:'guided-confirm'}));
 if(s===10)actions.append(button('I를 맨 앞으로 이동',()=>send({type:'REORDER_SENTENCE',cardId:id(6),index:0}),'secondary',{id:'guided-move'}));
 if(s===22)actions.append(button('run을 he 뒤에 삽입',()=>send({type:'ADD_CARD',cardId:id(10),index:1}),'secondary',{id:'guided-insert'}));
 const title=isCombatFirst(run)?(s===1?'전투 연습':s===13?'첫 공격 결과':s===31?'연습 완료':s<=10?'카드 조합과 버리기':s<=20?'문장 공격':s<=24?'턴 넘기기와 형태 선택':'두 번째 공격'):`조작 튜토리얼 · ${s} / 32`;
 const text=GUIDED_TEXT[s]??'공격 결과를 확인하세요.';

 if(onInterrupt)actions.append(interruptMenu(onInterrupt));
 const bubble=el('aside',{class:'guided-coach guided-compact','aria-live':'polite',dataset:{tutorialStep:String(s)}},el('div',{class:'guided-copy'},el('strong',{text:title}),s===13?correction():el('p',{text})),actions);
 root.append(bubble);const clean=placeCoach(root,bubble,targetSelector(run),[3,10,22].includes(s)?{index:s===10?0:1}:null);return()=>{clean();bubble.remove();};
}
export function showScoreGate(root,gate,{confirm,onInterrupt,signal}){
 return new Promise((resolve,reject)=>{let disposed=false;
  const close=()=>{if(disposed)return;disposed=true;cleanup();bubble.remove();signal?.removeEventListener('abort',abort);};
  const abort=()=>{close();resolve();};
  const bubble=el('aside',{class:'guided-coach guided-gate guided-compact',dataset:{cueId:gate.cueId,attackId:gate.attackId}},el('div',{class:'guided-copy'},el('strong',{text:`점수 확인 · ${gate.value}`}),el('p',{text:GUIDED_TEXT[Number(gate.cueId.slice(1))]})),el('div',{class:'guided-actions'},button('확인 · 계속',()=>{if(disposed||!confirm())return;close();resolve();},'primary',{id:'guided-gate-confirm'}),interruptMenu(onInterrupt,{scoreGate:true})));
  root.append(bubble);const cleanup=placeCoach(root,bubble,'.score-stage');signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 });
}

/** Auxiliary controls are deliberately explicit and reversible, never a tutorial gate. */
function interruptMenu(onInterrupt,{scoreGate=false}={}){
 return button('⋯',()=>modal('튜토리얼 메뉴',el('div',{class:'dialog-actions guided-menu-actions'},
  skipTutorialButton(onInterrupt),
  scoreGate&&button('이번 공격 음소거',()=>audio.configure({muted:true}),'quiet'),
  button('튜토리얼 다시 시작',()=>confirmDialog('튜토리얼 다시 시작','완료로 기록하지 않고 같은 카드로 다시 시작할까요?','다시 시작',()=>onInterrupt('restart')),'quiet',{id:'guided-restart'}),
  button('나가기',()=>confirmDialog('튜토리얼 나가기','완료나 보상 없이 로비로 돌아갑니다.','튜토리얼 나가기',()=>onInterrupt('exit')),'quiet',{id:'guided-exit'})
 )),'quiet guided-menu',{'aria-label':'튜토리얼 메뉴'});
}

export function skipTutorialButton(onInterrupt){return button('튜토리얼 건너뛰기',()=>confirmDialog('튜토리얼을 건너뛰고 일반 전투를 시작할까요?','일반 덱으로 1-1 전투를 시작합니다. 튜토리얼 보상은 지급되지 않습니다.','건너뛰기',()=>onInterrupt('skip')),'quiet',{class:'quiet tutorial-skip',id:'guided-skip'});}

// Presentation owns no game state. Only the controller can acknowledge
// a legacy explanation or settle the already submitted attack.
export async function finishGuidedAttack(owner,before,resolution,outcome,{current,replay,interrupt,signal}){
 const {attackId,scoreTimeline,finalPower,actualHpLoss}=resolution;
 const pending=()=>{
  if(!current()||signal.aborted)return null;
  const s=owner.getState();
  return s?.runId===before.runId&&s.progress.battleNumber===before.progress.battleNumber&&
   s.combat?.enemyState.id===before.combat.enemyState.id&&s.combat.phase==='PRESENTING'&&
   s.tutorialSession?.sessionId===before.tutorialSession.sessionId&&s.tutorialSession.attackId===attackId&&
   s.combat.pendingAttackId===attackId?s:null;
 };
 let s=pending();
 if(!s)return false;
 const finish=()=>pending()&&owner.dispatch({type:'FINISH_PRESENTATION',attackId}).ok;
 if(outcome.status==='FINISHED'&&finish())return true;
 if(import.meta.env?.DEV)console.warn('Guided attack recovery',outcome.reason??'finish-rejected',attackId);
 const words=resolution.sentenceSnapshot.orderedTokens.map(t=>t.surface).join(' ');
 const sentence=words.charAt(0).toUpperCase()+words.slice(1);
 while((s=pending())){
  const step=s.tutorialSession.step,gate=[26,27,28].includes(step);
  const value=step===26?scoreTimeline.filter(e=>e.phase==='CARD_BASE').at(-1)?.after:
   step===27?scoreTimeline.find(e=>e.phase==='COMPLETE_BONUS')?.after:finalPower;
  const choice=await new Promise(resolve=>{
   let locked=false,dialog;
   const stop=()=>choose('stop');
   function choose(which){
    if(locked)return;
    locked=true;signal.removeEventListener('abort',stop);
    dialog.close();resolve(which);
   }
   const ask=mode=>{
    const restart=mode==='restart';
    const panel=dialog.content,original=[...panel.childNodes];
    const back=button('취소',()=>{panel.replaceChildren(...original);resume.focus();},'secondary');
    panel.replaceChildren(el('p',{text:restart?'같은 카드로 다시 시작할까요?':'완료나 보상 없이 연습을 끝낼까요?'}),
     back,button(restart?'다시 시작':'나가기',()=>choose(mode),'primary'));
    back.focus();
   };
   const resume=button(gate?'확인 · 계속':'결과 보고 계속',()=>choose('continue'),'primary',{id:'resume-attack'});
   dialog=modal('공격 결과가 확정됐습니다.',[
    el('strong',{text:sentence+'.'}),el('p',{text:'위력 '+finalPower+' · 실제 피해 '+actualHpLoss}),
    step===12?correction():gate&&el('p',{text:GUIDED_TEXT[step]+' '+value}),
    el('div',{class:'recovery-actions'},resume,button('다시 재생',()=>choose('replay'),'secondary')),
    el('div',{class:'recovery-exit'},
     button('다시 시작',()=>ask('restart'),'quiet'),
     button('나가기',()=>ask('exit'),'quiet'))
   ],{closeable:false});
   signal.addEventListener('abort',stop,{once:true});resume.focus();
  });
  if(!pending()||choice==='stop')return false;
  if(choice!=='continue'){if(choice==='replay')replay();else interrupt(choice);return false;}
  if(gate){
   owner.dispatch({...tutorialCommand(s,{type:'TUTORIAL_GATE_ACK',attackId}),cueId:'T'+step});
  }else if([12,29].includes(step)&&finish())return true;
 }
 return false;
}
