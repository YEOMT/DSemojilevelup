import {SKY_DETAIL} from '../data/stage4.js';
import {relativeSealLabel} from './bossLabels.js';
import {bossInstruction,bossLessons,skyExamples} from '../data/battleLearningGuide.js';
import {enemyDisplayName} from './displayText.js';
import {runeForVersion} from '../data/runes.js';
import {FINALE_CONFIRMED,FINALE_INITIAL} from '../data/finalePolicy.js';
import {LIBRARY_CONFIRMED} from '../data/libraryPolicy.js';

// Display-only descriptions of committed mechanics. Never generate a task, inspect
// the edited sentence, call a controller command, or consume an RNG stream here.
const FRAMES={SV:'1형식',SVC:'2형식',SVO:'3형식',SVOO:'4형식',SVOC:'5형식'};
const TENSES={PRESENT_SIMPLE:['현재','주어 + 현재형 동사','I see you.'],PAST_SIMPLE:['과거','주어 + 과거형 동사','I saw you.'],PRESENT_PROGRESSIVE:['현재진행','주어 + am/is/are + -ing','I am seeing you.'],PRESENT_PERFECT:['현재완료','주어 + have/has + p.p.','I have seen you.'],FUTURE_WILL:['will 미래','주어 + will + 동사원형','I will see you.']};
const GRAMMARS={PASSIVE:['수동태','주어 + be + p.p.','I was helped.'],INFINITIVE:['to부정사','주어 + 동사 + to + 동사원형','I want to help you.'],EXTRAPOSITION:['가주어·진주어','It + be + 형용사 + to부정사','It is good to help you.'],RELATIVE:['관계절','명사 + 관계절','A child who runs is happy.'],COUNTERFACTUAL:['가정법','If + 가정절, 주어 + would/could + 동사구','If I had time, I would help you.'],PARTICIPIAL_ACTIVE:['현재분사 분사구문','현재분사구, 주어 + 동사','Seeing you, I smiled.'],PARTICIPIAL_PASSIVE:['과거분사 분사구문','과거분사구, 주어 + 동사','Helped by you, I smiled.']};
const FRAME_EXAMPLES={SV:['주어 + 동사','I run.'],SVC:['주어 + 동사 + 주격보어','I am happy.'],SVO:['주어 + 동사 + 목적어','I see you.'],SVOO:['주어 + 동사 + 간접목적어 + 직접목적어','I give you a book.'],SVOC:['주어 + 동사 + 목적어 + 목적격보어','I make you happy.']};
const section=(title,...paragraphs)=>({title,paragraphs});
const example=(label,pattern,text)=>({label,pattern,text});
const frameName=frame=>FRAMES[frame]??'없음';
const percent=ratio=>Math.round((1-ratio.num/ratio.den)*100);
const rate=ratio=>ratio.num/ratio.den;

export function bossTaskDescription(task){
 if(!task)return null;
 if(task.type==='TENSE'){const t=TENSES[task.target];return t?example(...t):null;}
 if(task.type==='GRAMMAR'){const g=GRAMMARS[task.target];return g?example(...g):null;}
 if(task.type==='FRAME'){const e=FRAME_EXAMPLES[task.target];return e?example('주절 '+frameName(task.target),...e):null;}
 if(task.type==='OWNED_VERB')return {label:'동사 '+(task.lemma??task.target),pattern:'본동사',text:null};
 return null;
}


export function taskInstruction(task){
 const item=bossTaskDescription(task);
 if(!item)return null;
 switch(task.type){
  case 'OWNED_VERB':return (task.lemma??task.target)+'를 본동사로 사용하세요.';
  case 'FRAME':return '주절을 '+frameName(task.target)+'으로 만드세요.';
  case 'GRAMMAR':return item.label+(/태$/.test(item.label)?'로':/(절|법|구문)$/.test(item.label)?'을 사용해':'를 사용해')+' 문장을 만드세요.';
  case 'TENSE':return '주절을 '+item.label+(['현재','과거','현재완료','will 미래'].includes(item.label)?'로':'으로')+' 만드세요.';
 }
}
function handSealCount(run,m,ids){
 if(run?.status!=='BATTLE'||!run.combat?.handIds||!ids?.length||m.sealedForTurnIndex!==run.combat.turnIndex)return 0;
 return run.combat.handIds.filter(id=>ids.includes(id)).length;
}
function sealedRune(run,m){
 const rune=run?.runes?.instances?.[m.sealedRuneInstanceId]??m.orderedSealTargets?.find(r=>r.instanceId===m.sealedRuneInstanceId);
 return rune?runeForVersion(rune.runeId,run?.version??'0.11.0')?.nameKo??'공격 룬':'공격 룬';
}

/** Pure snapshot shared by preparation and combat; normal enemies have no guide. */
export function describeBoss(enemy,{run,preview=false}={}){
 if(enemy?.kind!=='REGIONAL_BOSS')return null;
 const m=enemy.bossMechanic??{},id=m.id??'NO_SPECIAL_MECHANIC';
 // A boss label alone is not an obstacle. Do not manufacture a guide/status
 // panel for the meadow guardian, the pure-power finale, or unknown mechanics.
 if(id==='NO_SPECIAL_MECHANIC'||id==='FINALE_UNIVERSAL')return null;

 const model={name:enemyDisplayName(enemy),mechanicId:id,preview,defeated:!preview&&enemy.hp===0,
  statusLines:[],statusKeys:[],sections:[],actions:[],examples:[],cautions:[]};
 const line=(text,key='')=>{if(!preview){model.statusLines.push(text);model.statusKeys.push(key);}};
 const teach=(instruction,...rules)=>{
  model.strategy=instruction;
  model.sections=[section('',...rules.filter(Boolean))];
 };
 const show=(text,label='')=>{if(text)model.examples=[example(label,'',text)];};
 const attack=run?.stats?.lastAttack;
 if(!preview&&attack?.battleId===enemy.id&&attack.analysis?.conditionalAdjuncts?.length&&attack.clauseThreadResult?.unlockedThreads.length===2)
  line(attack.clauseThreadResult.labelKo,'dual-release');
 if(model.defeated){line('격파 완료');teach('격파했습니다.');return model;}
 switch(id){
  case 'SVOO_VEIL':
  case 'CLAUSE_LINK_SHIELD':
  case 'EMBER_SCALE_SHIELD':{
   const [title,released,number,ratio,rule,sample]={
    SVOO_VEIL:['보호 장막','장막 해제',7,4,'장막이 풀리면 그 공격부터 피해가 줄어들지 않습니다.','I give you a book.'],
    CLAUSE_LINK_SHIELD:['연결 보호막','연결 보호막 해제',17,2,'그 공격부터 보호막이 사라집니다.','I run because I am happy.'],
    EMBER_SCALE_SHIELD:['검댕 비늘','비늘 해제',32,4,'검댕 비늘이 벗겨져 그 공격부터 전투가 끝날 때까지 피해가 줄어들지 않습니다.','I see him running.']
   }[id];
   if(!preview&&m.active===false){line(released);teach(released+' · 자유롭게 공격하세요.');break;}
   line(title+' · 피해 '+percent(m.multiplier??{num:1,den:ratio})+'% 감소');
   teach(bossInstruction(number,m),rule,number===17&&SKY_DETAIL,number===7&&'I gave him a book.은 4형식입니다. I gave a book to him.은 간접목적어 대신 to를 쓰는 3형식입니다.',number===32&&'동명사로도 비늘을 벗길 수 있습니다.');
   if(number===17)model.examples=skyExamples.map(t=>example(t.label,t.pattern,t.example));
   else show(sample);
   break;
  }
  case 'TIME_GOLEM':{
   const phases=m.phases??[],active=phases[m.activePhase];
   const stage={
    PAST:['과거','과거형으로 공격하세요.','I ran.'],
    PRESENT:['현재','현재 시제로 공격하세요.','I am running.'],
    FUTURE:['미래','will을 사용해서 미래의 일을 나타내세요.','I will run.']
   }[preview?'PAST':active?.id];
   if(!stage){line('모든 코어 파괴');teach('모든 코어를 파괴했습니다.');break;}
   line(stage[0]+' 코어');
   teach(preview?'과거, 현재, 미래 순서로 코어를 공격하세요.':stage[1],
    '한 번에 한 코어에만 피해를 줄 수 있습니다. 초과 피해는 다음 코어로 넘어가지 않습니다.');
   if(run?.contentManifest?.vocabularyPolicy)model.cautions.push('미래 코어에는 be going to + 동사원형도 사용할 수 있습니다.');
   show(stage[2]);break;
  }
  case 'TURN_HAND_SEAL':{
   if(!preview)line('봉인된 카드 '+handSealCount(run,m,m.sealedCardIds??[m.sealedCardId])+'장','hand');
   teach(bossLessons[22],(m.sealedCardIds||run?.config?.difficulty===2)&&'매 턴 단어 카드를 최대 두 장 봉인합니다.','밀랍 표시가 있는 카드는 이번 턴에 쓸 수 없습니다. 같은 단어의 다른 카드를 사용하거나 봉인된 카드를 버리세요.');
   break;
  }
  case 'FROST_CRYSTAL_LOCK':{
   if(!preview&&m.crystalsRemaining===0){line('빙결핵을 모두 파괴했습니다.');teach('빙결핵을 모두 파괴했습니다.');break;}
   line('빙결핵 '+m.crystalsRemaining+'개 남음');
   teach(bossLessons[27],'비교 문장이 아니어도 그 카드를 한 장 쓸 때마다 빙결핵이 하나씩 깨집니다.','빙결핵이 남아 있는 한 사슴은 쓰러지지 않습니다.');
   show('I am as good as you.');break;
  }
  case 'DUAL_RELATIVE_SEAL':{
   if(!preview&&m.unlocked){line('이중 인장 해제');teach('이중 인장이 풀렸습니다. 자유롭게 공격하세요.');break;}
   line(relativeSealLabel(m));
   const last=!preview&&run?.stats?.lastAttack;
   const roles=new Set(last?.analysis?.grammarHits?.map(h=>h.tag).filter(t=>['CLAUSE.RELATIVE.SUBJECT','CLAUSE.RELATIVE.OBJECT'].includes(t)));
   teach(m.roleEvidence?bossInstruction(37,m):!preview&&last?.bossStateAfter?.id===id&&roles.size===1?'두 관계절을 같은 문장에 넣으세요.':bossLessons[37],
    '인장이 풀리기 전에는 수호대장을 격파할 수 없습니다.');
   show('A child who runs likes a book I made.');
   model.cautions=['who runs는 child를 꾸밉니다. I made는 book을 꾸미며 목적격 관계대명사가 생략된 관계절입니다.'];break;
  }
  case 'LIBRARY_REGENERATION':{
   const heal=m.healPerTurnEnd??LIBRARY_CONFIRMED.healPerTurnEnd;
   line('턴 종료 시 최대 '+heal+' 회복');
   teach(bossLessons[42],'이번 턴에는 도서관장이 회복하지 못합니다.','턴을 넘기면 최대 '+heal+' 회복합니다.');
   if(run?.contentManifest?.vocabularyPolicy)model.cautions.push('무엇을 할지처럼 의문사와 to부정사로 나타낸 표현도 인정해요. I know what to do.');
   show('I know what you like.');break;
  }
  case 'FATE_FORESIGHT':
  case 'FATE_CLAUSE_THREADS':
  case 'FATE_FORESIGHT_THREADS':{
   const eye=id!=='FATE_CLAUSE_THREADS',two=id==='FATE_FORESIGHT_THREADS';
   const keys=id==='FATE_FORESIGHT'?[]:two?[['PARTICIPIAL','분사구문','thread_participle'],['COUNTERFACTUAL','가정법','thread_conditional']]:
    [['ACTIVE','행동'],['PASSIVE','흔적'],['COUNTERFACTUAL','가능성']];
   const left=keys.filter(([key])=>preview||!m.threads?.[key]);
   if(eye)line('예견'+(m.rememberedFrame?' · '+frameName(m.rememberedFrame):' · 기억 없음'),'eye');
   for(const [,name,key] of left)line(name+' 실',key);
   if(keys.length&&!left.length)line('모든 실 해제');
   const avoid='예견에 표시된 문형과 다른 형식으로 주절을 만드세요. 가정법은 같은 문형으로도 공격할 수 있습니다.';
   const first=left.length===keys.length;
   const goal=first?(two?bossLessons[47]:'현재분사 분사구문, 과거분사 분사구문, 가정법으로 세 실을 푸세요.'):
    left.map(([,name])=>name).join('·')+' 실을 푸세요.';
   teach(left.length?goal:eye?avoid:'모든 실이 풀렸습니다. 자유롭게 공격하세요.',
    left.length&&'실이 남아 있는 한 직조자는 쓰러지지 않습니다.',eye&&left.length&&avoid);
   if(two&&left.length&&run?.contentManifest?.vocabularyPolicy)model.cautions.push('조건을 나타낸 분사구문과 would 또는 could가 이끄는 결과를 연결하면 두 실을 동시에 풀 수 있습니다.');
   if(left.length)model.cautions.push(two?'현재분사나 과거분사로 시작하는 분사구문과 가정법 과거나 가정법 과거완료를 순서에 상관없이 한 번씩 사용하세요. 두 실을 모두 풀어도 예견은 남습니다.':'행동은 현재분사 분사구문, 흔적은 과거분사 분사구문, 가능성은 가정법으로 풀 수 있습니다.');
   if(left.length||eye)show(({PASSIVE:GRAMMARS.PARTICIPIAL_PASSIVE,ACTIVE:GRAMMARS.PARTICIPIAL_ACTIVE,PARTICIPIAL:GRAMMARS.PARTICIPIAL_ACTIVE}[left[0]?.[0]]??GRAMMARS.COUNTERFACTUAL)[2]);
   break;
  }
  case 'FINALE_SURFACE':{
   const ready=!preview&&Number.isInteger(m.layersRemaining),open=ready&&m.layersRemaining===0;
   const task=ready&&!open?bossTaskDescription(m.activeTask):null;
   if(ready)line(open?'방어막 해제':'방어막 '+m.layersRemaining+'겹');
   if(task)line(task.label);
   teach(open?'방어막이 풀렸습니다. 자유롭게 공격하세요.':task?taskInstruction(m.activeTask):bossLessons[48],
    !open&&'한 번에 한 겹씩 방어막을 모두 벗겨야 격파할 수 있습니다.',
    '전투가 끝나지 않으면 턴 종료 시 최대 '+FINALE_INITIAL.surface.regenPerConsumedSurvivingTurn+' 회복합니다.');
   show(task?.text);break;
  }
  case 'FINALE_DEEP':{
   const ready=!preview&&Array.isArray(m.orderedSealTargets);
   const task=ready&&m.sealedRuneInstanceId?bossTaskDescription(m.activeTask):null;
   if(ready){
    if(task){line(sealedRune(run,m)+' 봉인','rune');line(task.label,'tense');}
    else if(m.pendingNextRuneSeal)line('다음 턴에 룬 봉인','rune');
    line('카드 '+handSealCount(run,m,m.sealedWordIds)+'장 봉인','hand');
   }
   const words='매 턴 손패의 단어 카드가 최대 '+FINALE_CONFIRMED.deep.handWordSealsPerTurn+'장 봉인됩니다. 봉인된 카드도 버릴 수 있습니다.';
   if(task||!ready){
    teach(task?taskInstruction(m.activeTask):bossLessons[49],
     '룬이 풀리는 공격의 점수가 '+rate(FINALE_INITIAL.deep.unlockBonus)+'배가 됩니다. 조건을 만족하면 그 룬도 발동합니다.',
     '공격 룬은 최대 두 개까지 차례로 봉인됩니다. 다음 봉인은 다음 턴부터 시작합니다.',words);
    show(task?.text);
   }else teach('봉인되지 않은 카드로 문장을 만드세요.',words);
   break;
  }
  default:return null;
 }
 return model;
}
