import {roundsForRun} from '../data/stages.js';
import {hasFinaleCampaign} from '../data/campaignFeatures.js';
import {resolvePresentationRegion} from './presentationRegion.js';
import {SCENE_ASSETS} from './sceneAssets.js';
const finalTracks=Object.freeze({'boss.final.surface':'stage.final.48','boss.final.deep':'stage.final.49','boss.final.universal':'stage.final.50'});
const finalTrack=id=>typeof id==='string'&&Object.hasOwn(finalTracks,id)?finalTracks[id]:'stage.final';
const completed=run=>run?.status==='CONTENT_COMPLETE'&&run.clearKind==='FINAL_CLEAR'&&run.progress?.contentBoundary==='FINAL50_CLEAR'&&run.progress.stageId==='stage.final'&&run.progress.battleNumber===50;
/** Music keys are presentation-only; actual enemy identity takes precedence. */
export function resolveMusicContext(route,run,preparation=null){
  if(route!=='#game'||!run)return route==='#sandbox'?null:'lobby';
  if(completed(run))return 'ending';
  const region=resolvePresentationRegion(run);
  if(region!=='stage.final')return region;
  const {roundIndex,battleNumber}=run.progress;
  if(run.status==='BATTLE'){
    const enemy=run.combat?.enemyState;
    // New snapshots distinguish the encounter id from the enemy. Never guess past an explicit unknown id.
    if(enemy?.enemyId!=null)return finalTrack(enemy.enemyId);
    if(Object.hasOwn(finalTracks,enemy?.id))return finalTrack(enemy.id); // legacy boss id
  }
  if(!hasFinaleCampaign(run)||!Number.isInteger(roundIndex))return region;
  const rounds=roundsForRun(run),current=rounds[roundIndex];
  if(!current)return region;
  // The region introduction and the first panorama share STAGE_INTRO. Only the UI gate opens the latter.
  if(run.status==='STAGE_INTRO'&&roundIndex===0&&preparation?.encounterIndex===0)return finalTrack(current.enemyId);
  if(current.battleNumber!==battleNumber)return region;
  if(run.status==='BETWEEN_BATTLES')return finalTrack(rounds[roundIndex+1]?.enemyId);
  const legacyId=run.combat?.enemyState?.id;
  if(run.status==='BATTLE'&&(legacyId==null||legacyId===current.id))return finalTrack(current.enemyId);
  return region;
}
export const musicManifest=Object.freeze({
  ...Object.fromEntries(Object.entries(SCENE_ASSETS).filter(([,v])=>v.bgm).map(([id,v])=>[id,v.bgm])),
  ...Object.fromEntries(Object.entries(finalTracks).map(([enemy,key])=>[key,SCENE_ASSETS['stage.final'].bgmByEnemy[enemy]])),
});

/** Region requests are immediate; AudioManager owns the playback-clock sequence. */
export function createMusicDirector(audio){
 let key=null,target=null,owner=null,endingFade=null;
 const request=(route,run,session,next,forceSequence=false)=>{
   const nextKey=`${route==='#game'?run?.runId??'':route}:${next}`;
   if(nextKey===key&&owner===session)return;
   const prior=target,changedSession=owner!==session;key=nextKey;target=next;owner=session;
   const regional=!changedSession&&prior?.startsWith('stage.')&&next?.startsWith('stage.');
   const finale=forceSequence||prior==='ending'||next==='ending';
   audio.setBgmAsset(next,musicManifest,{sequential:prior!==next&&!!(regional||finale)});
 };
 const result=(run,session)=>{endingFade=null;request('#game',run,session,'ending',true);};
 return {
   sync(route,run,session=null,preparation=null){
     if(endingFade&&route==='#game'&&endingFade.runId===run?.runId&&endingFade.owner===session)return;
     endingFade=null;request(route,run,session,resolveMusicContext(route,run,preparation));
   },
   beginEnding(run,session=null){
     if(endingFade?.runId===run?.runId&&endingFade?.owner===session)return;
     endingFade={runId:run?.runId,owner:session};request('#game',run,session,null,true);
   },
   endingTitle(run,session=null){
     // Abandoned ending callbacks must not replace lobby/new-run music.
     if(!endingFade||endingFade.runId!==run?.runId||endingFade.owner!==session)return;
     result(run,session);
   },
   endingResult(run,session=null){result(run,session);},
   cancel(){audio.cancelBgmTransition?.();key=null;target=null;owner=null;endingFade=null;},
   get pending(){return !!audio.bgmTransition;},
 };
}
