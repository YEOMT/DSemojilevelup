import {el,button,modal} from './dom.js';
import {getEncounter} from '../data/stages.js';
import {canSupport,callableSupport,recovery} from '../game/bossSupport.js';
import {buildBossPaths} from '../game/bossPaths.js';
import {createFrostSupply} from '../game/frostCards.js';
import {teachingExample} from './targetGrammar.js';
import {relativeExample,skyExamples} from '../data/battleLearningGuide.js';
import {describeBoss} from './bossGuideModel.js';
import {crystalOrder} from './bossLabels.js';
import {bossImage} from './bossAssets.js';
import {bookClosed} from './bossFeedback.js';

export {describeBoss} from './bossGuideModel.js';
const statusContexts=new WeakMap();


// Compact art belongs to the corresponding line, not to a second panel.
export function compactBossIcons(host,keys){
 const ctx=statusContexts.get(host);if(!ctx)return;
 ctx.keys=keys;
 host.querySelectorAll('.boss-compact-icons').forEach(node=>node.remove());
 if(ctx.enemy.hp===0)return;
 for(const key of keys){
  const line=key.startsWith('thread_')?host.querySelector('[data-status-key="'+key+'"]'):host.firstElementChild;
  if(!line)continue;
  const icon=bossImage(key);
  if(key==='frost_core'&&line.clientWidth>=158){
    const crystals=crystalOrder(ctx.enemy.bossMechanic);
    const broken=crystals.length-ctx.enemy.bossMechanic.crystalsRemaining;
    const strip=el('span',{class:'boss-compact-icons core-strip','aria-hidden':'true'});
    for(let i=0;i<crystals.length;i++){
      const cell=el('span',{class:crystals.indexOf(i)<broken?'broken':''});
      if(i===2)cell.append(icon);
      else cell.style.backgroundImage='url("'+icon.src+'")';
      strip.append(cell);
    }
    line.prepend(strip);
  }else line.prepend(el('span',{class:'boss-compact-icons'},icon));
 }
}

export function showBossProgress(host,feedback,{speed=1,reduced=false}={}){
 if(!host||!feedback)return;
 const {blocked,progress}=feedback;
 const eye=host.querySelector('.boss-eye');
 if(blocked&&eye&&!reduced)eye.animate([{transform:'scaleY(1)'},{transform:'scaleY(.18)'},{transform:'scaleY(1)'}],{duration:220/speed});
 const line=host.firstChild;
 if(progress&&line?.textContent==='격파 완료'&&progress!==line.textContent)line.textContent=progress+' · 격파 완료';
}

/** Update just the status view; never replace the persistent monster/background. */
export function updateBossStatus(host,enemy,options={}){
 if(!host)return null;
 const model=describeBoss(enemy,options);
 if(!model){statusContexts.delete(host);host.replaceChildren();host.hidden=true;return null;}
 const keys=statusContexts.get(host)?.keys??[];
 statusContexts.set(host,{enemy,options,keys});
 const id=model.mechanicId,lines=[...model.statusLines];
 const eye=!model.defeated&&(id==='FATE_FORESIGHT'||id==='FATE_FORESIGHT_THREADS');
 const book=!model.defeated&&id==='LIBRARY_REGENERATION';
 if(book&&bookClosed(options.turnEnd))lines.splice(0,lines.length,'이번 턴 회복 저지');
 host.hidden=!lines.length;host.dataset.bossMechanic=id;
  host.replaceChildren(...lines.map((text,i)=>el('span',{class:'boss-status-line',text,dataset:{statusKey:model.statusKeys[i]}})));
 if(eye)host.firstChild.prepend(bossImage('foresight_eye','boss-eye'));
 if(book){
  const closed=bookClosed(options.turnEnd);
  host.firstChild.prepend(bossImage(closed?'grimoire_closed':'grimoire_open','boss-book'));
 }
 compactBossIcons(host,keys);
 return model;
}
/** Consume an already resolved presentation event, preserving rune/turn context. */
export function syncBossStatus(host,{bossMechanic,enemyHp,turnEnd,speed=1,reduced=false}={}){
 const context=statusContexts.get(host);if(!context)return null;
 const enemy={...context.enemy,...(bossMechanic?{bossMechanic}:{}),...(Number.isFinite(enemyHp)?{hp:enemyHp}:{})};
 let options=context.options;
 if(turnEnd&&enemy.bossMechanic?.id==='LIBRARY_REGENERATION'){
  const run=options.run??{};
  options={...options,turnEnd,run:{...run,combat:{...run.combat,enemyState:enemy,libraryTurnEnds:[turnEnd]}}};
 }
 if(turnEnd===null)options={...options,turnEnd:null};
 const model=updateBossStatus(host,enemy,options);
 if(bookClosed(turnEnd)&&!reduced&&context.options.turnEnd?.turnEndId!==turnEnd.turnEndId)
  host.querySelector('.boss-book')?.animate([{transform:'scaleX(.35)'},{transform:'scaleX(1)'}],{duration:160/speed,easing:'ease-out'});
 return model;
}
export function bossStatusView(enemy,options={}){
 if(!describeBoss(enemy,options))return null;
 const node=el('div',{class:'boss-status-compact',role:'status','aria-live':'polite',dataset:{presentation:'boss-status'}});
 updateBossStatus(node,enemy,options);return node;
}

function exampleView(model,e){
 if(model.mechanicId==='CLAUSE_LINK_SHIELD')return teachingExample(skyExamples.find(t=>t.example===e.text));
 if(model.mechanicId==='DUAL_RELATIVE_SEAL')return teachingExample(relativeExample);
 if(model.mechanicId==='FROST_CRYSTAL_LOCK'){
  const as=()=>el('b',{class:'example-crystal'},bossImage('frost_core'),'as');
  return el('blockquote',{'aria-label':'결정 표시가 있는 as 두 장을 사용하면 빙결핵 두 개가 깨집니다.'},'I am ',as(),' good ',as(),' you.');
 }
 return el('blockquote',{},model.mechanicId==='EMBER_SCALE_SHIELD'?['I see him ',el('b',{text:'running'}),'.']:e.text);
}
const goals={PAST:'과거 코어',PRESENT:'현재 코어',FUTURE:'미래 코어',SUBJECT:'주격 관계절',OBJECT:'목적격 관계절',RELATIVE:'한 문장에 두 관계절',NOMINAL:'회복 저지',
 COUNTERFACTUAL:'가정법',PARTICIPIAL:'분사구문',ACTIVE:'현재분사',PASSIVE:'과거분사',BOTH:'두 실 동시 해제'};

function pathsFor({run,preview}){
 if(!run?.contentManifest?.vocabularyPolicy)return;
 if(preview){
  const {stageId,roundIndex,battleNumber}=run.progress;
  // Never roll a future task, shuffle, or issue to the live expedition.
  if(![12,27,37,42,47].includes(battleNumber))return;
  const enemyState=getEncounter(stageId,roundIndex,run.version,run.playFeedbackPolicy,run.config);
  run={...run,status:'BATTLE',cardInstances:{...run.cardInstances},combat:{enemyState,phase:'EDIT',commaUnlocked:battleNumber>=15,
   turnsRemaining:6,rulesSnapshot:{sentenceLimit:24}}};
  if(battleNumber===27)Object.assign(run.combat,createFrostSupply(run));
 }
 if(canSupport(run))return buildBossPaths(run);
}
function supportView(plan,{run,preview,command},close){
 if(!plan)return;
 const c=run.combat;
 const rescue=preview?null:recovery(run,plan);
 const aid=preview?[]:callableSupport(c);
 const ids=[...new Set([...aid,...(rescue?.ids??[])])];
 const calls=ids.map(id=>button(run.cardInstances[id].cardDefId.slice(5)+' 놓기',()=>{
   close();command({type:'CALL_SUPPORT',cardId:id});
  },'secondary',{disabled:!command||c.sentenceSlots.length>=c.rulesSnapshot.sentenceLimit,dataset:{support:id}}));
 const needed=preview?plan.grants.map(g=>g.key):aid.map(id=>run.cardInstances[id].cardDefId.slice(5));
 return el('section',{class:'boss-guide-examples boss-support'},
  needed.length>0&&el('p',{text:'부족한 카드만 이번 전투에서 지원합니다. '+needed.join(' · ')}),
  rescue&&el('p',{text:rescue.possible?'이전 저장 복구 · 공략에 필요한 카드를 더미에서 바로 놓을 수 있습니다.':'남은 턴에 모든 조건을 풀기 어렵습니다. 전투 시작 기록이 없어 이전 점수와 진행을 유지합니다. 기존 저장을 보존하세요.'}),
  calls.length>0&&el('div',{class:'support-actions'},calls),
  plan.paths.map(p=>el('div',{class:'boss-guide-example'},
   el('strong',{text:goals[p.goal]??(p.goal.startsWith('CRYSTAL')?'빙결핵 '+p.result.length+'개':p.result[0])}),
   el('blockquote',{lang:'en',text:p.text}),
   p.changes.length>0&&el('small',{text:p.changes.join(' · ')}))),
  plan.issues.length>0&&el('p',{text:'현재 사용할 수 있는 조합을 확인하지 못했습니다. 저장을 유지하고 다음 턴의 봉인과 남은 카드를 확인하세요.'}));
}
function content(model,options={},close){
 const plan=pathsFor(options);
 if(plan&&model.mechanicId==='DUAL_RELATIVE_SEAL')model.cautions=options.run?.config?.bossPolicy&&options.run.config.difficulty===1?['두 역할은 서로 다른 턴에 달성해도 됩니다. 목적격 관계대명사는 생략할 수 있습니다.']:['주격 관계절과 목적격 관계절을 같은 문장에 넣으세요. 목적격 관계대명사는 생략할 수 있습니다.'];
 return el('section',{class:'boss-guide',dataset:{bossMechanic:model.mechanicId,preview:String(model.preview)}},
  el('section',{class:'boss-guide-mechanism'},el('strong',{text:model.strategy}),
   model.sections.flatMap(s=>s.paragraphs.map(text=>el('p',{text})))),
  supportView(plan,options,close),
  !plan&&model.examples.length>0&&el('section',{class:'boss-guide-examples'},model.examples.map(e=>el('div',{class:'boss-guide-example'},exampleView(model,e)))),
  model.cautions.length>0&&el('section',{class:'boss-guide-cautions'},model.cautions.map(text=>el('p',{text}))));
}

/** Preparation and combat use the same read-only model and modal. */
export function openBossGuide(enemy,options={}){
 const model=describeBoss(enemy,options);if(!model)return null;
 const view=modal(model.name+' · 공략',content(model,options,()=>view.close()),{size:'grammar'});
 view.dialog.classList.add('boss-guide-dialog');
 // Only the explanation scrolls; confirmation remains reachable on short screens.
 view.dialog.append(el('footer',{class:'dialog-actions boss-guide-actions'},button('확인',()=>view.close(),'primary')));
 // Optional retained-view integration: only explicitly supplied committed state.
 view.update=(nextEnemy,nextOptions=options)=>{const next=describeBoss(nextEnemy,nextOptions);if(!next)return;view.content.replaceChildren(content(next,nextOptions,()=>view.close()));};
 return view;
}
