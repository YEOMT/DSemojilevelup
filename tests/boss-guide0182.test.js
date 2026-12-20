import test from 'node:test';
import assert from 'node:assert/strict';
import {describeBoss,bossTaskDescription} from '../src/ui/bossGuideModel.js';
import {getEncounter} from '../src/data/stages.js';
import {PLAY_FEEDBACK_POLICY} from '../src/data/playFeedbackPolicy.js';
import {FINALE_CONFIRMED,FINALE_INITIAL} from '../src/data/finalePolicy.js';
import {registryForVersion,createSentenceSnapshot} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';
import {resolveSurface,evaluateDeepRelease} from '../src/engine/finale.js';
import {resolveFateThreads} from '../src/engine/fateThreads.js';
import {resolveFrostCrystalLock} from '../src/engine/frostCrystalLock.js';
import {resolveLibraryTurnEnd} from '../src/engine/libraryTurnEnd.js';
import {resolveTimeGolem} from '../src/engine/timeGolem.js';

const version='0.14.0',registry=registryForVersion(version);
const boss=(stage,index,policy=PLAY_FEEDBACK_POLICY)=>getEncounter(stage,index,version,policy);
const allBosses=[boss('stage.01',2),boss('stage.02',3),...[3,4,5,6,7,8,9,10].map(n=>boss(`stage.${String(n).padStart(2,'0')}`,4)),...[0,1,2].map(i=>boss('stage.final',i))];
const text=m=>JSON.stringify(m);
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
function physical(sentence){
 const source=snapshotFromText(sentence,{registry});
 const cards=source.orderedTokens.map((t,i)=>({instanceId:`boss-guide.${i}`,cardDefId:t.cardDefId,polishLevel:0,specialEffectId:null}));
 const snapshot=createSentenceSnapshot(cards.map((c,i)=>({cardInstanceId:c.instanceId,selection:source.orderedTokens[i].selectionId})),cards,{languageVersion:version,punctuation:source.punctuation});
 return {cards,snapshot,analysis:analyzeSentence(snapshot,registry)};
}

test('0.18.3 audits all 13 bosses and shows guides only for 11 special mechanics',()=>{
 assert.equal(allBosses.length,13);
 for(const [i,enemy]of allBosses.entries()){const m=describeBoss(freeze(enemy),{preview:true});if(i===0||i===12){assert.equal(m,null);continue;}assert.equal(m.preview,true);assert.ok(m.name&&m.strategy&&m.sections.length);assert.ok(m.statusLines.length<=3);assert.notEqual(m.name,'적');}
 assert.equal(describeBoss(getEncounter('stage.07',0,version)),null);
 assert.equal(describeBoss(null),null);
 assert.equal(describeBoss(allBosses[4],{preview:true}).name,'소원의 황금 석상');
 assert.equal(describeBoss(allBosses[7],{preview:true}).name,'고대 수호대장');
 assert.equal(describeBoss(allBosses[8],{preview:true}).name,'꿈의 도서관장');
});

test('0.18.2 preview reads no hidden future task/witness or RNG and does not mutate run',()=>{
 const run=freeze({version,rng:{encounter:{state:123,cursor:7}},combat:null});
 const before=JSON.stringify(run);
 for(const i of [10,11]){
  const enemy=structuredClone(allBosses[i]);
  for(const name of ['activeTask','taskPlan','orderedSealTargets'])Object.defineProperty(enemy.bossMechanic,name,{get(){throw Error('Future task inspected');}});
  // v0.18.4 omits unknown-task boilerplate, while still forbidding future reads.
  assert.deepEqual(describeBoss(enemy,{run,preview:true}).statusLines,[]);
 }
 assert.equal(JSON.stringify(run),before);
});

test('0.18.3 meadow and Universal omit unnecessary no-mechanic explanations',()=>{
 for(const enemy of [allBosses[0],allBosses[12]])assert.equal(describeBoss(enemy),null);
});

test('0.18.2 veil, link shield and ember descriptions retain exact reduction and release',()=>{
 for(const [index,amount]of [[1,75],[3,50],[6,75]]){
  const enemy=structuredClone(allBosses[index]);
  assert.match(text(describeBoss(enemy)),new RegExp(`${amount}%`));
  assert.match(describeBoss(enemy).statusLines.join(' '),new RegExp('피해 '+amount+'% 감소'));
  enemy.bossMechanic.active=false;assert.match(describeBoss(enemy).statusLines.join(' '),/해제/);
 }
 assert.match(text(describeBoss(allBosses[1])),/주절을 4형식으로 만드세요/);
 assert.match(text(describeBoss(allBosses[6])),/동명사.*현재분사나 과거분사/);
});

test('0.18.2 golem status follows actual resolved phase, preserving no overflow rule',()=>{
 const enemy=structuredClone(allBosses[2]);enemy.maxHp=enemy.hp;
 const {analysis}=physical('I saw you.');
 const result=resolveTimeGolem(analysis,10000,enemy);
 const m=describeBoss({...enemy,hp:result.enemyHpAfter,bossMechanic:result.bossStateAfter});
 assert.deepEqual(m.statusLines,['현재 코어']);assert.equal(m.examples[0].text,'I am running.');
 assert.match(text(m),/초과 피해는 다음 코어로 넘어가지 않습니다/);
});

test('0.21.1 desert counts the current physical sealed copy, not old or preview state',()=>{
 const enemy=structuredClone(allBosses[4]);Object.assign(enemy.bossMechanic,{sealedCardId:'sealed',sealedForTurnIndex:2});
 const run={version,status:'BATTLE',combat:{turnIndex:2,handIds:['sealed','other']},cardInstances:{sealed:{instanceId:'sealed',cardDefId:'card.be',polishLevel:0,specialEffectId:null}}};
 assert.deepEqual(describeBoss(enemy,{run}).statusLines,['봉인된 카드 1장']);
 run.combat.handIds=['other'];assert.deepEqual(describeBoss(enemy,{run}).statusLines,['봉인된 카드 0장']);
 run.combat.handIds.push('sealed');assert.deepEqual(describeBoss(enemy,{run}).statusLines,['봉인된 카드 1장']);
 run.combat.turnIndex=3;assert.deepEqual(describeBoss(enemy,{run}).statusLines,['봉인된 카드 0장']);
 assert.doesNotMatch(describeBoss(enemy,{run,preview:true}).statusLines.join(' '),/be/);
});

test('0.18.2 frost reflects actual consumed crystal copies and same-hit HP lock release',()=>{
 const p=physical('I am too happy.'),enemy=structuredClone(allBosses[5]);enemy.hp=1;enemy.bossMechanic.crystalsRemaining=1;enemy.bossMechanic.brokenCount=4;
 const too=p.cards.find(c=>c.cardDefId==='card.too');assert.ok(too);
 const result=resolveFrostCrystalLock(p.analysis,100,enemy,{attackId:'guide.frost',submittedCards:p.cards,temporaryCardMeta:{[too.instanceId]:{source:'MIRROR_SNOWFIELD',battleId:enemy.id,cardDefId:too.cardDefId,crystalBearing:true}}});
 assert.equal(result.enemyHpAfter,0);assert.equal(result.brokenCrystalCount,1);
 assert.deepEqual(describeBoss({...enemy,hp:result.enemyHpAfter,bossMechanic:result.bossStateAfter}).statusLines,['격파 완료']);
 assert.match(text(describeBoss(enemy)),/비교 문장이 아니어도.*결정 표시가 있는 빙정 카드로 피해를 주세요/);
 assert.match(text(describeBoss(enemy)),/그 카드를 한 장 쓸 때마다 빙결핵이 하나씩/);
});

test('0.18.2 waterways specifies same submission and distinct relative nodes',()=>{
 const m=describeBoss(allBosses[7]);assert.match(text(m),/주격 관계절과 목적격 관계절을 한 문장에 함께/);assert.match(text(m),/인장이 풀리기 전에는 수호대장을 격파할 수 없습니다/);assert.match(text(m),/목적격 관계대명사가 생략/);assert.deepEqual(m.examples.map(e=>e.text),['A child who runs likes a book I made.']);assert.doesNotMatch(text(m),/1\/2|HP 1/);
});

test('0.18.2 library status consumes actual turn receipt, not edited sentence guesses',()=>{
 const enemy=structuredClone(allBosses[8]);
 const r=resolveLibraryTurnEnd({runId:'guide',battleId:enemy.id,turnIndex:1,actionId:'a1',actionType:'ATTACK',hpBefore:3000,hpAfterAttack:2900,actualDamage:100,analysis:physical('I know that you are happy.').analysis});
 assert.equal(r.suppressed,true);
 const run={combat:{enemyState:enemy,libraryTurnEnds:[r]}};
 assert.deepEqual(describeBoss(enemy,{run}).statusLines,['턴 종료 시 최대 1000 회복']);assert.match(text(describeBoss(enemy,{run})),/턴을 넘기면 최대 1000 회복합니다/);
 assert.deepEqual(describeBoss(enemy,{run,preview:true}).statusLines,[]);
});

test('0.18.2 Fate current and both legacy policies follow mechanic, never app version',()=>{
 const current=structuredClone(allBosses[9]);current.bossMechanic.rememberedFrame='SV';
 const blocked=resolveFateThreads(physical('Seeing you, I smiled.').analysis,100,current,{attackId:'guide.fate'});
 assert.equal(blocked.blocked,true);
 assert.deepEqual(describeBoss({...current,bossMechanic:blocked.bossStateAfter}).statusLines,['예견 · 1형식','분사구문 실','가정법 실']);
 assert.match(text(describeBoss(current)),/두 실을 모두 풀어도 예견은 남습니다/);
 const three=boss('stage.10',4,null),legacy=getEncounter('stage.10',4,'0.12.1');
 assert.equal(describeBoss(three).mechanicId,'FATE_CLAUSE_THREADS');assert.equal(describeBoss(three).statusLines.length,3);assert.doesNotMatch(text(describeBoss(three)),/예견/);
 assert.equal(describeBoss(legacy).mechanicId,'FATE_FORESIGHT');assert.doesNotMatch(text(describeBoss(legacy)),/두 실|세 실|HP 1/);
});

test('0.18.2 Surface model tracks actual first layer resolution without revealing next task early',()=>{
 const p=physical('I see you.'),enemy=structuredClone(allBosses[10]);
 Object.assign(enemy.bossMechanic,{layersRemaining:2,taskCursor:0,activeTask:{type:'FRAME',target:'SVO'},taskPlan:[{type:'FRAME',target:'SVO'},{type:'OWNED_VERB',target:'lex.help',lemma:'help'}],appliedAttackIds:[],layerReceipts:[]});
 const before=describeBoss(enemy);assert.deepEqual(before.statusLines,['방어막 2겹','주절 3형식']);assert.doesNotMatch(text(before),/동사 help/);
 const result=resolveSurface(p.analysis,10000,enemy,{attackId:'guide.surface',submittedCards:p.cards});
 const after=describeBoss({...enemy,hp:result.enemyHpAfter,bossMechanic:result.bossStateAfter});
 assert.equal(result.enemyHpAfter,1);assert.deepEqual(after.statusLines,['방어막 1겹','동사 help']);
 assert.match(text(after),new RegExp(`최대 ${FINALE_INITIAL.surface.regenPerConsumedSurvivingTurn} 회복`));
 assert.deepEqual(after.examples,[]);assert.equal(after.strategy,'help를 본동사로 사용하세요.'); // No invented sentence for an arbitrary owned verb.
});

test('0.18.2 Deep shows real rune, current tense and actual count in three lines',()=>{
 const enemy=structuredClone(allBosses[11]),target={instanceId:'r1',runeId:'rune.svo',level:2};
 Object.assign(enemy.bossMechanic,{orderedSealTargets:[target],completedRuneSeals:0,sealedRuneInstanceId:'r1',activeTask:{type:'TENSE',target:'PRESENT_PERFECT'},pendingNextRuneSeal:false,appliedAttackIds:[]});
 const run={version,runes:{instances:{r1:target}}};
 const before=describeBoss(enemy,{run});
 assert.deepEqual(before.statusLines,['에메랄드 룬 봉인','현재완료','카드 0장 봉인']);
 assert.equal(before.examples[0].text,'I have seen you.');
 const p=physical('I have seen you.'),release=evaluateDeepRelease(p.analysis,100,enemy.bossMechanic,{attackId:'guide.deep',submittedCards:p.cards});
 assert.equal(release.unsealedNow,true);
 assert.deepEqual(describeBoss({...enemy,bossMechanic:release.bossStateAfter},{run}).statusLines,['카드 0장 봉인']);assert.doesNotMatch(text(describeBoss({...enemy,bossMechanic:release.bossStateAfter},{run})),/1\.25배|에메랄드/);
 assert.match(text(before),new RegExp(`단어 카드가 최대 ${FINALE_CONFIRMED.deep.handWordSealsPerTurn}장`));
 assert.match(text(before),/1\.25배/);
});

test('0.18.2 Deep pending/zero-target states never claim fictitious seals or fixed 2 target count',()=>{
 const enemy=structuredClone(allBosses[11]);
 Object.assign(enemy.bossMechanic,{orderedSealTargets:[],completedRuneSeals:0,sealedRuneInstanceId:null,activeTask:null,pendingNextRuneSeal:false});
 assert.deepEqual(describeBoss(enemy).statusLines,['카드 0장 봉인']);assert.doesNotMatch(text(describeBoss(enemy)),/1\.25배|룬 봉인/);
 enemy.bossMechanic.pendingNextRuneSeal=true;enemy.bossMechanic.orderedSealTargets=[{},{}];enemy.bossMechanic.completedRuneSeals=1;
 assert.deepEqual(describeBoss(enemy).statusLines,['다음 턴에 룬 봉인','카드 0장 봉인']);
});

test('0.18.2 each Deep tense describes only its assigned main-clause structure',()=>{
 for(const target of FINALE_INITIAL.deep.tenseTargets){const d=bossTaskDescription({type:'TENSE',target});assert.ok(d.label&&d.pattern&&d.text);assert.equal(physical(d.text).analysis.status,'VALID',d.text);}
 assert.equal(bossTaskDescription(null),null);
});

test('0.18.2 guide examples resolve through actual registered card copies',()=>{
 const sentences=new Set(allBosses.flatMap(enemy=>describeBoss(enemy,{preview:true})?.examples.map(e=>e.text)??[]).filter(Boolean));
 for(const sentence of sentences){const p=physical(sentence);assert.equal(p.analysis.status,'VALID',sentence);assert.equal(new Set(p.cards.map(c=>c.instanceId)).size,p.cards.length);}
});
