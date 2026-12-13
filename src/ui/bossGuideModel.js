import {enemyDisplayName} from './displayText.js';
import {runeForVersion} from '../data/runes.js';
import {FINALE_CONFIRMED,FINALE_INITIAL} from '../data/finalePolicy.js';
import {LIBRARY_CONFIRMED} from '../data/libraryPolicy.js';

// Display-only descriptions of committed mechanics. Never generate a task, inspect
// the edited sentence, call a controller command, or consume an RNG stream here.
const FRAMES={SV:'1형식',SVC:'2형식',SVO:'3형식',SVOO:'4형식',SVOC:'5형식'};
const TENSES={PRESENT_SIMPLE:['현재 단순','주어 + 현재형 동사','I see you.'],PAST_SIMPLE:['과거 단순','주어 + 과거형 동사','I saw you.'],PRESENT_PROGRESSIVE:['현재진행','주어 + am/is/are + -ing','I am seeing you.'],PRESENT_PERFECT:['현재완료','주어 + have/has + p.p.','I have seen you.'],FUTURE_WILL:['will 미래','주어 + will + 동사원형','I will see you.']};
const GRAMMARS={PASSIVE:['수동태','주어 + be + p.p.','I was helped.'],INFINITIVE:['to부정사','주어 + 동사 + to + 동사원형','I want to help you.'],EXTRAPOSITION:['가주어·진주어','It + be + 형용사 + to부정사','It is good to help you.'],RELATIVE:['관계절','명사 + 관계절','A child who runs is happy.'],COUNTERFACTUAL:['가정법','If + 가정절, 주어 + would/could + 동사구','If I had time, I would help you.'],PARTICIPIAL_ACTIVE:['현재분사 분사구문','현재분사구, 주어 + 동사','Seeing you, I smiled.'],PARTICIPIAL_PASSIVE:['과거분사 분사구문','과거분사구, 주어 + 동사','Helped by you, I smiled.']};
const FRAME_EXAMPLES={SV:['주어 + 동사','I run.'],SVC:['주어 + 동사 + 주격보어','I am happy.'],SVO:['주어 + 동사 + 목적어','I see you.'],SVOO:['주어 + 동사 + 간접목적어 + 직접목적어','I give you a book.'],SVOC:['주어 + 동사 + 목적어 + 목적격보어','I make you happy.']};
const section=(title,...paragraphs)=>({title,paragraphs});
const example=(label,pattern,text)=>({label,pattern,text});
const mark=value=>value?'해제':'미해제';
const frameName=frame=>FRAMES[frame]??'없음';
const percent=ratio=>Math.round((1-ratio.num/ratio.den)*100);
const rate=ratio=>ratio.num/ratio.den;

export function bossTaskDescription(task){
 if(!task)return null;
 if(task.type==='TENSE'){const t=TENSES[task.target];return t?example(...t):null;}
 if(task.type==='GRAMMAR'){const g=GRAMMARS[task.target];return g?example(...g):null;}
 if(task.type==='FRAME'){const e=FRAME_EXAMPLES[task.target];return e?example('주절 '+frameName(task.target),...e):null;}
 if(task.type==='OWNED_VERB')return {label:'동사 '+(task.lemma??task.target),pattern:'지정 동사를 실제 본동사로 사용한 완전한 문장',text:null};
 return null;
}

function handSealLine(run,m,ids){
 if(run?.status!=='BATTLE'||!ids?.length||!Array.isArray(run.combat?.handIds)||m.sealedForTurnIndex!==run.combat.turnIndex)return '';
 const count=run.combat.handIds.filter(id=>ids.includes(id)).length;
 return count?'밀랍 표시 '+count+'장 봉인':'봉인 카드가 손패 밖에 있어요';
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
 const model={name:enemyDisplayName(enemy),mechanicId:id,preview,defeated:!preview&&enemy.hp===0,statusLines:[],strategy:'완전한 문장을 만들고 남은 턴 안에 공격하세요.',sections:[],actions:[],examples:[],cautions:[]};
 switch(id){
  case 'SVOO_VEIL':{
   model.strategy='주절 4형식으로 보호 장막을 해제하세요.';
   model.statusLines=[preview?'보호 장막':m.active?'보호 장막 · 활성':'보호 장막 · 해제'];
   model.sections=[section('보호 장막',`피해 ${percent(m.multiplier??{num:1,den:4})}% 감소. 정상 주절 4형식이 적중하면 그 공격부터 영구 해제됩니다.`)];
   model.actions=['주절에 받는 대상과 건네는 대상을 함께 배치하세요.'];
   model.examples=[example('4형식',...FRAME_EXAMPLES.SVOO)];
   model.cautions=['목적어 하나의 3형식은 장막을 해제하지 않습니다.'];break;
  }
  case 'TIME_GOLEM':{
   const phases=m.phases??[],active=phases[m.activePhase],labels={PAST:'과거',PRESENT:'현재',FUTURE:'미래'};
   model.strategy='과거 → 현재 → 미래 순서로 활성 코어를 공략하세요.';
   model.statusLines=preview?['코어 · 과거 → 현재 → 미래']:[`코어 파괴 ${phases.filter(p=>p.broken).length}/${phases.length}`,active?`현재 과제 · ${labels[active.id]} 계열`:'모든 코어 파괴'];
   model.sections=[section('시간 코어','과거 → 현재 → 미래 순서로 공략합니다. 문장의 동사구가 활성 코어의 시간과 일치해야 피해를 줍니다.'),section('한 공격에 한 코어','초과 피해는 다음 부위로 넘어가지 않습니다.')];
   model.actions=['활성 코어의 시간을 확인하고 실제 동사 형태를 바꾸세요.'];
   model.examples=(preview||!active?[TENSES.PAST_SIMPLE,TENSES.PRESENT_SIMPLE,TENSES.FUTURE_WILL]:[active.id==='PAST'?TENSES.PAST_SIMPLE:active.id==='PRESENT'?TENSES.PRESENT_SIMPLE:TENSES.FUTURE_WILL]).map(t=>example(...t));
   model.cautions=['-ing·p.p. 철자가 아닌, 조동사와 연결된 동사구 전체의 시간을 사용합니다.'];break;
  }
  case 'CLAUSE_LINK_SHIELD':
   model.strategy='접속사로 두 절을 연결해 보호막을 해제하세요.';
   model.statusLines=[preview?'연결의 보호막':m.active?'연결의 보호막 · 활성':'연결의 보호막 · 해제'];
   model.sections=[section('연결의 보호막',`피해 ${percent(m.multiplier??{num:1,den:2})}% 감소. 접속사로 정상적인 두 절을 연결하면 그 공격부터 영구 해제됩니다.`)];
   model.actions=['단어만 나열하지 말고 접속사 앞뒤에 성립하는 절을 만드세요.'];
   model.examples=[example('절 연결','절 + and/but/because 등의 접속사 + 절','I run and you smile.')];
   model.cautions=['명사끼리만 잇는 and는 절 연결 공략이 아닙니다.'];break;
  case 'TURN_HAND_SEAL':{
   const line=handSealLine(run,m,m.sealedCardId?[m.sealedCardId]:[]);
   model.strategy='봉인된 사본을 피해 문장을 만들거나 봉인된 카드를 버리고 새로 뽑으세요.';
   model.statusLines=line?[line]:[];
   model.sections=[section('단어 봉인','매 턴 손패 단어 카드 최대 1장을 배치할 수 없습니다. 다른 사본을 쓰거나 봉인된 카드를 버리고 새로 뽑으세요. 운영 카드도 사용할 수 있습니다.')];
   model.actions=['다른 사본을 쓰거나 봉인 카드를 버리고 새로 뽑아 문장을 완성하세요.'];
   model.examples=[];
   model.cautions=['그 턴에는 봉인 대상이 바뀌지 않습니다. 같은 카드를 다시 뽑아도 봉인은 유지됩니다.'];break;
  }
  case 'FROST_CRYSTAL_LOCK':{
   const max=m.crystalsMax??5;
   model.strategy='결정이 든 실제 빙정 사본을 정상 공격에 사용하세요.';
   model.statusLines=[`빙결핵 ${m.crystalsRemaining}/${max}`,m.crystalsRemaining?'코어 파괴 전 격파 불가':'잠금 해제'];
   model.sections=[section('빙결핵 파괴','정상적인 양수 위력 공격에 결정 표시 빙정을 사용하세요. 사용한 사본 수만큼 깨집니다. 비교 문장만 가능한 것은 아닙니다.'),section('코어 파괴 전 격파 불가','핵이 남으면 HP 1을 보호합니다. 마지막 결정을 깨는 같은 공격부터 격파할 수 있습니다.'),section('결정 대상','than, as 두 장, more, most, too, enough, twice — 전투 한정 8장.')];
   model.actions=['결정 표시가 있는 빙정을 문장에 포함해 제출하세요. 한 공격에서 여러 결정을 깨도 됩니다.'];
   model.examples=[example('빙정 사용 예','주어 + be + too + 형용사','I am too happy.')];
   model.cautions=['영구 일반 카드와 결정 표시 없는 지원 카드는 결정을 깨지 않습니다.'];break;
  }
  case 'EMBER_SCALE_SHIELD':
   model.strategy='실제 -ing 또는 p.p. 동사 형태를 정상 공격에 사용하세요.';
   model.statusLines=[preview?'검댕 비늘':m.active?'검댕 비늘 · 활성':'검댕 비늘 · 해제'];
   model.sections=[section('검댕 비늘','피해 75% 감소. 정상적인 양수 위력 공격에 실제 동사의 -ing·p.p. 형태를 사용하면 그 공격부터 영구 해제됩니다.'),section('해제 방법','진행·완료·동명사·분사·수동 용법 모두 가능합니다. 검은 먼지는 버릴 수 있습니다.')];
   model.actions=['진행·완료·동명사·분사·수동 등 문장 안에서 올바른 -ing/p.p. 형태를 사용하세요.'];
   model.examples=[example('현재완료',...TENSES.PRESENT_PERFECT.slice(1)),example('진행',...TENSES.PRESENT_PROGRESSIVE.slice(1))];
   model.cautions=['과거형 made나 독립 형용사 interesting는 해제 근거가 아닙니다.'];break;
  case 'DUAL_RELATIVE_SEAL':
   model.strategy='한 문장에 별개의 주격 관계절과 목적격 관계절을 함께 쓰세요.';
   model.statusLines=[m.unlocked?'이중 연결 인장 · 해제':'인장 해제 전 격파 불가'];
   model.sections=[section('이중 연결 인장','별개의 주격·목적격 관계절을 같은 양수 위력 공격에 함께 사용하세요. 목적격 관계사는 생략할 수 있습니다.'),section('인장 해제 전 격파 불가','인장이 남으면 HP 1을 보호합니다. 해제한 공격부터 격파 가능하며 다시 잠기지 않습니다.')];
   model.actions=['관계절 안의 주어 역할과 목적어 역할을 각각 확인한 뒤 한 번에 제출하세요.'];
   model.examples=[example('주격 + 목적격 생략','명사 + 주격 관계절 … 명사 + 목적격 관계절','A child who runs likes a book I made.')];
   model.cautions=['서로 다른 공격의 실적은 누적되지 않습니다. 의문문·관계부사·분사구는 관계절 두 개를 대신하지 않습니다.'];break;
  case 'LIBRARY_REGENERATION':{
   const heal=m.healPerTurnEnd??LIBRARY_CONFIRMED.healPerTurnEnd;
   const receipt=!preview&&run?.combat?.enemyState?.id===enemy.id?run.combat.libraryTurnEnds?.at(-1):null;
   model.strategy='명사절 또는 가주어·진주어로 실제 피해를 주어 그 턴 회복을 막으세요.';
   model.statusLines=[`턴 종료 회복 · 최대 ${heal}`,...(receipt?[receipt.suppressed?'지난 턴 · 회복 저지':receipt.killed?'격파 완료':`지난 턴 회복 +${receipt.actualHeal}`]:[])];
   if(preview)model.statusLines=[`턴 종료 회복 · 최대 ${heal}`];
   model.sections=[section('턴 종료 회복',`살아 있으면 잃은 HP만큼 최대 ${heal} 회복합니다. 턴 넘기기도 포함합니다.`),section('회복 저지','그 턴에 정상 명사절·가주어 진주어 공격으로 HP 피해를 주세요. HP 0이면 마지막 턴에도 즉시 승리합니다.')];
   model.actions=['해당 구조로 피해를 주거나, 한 번의 공격으로 남은 HP를 모두 줄이세요.'];
   model.examples=[example('명사절 목적어','주어 + 동사 + that + 절','I know that you are happy.'),example(...GRAMMARS.EXTRAPOSITION)];
   model.cautions=[];break;
  }
  case 'FATE_FORESIGHT':
  case 'FATE_CLAUSE_THREADS':
  case 'FATE_FORESIGHT_THREADS':{
   const foresight=id!=='FATE_CLAUSE_THREADS',threads=id!=='FATE_FORESIGHT',two=id==='FATE_FORESIGHT_THREADS';
   const keys=two?[['PARTICIPIAL','분사구문'],['COUNTERFACTUAL','가정법']]:[['ACTIVE','행동'],['PASSIVE','흔적'],['COUNTERFACTUAL','가능성']];
   model.strategy=two?'예견을 피해 분사구문과 가정법의 두 실을 푸세요.':threads?'현재분사·과거분사·가정법의 세 실을 자유 순서로 푸세요.':'주절 문형을 바꾸거나 정상 가정법으로 예견을 우회하세요.';
   if(foresight&&m.rememberedFrame)model.statusLines.push(`예견 · ${frameName(m.rememberedFrame)}`);
   if(threads)model.statusLines.push(...(preview?[two?'분사구문 · 가정법 두 실':'행동 · 흔적 · 가능성 세 실']:keys.map(([key,label])=>`${label} · ${mark(m.threads?.[key])}`)));
   if(foresight)model.sections.push(section('예견','직전 공격과 같은 주절 문형은 피해 0. 다른 문형이나 정상 가정법 과거·과거완료로 공격하세요. 가정법의 주절 문형도 기억합니다.'));
   if(threads)model.sections.push(section(two?'두 실':'세 실',two?'현재·과거분사 분사구문 중 하나 + 가정법 과거·과거완료 중 하나를 사용하세요.':'현재분사=행동, 과거분사=흔적, 가정법 과거·과거완료=가능성.'),section(`${two?'두':'세'} 실 해제 전 격파 불가`,`${foresight?'예견을 통과한 ':''}정상 양수 위력 공격으로 자유 순서·누적 해제합니다. 남은 실은 HP 1을 보호하며, 마지막 실을 푸는 같은 공격부터 격파할 수 있습니다.`));
   model.actions=[foresight?'기억 중인 주절 문형을 확인하고 다른 문형 또는 정상 가정법을 제출하세요.':'아직 풀리지 않은 실의 정상 구조를 제출하세요.'];
   model.examples=[...(threads?[example(...GRAMMARS.PARTICIPIAL_ACTIVE),example(...GRAMMARS.PARTICIPIAL_PASSIVE)]:[]),example(...GRAMMARS.COUNTERFACTUAL)];
   model.cautions=[...(foresight?['버리기·운영·턴 넘기기·문법 오류로 예견은 초기화되지 않습니다. 단독 would/could는 우회 조건이 아닙니다.']:[]),...(two?['두 실을 모두 풀어도 예견은 남습니다.']:[]),...(threads?['진행·동명사·본절 수동태는 분사구문을 대신하지 않습니다. HP 1에서도 양수 공략 위력이면 실을 풀 수 있습니다.']:[])];break;
  }
  case 'FINALE_SURFACE':{
   const ready=!preview&&Number.isInteger(m.layersRemaining),task=ready?bossTaskDescription(m.activeTask):null,remaining=m.layersRemaining;
   model.strategy='표시된 과제를 하나씩 해결해 두 겹의 방어막을 벗기세요.';
   model.statusLines=ready?[`방어막 ${remaining}/${FINALE_CONFIRMED.surface.layers}`,...(remaining&&task?[`현재 과제 · ${task.label}`]:remaining?[]:['모든 방어막 해제'])]:[];
   model.sections=[section('방어막 2겹','주절 문형·문법·보유 동사 중 표시된 과제로 정상 양수 위력 공격을 하면 한 겹씩 해제합니다.'),section('방어막 해제 전 격파 불가',`남은 방어막은 HP 1을 보호합니다. 마지막 겹을 해제한 공격부터 격파 가능합니다. 살아 있는 턴 종료마다 최대 ${FINALE_INITIAL.surface.regenPerConsumedSurvivingTurn} 회복합니다.`),section('전투 재료','시작 시 먼지 4~5장. 과제의 핵심 사본이 부족하면 해당 층에 빙정 최대 1장을 지원합니다.')];
   model.actions=task?[`현재 과제(${task.label})를 정상 문장 안에서 충족해 공격하세요.`]:[];
   model.examples=task?[task]:[];
   model.cautions=['한 공격에는 한 겹만 해제합니다. 문법 과제는 해당 해금과 정상 구조가 필요합니다.'];break;
  }
  case 'FINALE_DEEP':{
   const ready=!preview&&Array.isArray(m.orderedSealTargets),count=ready?m.orderedSealTargets.length:0,task=ready?bossTaskDescription(m.activeTask):null;
   const bonus=rate(FINALE_INITIAL.deep.unlockBonus);
   model.strategy='지정된 주절 시제로 공격해 봉인된 룬을 되찾으세요.';
   model.statusLines=ready?[...(m.sealedRuneInstanceId?[`봉인 · ${sealedRune(run,m)}`]:m.pendingNextRuneSeal?['다음 룬 봉인 · 다음 턴']:[]),...(task?[`해방 과제 · ${task.label}`]:[]),...(count?[`${m.completedRuneSeals===count?'룬 해방 완료':'해방 진행도'} ${m.completedRuneSeals??0}/${count}`]:[])]:[];
   const line=handSealLine(run,m,m.sealedWordIds);
   if(ready&&line){
    if(model.statusLines.length===3)model.statusLines[0]+=' · '+model.statusLines.pop();
    model.statusLines.push(line);
   }
   model.sections=[section('공격 룬 봉인','이전 보스전에서 강했던 공격 룬을 최대 2개까지 차례로 봉인합니다.'),section('룬 해방',`지정된 시제로 유효하게 공격하면 해방됩니다. 룬 적용 전 위력이 양수여야 하며, 해방한 공격부터 해당 룬의 발동 조건을 다시 적용하고 해방 ×${bonus}를 1회 적용합니다. 다음 룬은 다음 턴부터 봉인합니다.`),section('단어 봉인',`매 턴 손패 단어 카드 최대 ${FINALE_CONFIRMED.deep.handWordSealsPerTurn}장은 배치할 수 없지만 버릴 수 있습니다.`)];
   model.actions=task?[`주절을 ${task.label} 구조로 만들어 제출하세요.`]:[];
   model.examples=task?[task]:[];
   model.cautions=['해금된 시제를 주절에 사용해야 합니다. 명령문은 현재 시제, would는 will 미래 과제를 대신하지 않습니다.'];break;
  }
  default:
   return null;
 }
 if(preview)model.statusLines=[];
 else if(model.defeated)model.statusLines=['격파 완료'];
 return model;
}
