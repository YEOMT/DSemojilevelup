import {audio} from '../services/audio.js';
import {el,button,confirmDialog,modal} from './dom.js';
import {isGuided,isCombatFirst,tutorialCardId as id,tutorialCommand,tutorialPanel} from '../game/guidedTutorial.js';
export const GUIDED_TEXT={
1:'첫 전투는 정해진 카드로 진행하는 조작 연습입니다. 문장을 완성해 적의 체력을 0으로 만들면 승리합니다. 다음 전투부터는 이번 원정의 덱으로 도전합니다.',
2:'아래 카드를 문장으로 조합합니다. be를 눌러 보세요.',3:'happy를 조합대의 be 뒤로 끌어다 놓으세요. 클릭으로 올려도 됩니다.',4:'올린 happy를 누르면 다시 손패로 돌릴 수 있습니다.',5:'happy를 다시 올려 봅시다.',6:'아직 ‘누가’ 행복한지 나타내는 카드가 없네요. 새 카드를 받아 봅시다.',7:'지금 쓰지 않을 run의 아래쪽 선택 체크를 누르세요.',8:'선택한 만큼 새로 받습니다. 연습에서는 버리기를 한 번 쓸 수 있어요.',9:'주어로 쓸 수 있는 대명사 I가 나왔어요. 올려 보세요.',10:'I를 맨 앞으로 끌어 문장 순서를 바꿔 보세요. 아래 이동 버튼으로도 바꿀 수 있습니다.',11:'이번에는 동사 형태를 바꾸지 않고 제출해 보겠습니다. 점수가 어떻게 달라지는지 보세요.',13:'be의 형태를 고르지 않아 점수가 줄었어요. I와 함께라면 am을 씁니다. 완전한 문장 보너스도 놓쳤네요.',14:'버리거나 공격에 사용한 카드는 버린 카드에 모입니다. 더미를 열고 닫아 보세요.',15:'사전에서 이번 원정에서 만난 단어를 확인해 보세요.',16:'새 카드는 뽑을 카드에서 받습니다. 더미가 비면 버린 카드를 섞습니다. 목록을 열고 닫아 보세요.',17:'단어 뜻이 궁금하면 사전에서 확인하세요. 튜토리얼 단어를 살펴본 뒤 닫아 보세요.',18:'룬을 얻으면 오른쪽 슬롯에 장착되어 추가 힘을 줍니다. 지금은 빈 슬롯입니다.',19:'첫 공격 뒤 he / very / fast 세 장을 받았습니다. 남은 행동은 5턴입니다.',20:'he, very, fast를 차례대로 조합대에 올려 보세요.',21:'버리기를 다 썼다면 한 턴을 준비에 써서 카드를 더 받을 수 있습니다. 조합대의 카드는 남습니다.',22:'새로 받은 run을 he 뒤에 끼워 넣으세요. 아래 삽입 버튼으로도 할 수 있습니다.',23:'run의 형태 버튼을 누르세요. 같은 동사도 문장에 맞는 형태를 고를 수 있어요.',24:'He에 맞게 runs를 골라 보세요. 형태 창을 닫았다면 다시 열 수 있습니다.',25:'He runs very fast를 공격해 보세요. 점수는 제출 뒤에 확인합니다.',26:'사용한 카드의 점수를 먼저 더합니다.',27:'이번에는 형태까지 맞아 완전한 문장 보너스를 받습니다!',28:'문장 구조와 수식의 힘이 더해졌어요. 이 최종 점수로 공격합니다.',30:'공격과 준비는 턴을 사용합니다. 턴 안에 적을 처치하고 남긴 턴은 추가 골드로 받습니다. 이번에는 기본 2 + 남은 3 = 5 골드입니다.',31:'이제 모험이 시작됩니다. 카드를 모으고, 룬을 조합하고, 완전한 문장으로 앞길을 열어 보세요.'};
const COMPACT_TEXT={1:'카드를 조합하고 두 번 공격하는 전투 연습입니다.',3:'happy를 be 뒤로 드래그하세요. 눌러서 올려도 됩니다.',7:'run 카드 아래의 선택 체크를 누르세요.',8:'1장 버리기를 눌러 run 대신 새 카드를 받으세요.',10:'I를 맨 앞으로 드래그하세요. 이동 버튼도 쓸 수 있습니다.',11:'형태를 바꾸지 않고 공격하여 결과를 확인하세요.',13:'I에는 am이 필요해요. 이번에는 형태 오류로 점수가 줄었습니다.',14:'버린 카드 더미를 열고 닫아 보세요.',16:'뽑을 카드 더미를 열고 닫아 보세요.',17:'사전을 열어 단어 뜻을 살펴본 뒤 닫으세요.',18:'룬은 오른쪽 슬롯에 장착되어 힘을 더합니다.',19:'첫 공격 뒤 he / very / fast를 받았어요. 남은 턴은 5입니다.',20:'he, very, fast를 차례로 조합대에 올리세요.',21:'턴 넘기기를 누르세요. 조합대는 유지하고 새 카드를 받습니다.',22:'run을 he 뒤에 드래그하세요. 삽입 버튼도 쓸 수 있습니다.',23:'run 카드의 형태 버튼을 누르세요.',24:'He에 맞는 runs를 선택하세요.',25:'He runs very fast로 공격하세요.',30:'남긴 3턴과 기본 보상으로 5골드를 받습니다.',31:'연습 완료! 원래 덱으로 모험을 이어갑니다.'};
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
 const detail=isCombatFirst(run)&&s===20?'he, very, fast를 올려 보세요. 사전과 더미는 필요할 때 자유롭게 볼 수 있습니다.':isCombatFirst(run)&&s===31?'연습 완료! 남긴 턴은 추가 골드가 됩니다. 이제 원래 덱으로 진행하며 룬도 모을 수 있습니다.':GUIDED_TEXT[s]??'공격 결과를 읽어 주세요.';
 const portrait=document.documentElement.dataset.portrait==='true';
 const portraitText={4:'조합대의 happy를 누르면 바로 손패로 돌아옵니다.',10:'I를 맨 앞으로 드래그하거나 아래 이동 버튼을 쓰세요.',22:'run을 he 뒤로 넣으세요. 아래 삽입 버튼도 쓸 수 있습니다.',23:'run 카드 아래의 형태 버튼을 누르세요.',24:'형태 목록에서 runs를 선택하세요.'};
 const text=(portrait?portraitText[s]:null)??COMPACT_TEXT[s]??detail;
 if(text!==detail)actions.append(button('설명',()=>modal(title,el('p',{class:'body-copy',text:detail})),'quiet guided-detail',{'aria-label':'튜토리얼 설명 펼치기'}));
 if(onInterrupt)actions.append(interruptMenu(onInterrupt));
 const bubble=el('aside',{class:'guided-coach guided-compact','aria-live':'polite',dataset:{tutorialStep:String(s)}},el('div',{class:'guided-copy'},el('strong',{text:title}),el('p',{text})),actions);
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
