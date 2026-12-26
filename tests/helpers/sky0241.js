import {freezePreBeta,freeze094} from './pre-beta.js';
import {RunController} from '../../src/game/runController.js';
import {newProfile,validateRunState} from '../../src/services/localStore.js';
import {registryForVersion} from '../../src/data/language/index.js';
import {TIME_PACKS} from '../../src/data/language/timeLanguage.js';
import {grantStage2Entry,createShop,closeShop} from '../../src/game/shop.js';
import {grantStage3Entry} from '../../src/game/timeCanyon.js';
import {grantStage4Entry,getStage4EntryChoice} from '../../src/game/skyIslands.js';
import {checked,assignSentence} from './waterways-state.js';

// Assign only the route and inventory. Production generates the encounter,
// resolves each card snapshot, then validates the actual save on reload.
export function skyBattle(roundIndex=4,legacy=false){
 const c=new RunController({profile:{...newProfile('Sky'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true}});
 checked(c,{type:'NEW_RUN',config:{seed:'sky.241'}});
 const s=c.getState();
 if(legacy)freezePreBeta(s);
 else freeze094(s);
 s.milestoneIds=['STAGE1_CLEAR','STAGE2_CLEAR','STAGE3_CLEAR'];
 s.eligibility.runOwnUnlocks=['pack.svoo','rune.svoo','rune.humanSubject',...TIME_PACKS,'pack.clauseLink'];
 s.runes.slotLimit=4;
 for(const [i,n] of [[2,4],[3,8],[4,13]]){
  s.progress={stageId:'stage.0'+i,roundIndex:0,battleNumber:n,contentBoundary:null};
  if(i!==3){createShop(s);s.status='SHOP';closeShop(s,s.shop.shopId);s.status='STAGE_INTRO';}
  if(i===2)grantStage2Entry(s);
  if(i===3)grantStage3Entry(s);
  if(i===4){
   const choice=getStage4EntryChoice(s);
   grantStage4Entry(s,{connectorCardDefId:choice?'card.and':null});
   if(choice)s.entryChoice={...choice,pending:false,selectedCardDefId:'card.and'};
  }
 }
 s.progress.roundIndex=roundIndex;s.progress.battleNumber+=roundIndex;
 c._beginBattle(s);c._state=s;
 validateRunState(s,registryForVersion(s));
 return c;
}
export function reload(c){
 const s=JSON.parse(JSON.stringify(c.getState()));
 validateRunState(s,registryForVersion(s));
 return new RunController({profile:c.getProfile(),initialState:s});
}
export function submit(c,text){
 const ids=assignSentence(c,text);
 const command={type:'SUBMIT',expectedRevision:c.getState().revision};
 const r=checked(c,command).resolution;
 if(c.dispatch(command).ok)throw Error('Duplicate submission');
 checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
 return {ids,r};
}
