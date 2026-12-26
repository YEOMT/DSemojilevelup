// Independent classroom cases. Only deal registered cards, never force an analysis or result.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';
import {GUIDED_VERSION} from '../src/game/guidedTutorial.js';
import {registryForVersion,formsForCard} from '../src/data/language/index.js';
import {cleanupTemporaryCards} from '../src/game/temporaryCards.js';

const cases=[],counts=new Map();
let group,expect;
for(const line of readFileSync(new URL('./fixtures/generalization097.txt',import.meta.url),'utf8').trim().split(/\r?\n/)){
 if(!line||line.startsWith('#'))continue;
 if(/^[A-Z]+ [A-Z]+$/.test(line)){[group,expect]=line.split(' ');continue;}
 const forms={};
 const text=line.replace(/:(\w+(?:\.\w+)+)/g,(_,f,i)=>{forms[line.slice(0,i).split(' ').length]=f;return '';});
 const n=(counts.get(group)??0)+1;
 counts.set(group,n);
 cases.push({id:group+n,battle:group==='IMP'||expect==='LINK'?17:42,expect,text,forms});
}
for(const group of ['IMP','WH','INV','SUB','MORE'])assert(counts.get(group)>=20);
assert.equal(new Set(cases.map(t=>t.text)).size,cases.length);

// The package probe uses an assigned start for #17/#42. Use the same command
// boundary for these unseen texts, checking both the receipt and its consumption.
function makeContext(difficulty) {
 const profile={...newProfile('QA'),guidedTutorialCompletedVersion:GUIDED_VERSION,firstRuneIntroSeen:true}
 if(difficulty===2)Object.assign(profile,{difficulty2Unlocked:true,storyClearCount:1,finalClearIds:['qa.old-final-50']})
 const c=new RunController({profile})
 const send=(type,more={})=>{const ret=c.dispatch({type,...more});assert(ret.ok,ret.message||type);return ret}
 send('NEW_RUN',{config:{seed:'class-097-independent',difficulty,vocabularyMode:'FREE',starterDeckId:'traveler'}})
 send('START_BATTLE')
 const start=c.getState()
 assert.equal(start.config.difficulty,difficulty)
 cleanupTemporaryCards(start)
 start.combat=null
 start.config.qaFixture=true
 start.tutorial.visible=false
 start.eligibility.runOwnUnlocks=['participial.active','participial.passive','relativeAdverb','relative','passive','participles','causativePerception','comparison','degree','clauseLink','svoo','svoc.basic','infinitive','gerund','corridor','time.perfect','time.past','time.progressive','time.futureWill'].map(k=>'pack.'+k)
 const registry=registryForVersion(start)
 const dict=new Map()
 for(const def of registry.cards.filter(d=>d.runtimeReady&&d.lexemeId))for(const f of formsForCard(def.id,{registry})){
  const key=f.surface.toLowerCase()
  if(!dict.has(key))dict.set(key,[])
  dict.get(key).push({cardDefId:def.id,formId:f.id})
 }
 return t=>{
  const s=structuredClone(start)
  s.progress={stageId:t.battle===17?'stage.04':'stage.09',roundIndex:4,battleNumber:t.battle,contentBoundary:null}
  const words=t.text.toLowerCase().split(' ')
  const comma=words.findIndex(w=>w.endsWith(','))
  const cards=words.map((w,i)=>{
   const opt=dict.get(w.replace(/,$/,''))??[]
   const x=t.forms[i+1]?opt.find(a=>a.formId==='form.'+t.forms[i+1]):opt[0]
   assert(x,'No registered form for '+w+' at '+(i+1))
   const id='assign.'+t.id+'.'+i
   s.cardInstances[id]={instanceId:id,cardDefId:x.cardDefId,polishLevel:0,specialEffectId:null}
   s.activeCardIds.push(id)
   return {cardId:id,formId:x.formId}
  })
  assert(cards.length<=24)
  c._beginBattle(s)
  const b=s.combat
  assert(b.handIds.length>=1&&!b.sentenceSlots.length)
  assert(!b.enemyState.bossMechanic?.sealedCardId&&!b.enemyState.bossMechanic?.sealedCardIds?.length)
  b.drawIds=[...b.drawIds,...b.handIds];b.handIds=[]
  c._state=s;c.undo=[]
  // Move each synthetic physical card to the hand. All edits, punctuation and
  // submission pass the controller, without assumptions about a natural draw.
  for(const item of cards){
   const current=c._state.combat, at=current.drawIds.indexOf(item.cardId)
   assert(at>=0);current.handIds.push(...current.drawIds.splice(at,1))
   send('ADD_CARD',{cardId:item.cardId})
   send('SET_FORM',item)
  }
  if(comma>=0)send('SET_COMMA',{afterCardInstanceId:cards[comma].cardId})
  const r=send('SUBMIT').resolution
  const a=r.analysis
  assert.deepEqual(r.sentenceSnapshot.orderedTokens.map(z=>[z.cardInstanceId,z.selectionId]),cards.map(it=>[it.cardId,it.formId]))
  const status=a.status, grade=a.credit?.grade??null
  const info={grade,status,issues:a.issues.map(i=>i.code),power:r.finalPower,actual:r.actualHpLoss,region:r.scoreTimeline.filter(e=>e.phase==='REGION').length}
  if(t.battle===17)info.release=!(r.bossStateAfter??c.getState().combat.enemyState.bossMechanic).active
  else {info.suppressed=r.turnEndReceipt.suppressed;info.killed=r.turnEndReceipt.killed}
  info.forms=cards.map(it=>it.formId)
  const clean=grade==='FULL'&&info.power>0&&!info.issues.length
  assert.equal(r.sentenceSnapshot.gradingPolicy,'grading.097.v1')
  assert.equal(c.dispatch({type:'SUBMIT'}).ok,false)
  const complete=clean&&status==='VALID'
  const partial=['MINOR','LOCAL'].includes(grade)&&info.power>0&&info.issues.length>0
  const pass={
    FULL:complete&&(!t.id.startsWith('MORE')||(!info.region&&!info.suppressed)),
    LINK:complete&&info.release&&info.region===1,
    NOM:complete&&info.region===1&&(info.suppressed||info.killed),
    PART:partial,
    INV:partial&&!info.region&&!info.suppressed,
    ZERO:grade==='ZERO'&&!info.power&&!info.region&&!info.suppressed&&!info.release
  }[t.expect]
  assert.equal(typeof pass,'boolean')
  const finish={type:'FINISH_PRESENTATION',attackId:r.attackId}
  send(finish.type,finish)
  assert.equal(c.dispatch(finish).ok,false)
  return {...info,pass}
 }
}
let failed=0,checked=0
for(const difficulty of [1,2]){
 const inspect=makeContext(difficulty)
 for(const t of cases){
  const row={difficulty,...t}
  try{Object.assign(row,inspect(t))}catch(e){row.error=String(e.message).slice(0,160)}
  if(!row.pass){failed++;console.error(difficulty,t.id,t.text,t.expect,row.grade,row.issues,row.error??'')}
  console.log(JSON.stringify(row));checked++
 }
}
console.error({checked,failed,groups:Object.fromEntries(counts)})
if(failed)process.exitCode=1
