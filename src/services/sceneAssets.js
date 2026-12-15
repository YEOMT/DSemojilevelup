import {assetUrl} from './assets.js';
import {prepareImages,warmImages} from './imagePreparation.js';
import {LATER_MONSTER_ASSETS} from './monsterAssetsLater.js';

// Original user files. Presentation metadata never enters a RunState or RNG stream.
export const SCENE_ASSETS = Object.freeze({
  lobby:{background:'assets/lobby/background.png',bgm:'assets/lobby/bgm.mp3',position:'50% 50%'},
  shop:{background:'assets/shop/background.png',position:'50% 50%'},
  defeat:{background:'assets/defeat/background.png',position:'var(--defeat-focus,50% 50%)'},
  ending:{background:'assets/ending/background.png',bgm:'assets/ending/bgm.mp3',position:'65% 50%'},
  hall:{background:'assets/hall/background.png',position:'50% 50%'},
  'stage.01':{entry:'assets/stages/stage-01/entry.png',combat:'assets/stages/stage-01/combat.png',bgm:'assets/stages/stage-01/bgm.mp3',position:'50% 60%'},
  'stage.02':{entry:'assets/stages/stage-02/entry.png',combat:'assets/stages/stage-02/combat.png',bgm:'assets/stages/stage-02/bgm.mp3',position:'50% 60%'},
  'stage.03':{entry:'assets/stages/stage-03/entry.png',combat:'assets/stages/stage-03/combat.png',bgm:'assets/stages/stage-03/bgm.mp3',position:'50% 60%'},
  'stage.04':{entry:'assets/stages/stage-04/entry.png',combat:'assets/stages/stage-04/combat.png',bgm:'assets/stages/stage-04/bgm.mp3',position:'50% 60%'},
  'stage.05':{entry:'assets/stages/stage-05/entry.png',combat:'assets/stages/stage-05/combat.png',bgm:'assets/stages/stage-05/bgm.mp3',position:'50% 60%'},
  'stage.06':{entry:'assets/stages/stage-06/entry.png',combat:'assets/stages/stage-06/combat.png',bgm:'assets/stages/stage-06/bgm.mp3',position:'50% 60%'},
  'stage.07':{entry:'assets/stages/stage-07/entry.png',combat:'assets/stages/stage-07/combat.png',bgm:'assets/stages/stage-07/bgm.mp3',position:'50% 60%'},
  'stage.08':{entry:'assets/stages/stage-08/entry.png',combat:'assets/stages/stage-08/combat.png',bgm:'assets/stages/stage-08/bgm.mp3',position:'50% 60%'},
  'stage.09':{entry:'assets/stages/stage-09/entry.png',combat:'assets/stages/stage-09/combat.png',bgm:'assets/stages/stage-09/bgm.mp3',position:'50% 60%'},
  'stage.10':{entry:'assets/stages/stage-10/entry.png',combat:'assets/stages/stage-10/combat.png',bgm:'assets/stages/stage-10/bgm.mp3',position:'50% 60%'},
  'stage.final':{entry:'assets/stages/stage-11/entry.png',position:'50% 60%',bgmByEnemy:Object.freeze({
    'boss.final.surface':'assets/stages/stage-11/48_bgm.mp3',
    'boss.final.deep':'assets/stages/stage-11/49_bgm.mp3',
    'boss.final.universal':'assets/stages/stage-11/50_bgm.mp3',
  }),combatByEnemy:Object.freeze({
    'boss.final.surface':'assets/stages/stage-11/48_combat.png',
    'boss.final.deep':'assets/stages/stage-11/49_combat.png',
    'boss.final.universal':'assets/stages/stage-11/50_combat.png',
  })},
});
// Union of idle/hit alpha bounds in the ORIGINAL canvases: [width,height,left,top,right,bottom].
// These bounds fit the visual layer only; neither image is cropped or altered.
const pair=(stage,number,scale,bounds,motion='float')=>({idle:`assets/stages/${stage}/monsters/${number}_idle.png`,hit:`assets/stages/${stage}/monsters/${number}_hit.png`,scale,bounds,anchor:'50% 100%',motion});
export const MONSTER_ASSETS=Object.freeze({
  ...LATER_MONSTER_ASSETS,
  'enemy.stage1.01':pair('stage-01','01',1.848,[1254,1254,248,251,1032,1048]),
  'enemy.stage1.02':pair('stage-01','02',1.8,[1254,1254,193,293,1166,1015],'breathe'),
  'boss.stage1':{...pair('stage-01','03',1.5,[1254,1254,36,47,1248,1207],'breathe'),impactAnchor:[.52,.5]},
  'enemy.stage2.01':pair('stage-02','04',1.8,[1254,1254,125,222,1162,1091]),
  'enemy.stage2.02':pair('stage-02','05',1.65,[1536,1024,122,93,1499,930],'breathe'),
  'enemy.stage2.03':pair('stage-02','06',1.7,[1254,1254,136,130,1186,1120]),
  'boss.stage2':{...pair('stage-02','07',1.5,[1254,1254,12,76,1250,1199],'breathe'),impactAnchor:[.55,.45]},
});
export const sceneAssetUrl=path=>path?assetUrl('file',{file:path}):null;
export const sceneBackgroundPath=(scene,kind,enemyId)=>kind==='combat'?SCENE_ASSETS[scene]?.combatByEnemy?.[enemyId]??SCENE_ASSETS[scene]?.combat:SCENE_ASSETS[scene]?.[kind];
const warned=new Set();
export function warnAsset(url){if(!warned.has(url)){warned.add(url);console.warn('Optional scene asset unavailable:',url);}}
export function monsterAssetFor(enemyId,bossState){
 const art=MONSTER_ASSETS[enemyId];if(!art?.states)return art;
 // Only the engine's broken flags choose the core view. HP percentages never do.
 const remaining=bossState?.id==='TIME_GOLEM'&&Array.isArray(bossState.phases)?bossState.phases.filter(p=>!p.broken).length:3;
 const stateKey=String(Math.max(0,Math.min(3,remaining)));
 return {...art,...art.states[stateKey],stateKey};
}
function imageUrls(scene,kind,enemyId,art){
 return {background:sceneAssetUrl(sceneBackgroundPath(scene,kind,enemyId)),idle:sceneAssetUrl(art?.idle),hit:sceneAssetUrl(art?.hit)};
}

export function warmSceneImages(owner,next,after){
 if(!next)return;
 const {stage,kind,enemyId}=next;
 const {background,idle,hit}=imageUrls(stage,kind,enemyId,monsterAssetFor(enemyId));
 const memory=owner.ownerDocument.defaultView?.navigator.deviceMemory;
 return warmImages(owner,[background,idle,memory<=2?null:hit].filter(Boolean),after);
}

export function prepareSceneImages(scene,enemyId,kind='combat',bossState,{preview=false}={}){
 const art=monsterAssetFor(enemyId,bossState);
 const urls=imageUrls(scene,kind,enemyId,art);
 const retain=preview?urls.hit:null;
 if(preview)delete urls.hit;
 return prepareImages([scene,enemyId,kind,art?.stateKey,preview].join(':'),urls,retain);
}

/** Backgrounds paint behind existing boxes; their natural dimensions cannot affect layout. */
export function sceneBackdrop(parent,scene,kind,{full=false,next,prepared=prepareSceneImages(scene,null,kind)}={}){
  const art=SCENE_ASSETS[scene],url=prepared.assets.background?.url;if(!url)return;
  const layer=parent.ownerDocument.createElement('div');layer.className=full?'scene-backdrop scene-backdrop-full':'scene-backdrop';layer.setAttribute('aria-hidden','true');
  layer.style.backgroundPosition=art.position;parent.prepend(layer);
  let alive=true;
  const painted=Promise.all([prepared.assets.background.promise,prepared.gate]).then(([ok])=>{
    if(!alive||!layer.isConnected)return;
    if(ok){layer.style.backgroundImage=`url("${url}")`;layer.dataset.ready='true';}else warnAsset(url);
    return ok;
  });
  const stop=warmSceneImages(layer,next,painted);
  layer.cleanup=()=>{alive=false;stop?.();};
  return layer;
}
