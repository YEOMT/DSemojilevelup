import {as095} from './legacy095.js';
// Browser and node share exactly the same controlled, explicitly assigned input.
export function harbor({RunController,newProfile,assignSentence,checked,difficulty=1,current=false,
 sentence='I give you a book.',gear=['svoo','longSentence'],level=1,stage=2}){
 const profile={...newProfile('Local'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true};
 if(difficulty===2)profile.storyClearCount=1;
 const c=new RunController({profile});
 checked(c,{type:'NEW_RUN',config:{difficulty,seed:'095.harbor',qaFixture:true}});
 const s=c.getState();
 if(!current)as095(s);
 s.progress=stage===2?{stageId:'stage.02',roundIndex:3,battleNumber:7,contentBoundary:null}:
   {stageId:'stage.01',roundIndex:0,battleNumber:1,contentBoundary:null};
 s.eligibility.runOwnUnlocks.push('pack.svoo','rune.svoo','rune.humanSubject');
 for(const [i,name] of gear.entries()){
   const instanceId='test.rune.'+i;
   s.runes.orderedInstanceIds.push(instanceId);
   s.runes.instances[instanceId]={instanceId,runeId:'rune.'+name,level};
 }
 if(gear.length>3)s.runes.slotLimit=4;
 c._beginBattle(s);
 c._state=s;
 assignSentence(c,sentence);
 return c;
}
