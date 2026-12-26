// Assigned attacks against all 47 regional battles. The three finale fights
// use the input-only #80 campaign with the original deck, RNG and economy.
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';
import {registryForVersion} from '../src/data/language/index.js';
import {snapshotFromText} from '../src/engine/grammar/index.js';
import {cleanupTemporaryCards} from '../src/game/temporaryCards.js';
import {targetGrammarModel} from '../src/ui/targetGrammar.js';
import {playRoute} from './helpers/student091-route.js';
import {readFileSync,writeFileSync} from 'node:fs';
// Use the displayed choices, not a parallel list of right answers. As in
// the supplied checks, assign one distinct physical card per occurrence.
const c=new RunController({profile:{...newProfile('Atlas example QA'),guidedTutorialCompletedVersion:'0.2.1'}})
const act=command=>{const r=c.dispatch(command);assert.ok(r.ok,r.message||command.type);return r}
act({type:'NEW_RUN',config:{seed:'qa-022-student-examples'}})
act({type:'START_BATTLE'})
const initial=c.getState()
cleanupTemporaryCards(initial)
initial.config.qaFixture=true
initial.tutorial.visible=false
initial.combat=null
initial.eligibility.runOwnUnlocks=['pack.participial.active','pack.participial.passive','pack.relativeAdverb','pack.relative','pack.passive','pack.participles','pack.causativePerception','pack.comparison','pack.degree','pack.clauseLink','pack.svoo','pack.svoc.basic','pack.infinitive','pack.gerund','pack.corridor','pack.time.perfect','pack.time.past','pack.time.progressive','pack.time.futureWill']
const starts=[1,4,8,13,18,23,28,33,38,43]
function submit(n,text) {

 const s=structuredClone(initial),i=starts.findLastIndex(x=>n>=x)
 s.progress={stageId:'stage.'+String(i+1).padStart(2,'0'),roundIndex:n-starts[i],battleNumber:n,contentBoundary:null}
 const snap=snapshotFromText(text,{registry:registryForVersion(s)})
 assert(snap.orderedTokens.every(t=>!!t.cardDefId),text)
 const ids=snap.orderedTokens.map((t,index)=>{
   const id='qa.ex.'+n+'.'+index
   s.cardInstances[id]={instanceId:id,cardDefId:t.cardDefId,polishLevel:0,specialEffectId:null}
   s.activeCardIds.push(id)
   return id
 })
 c._beginBattle(s)
 const b=s.combat
 const used=new Set()
 b.sentenceSlots=snap.orderedTokens.map((t,j)=>{
   const frost=n===27&&(b.temporaryCardIds??[]).find(k=>!used.has(k)&&b.temporaryCardMeta[k].crystalBearing&&s.cardInstances[k].cardDefId===t.cardDefId)
   const id=frost||ids[j]
   used.add(id)
   return {cardInstanceId:id,selection:{formId:t.selectionId}}
 })
 // Put any sealed card back into the hand. No unsealing or card duplication.
 const seals=[b.enemyState.bossMechanic?.sealedCardId].filter(Boolean)
 assert(seals.every(id=>!used.has(id)),'Sealed fixture card in example')
 b.handIds=seals
 b.drawIds=[...s.activeCardIds,...(b.temporaryCardIds??[])].filter(id=>!used.has(id)&&!seals.includes(id))
 b.discardIds=[]
 b.battleDirty=true
 c._state=s
 c.undo=[]
 if(text.includes(',')){
   const k=text.split(',')[0].trim().split(/\s+/).length-1
   act({type:'SET_COMMA',afterCardInstanceId:b.sentenceSlots[k].cardInstanceId})
 }
 const r=act({type:'SUBMIT'}).resolution
 const region=r.scoreTimeline.filter(t=>t.phase==='REGION')

 act({type:'FINISH_PRESENTATION',attackId:r.attackId});
 return {region,analysis:r.analysis,resolution:r,run:s};
}

const rows=[];
for(let n=1;n<=47;n++){
 const i=starts.findLastIndex(x=>n>=x),state=structuredClone(initial);
 state.progress={stageId:'stage.'+String(i+1).padStart(2,'0'),roundIndex:n-starts[i],battleNumber:n};
 if(n===43)state.eligibility.runOwnUnlocks=state.eligibility.runOwnUnlocks.filter(k=>k!=='pack.participial.passive');
 const live=targetGrammarModel(state,{preview:true});
 const ts=live.topics;
 for(const t of [...ts,{label:'control',example:n<4?'I give you a book.':'I run.'}]){
  const {region,analysis,resolution:r}=submit(n,t.example);
  assert.equal(analysis.status,'VALID',n+' '+t.example);
  assert.equal(region.length,+(n<=47&&t.label!=='control'),n+' '+t.example);
  if(region.length)assert.equal(region[0].operand.num/region[0].operand.den,live.rate);
  const turn=c.getState().combat?.libraryTurnEnds?.at(-1);
  rows.push([n,t.label,t.example,analysis.mainFrameId,analysis.grammarHits.map(h=>h.tag).join('|'),region.length,r.finalPower,r.actualHpLoss,r.bossEffects.map(b=>b.id).join('|'),turn&&JSON.stringify([turn.hpAfterAttack,turn.hpAfterTurnEnd])]);
 }
}
const {RunController:origin}=await import('../.local-validation/beta092/base80/src/game/runController.js');
const input=readFileSync('tests/fixtures/classroom091-route.txt','utf8');
const result=playRoute('school-wednesday',input,{origin,observe:(before,r)=>{
 const n=before.progress.battleNumber;
 assert.equal(r.sentenceSnapshot.gradingPolicy,'grading.095.v1');
 if(n<48)return;
 const words=r.sentenceSnapshot.orderedTokens.map(t=>t.surface);
 const region=r.scoreTimeline.filter(e=>e.phase==='REGION');
 assert.equal(region.length,0);
 rows.push([n,'finale #80 to 095',words.join(' '),r.analysis.mainFrameId,r.analysis.grammarHits.map(h=>h.tag).join('|'),
  region.length,r.finalPower,r.actualHpLoss,r.bossEffects.map(b=>b.id).join('|'),r.surfaceResult?.heal??'']);
}});
assert.equal(result.settlements,50);
console.log(rows.length)
writeFileSync('docs/beta095/targets.csv',[['battle','target','cards','frame','hits','regionCount','power','hpLoss','boss','recovery'],...rows].map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n')+'\n')
