import {applyPartBand} from './partsOfSpeech.js';
import {el,button} from './dom.js';
import {ENDING_PRESENTATION} from './endingConfig.js';
import {createEndingSequence} from './endingSequence.js';
import {buildEndingModel,actorBodySize,actorParadeMotion,cardCenter,paradePosition,cardParadeLayout} from './endingModel.js';
import {sceneAssetUrl,SCENE_ASSETS,warnAsset} from '../services/sceneAssets.js';
import {cardFinish,cardEngraving} from './cardRefinement0185.js';
import './ending.css';

const clamp=n=>Math.max(0,Math.min(1,n));
const rarity={COMMON:'일반',UNCOMMON:'고급',RARE:'희귀'};
function displayCard(card,credit=false){
 const node=el('article',{class:`ending-card word-card ${card.kind==='OPERATION'?'operation-card':''} pos-${card.category} rarity-${card.rarity} polish-${card.polish}`,dataset:{cardId:card.id,rarity:card.rarity,polish:card.polish},'aria-hidden':'true'},
  cardFinish(),el('div',{class:'card-body'},cardEngraving(),el('strong',{class:'card-word',text:card.surface}),
   credit ? (card.polish>0&&el('span',{class:'polish-badge',text:'✦ +3'}))
    : el('div',{class:'card-footline'},el('span',{class:'card-rarity-label',text:rarity[card.rarity]??''}),el('span',{class:card.polish?'polish-badge':'',text:card.polish?`${card.kind==='OPERATION'?'':'✦ '}+${card.polish}`:card.kind==='OPERATION'?'':'◇'}))));
 if(card.parts?.[0]==='MODAL')node.classList.add('pos-MODAL');
 applyPartBand(node,card.parts??[]);
 node.style.setProperty('--fit-factor',Math.max(1,card.surface.length*.58));
 return node;
}
function sentenceCards(words,{player=false}={}){
 const row=el('div',{class:'ending-word-sequence',role:'img','aria-label':words.map(w=>w[0]).join(' ')},
  words.map(([surface,category,accent],i)=>displayCard({id:'ending.word.'+i,surface,category,rarity:accent?'RARE':'COMMON',polish:accent&&!player?3:0},true)));
 if(player&&Array.from(words[2][0]).length>4)row.classList.add('long-name');
 return row;
}

/** Caller already archived FINAL50_CLEAR. State is read once, never dispatched/mutated. */
export function renderEnding(root,{state,playerName,onDone,onTitle,creatorName=ENDING_PRESENTATION.creatorName,durations,effectsOff=false,clock={}}={}){
 document.dispatchEvent(new Event('atlas:cancel-drag'));
 const model=buildEndingModel(state??{version:'0.14.0'}, {playerName}),timings={...ENDING_PRESENTATION.durations,parade:model.paradeDuration,...durations};
 const content=el('div',{class:'ending-content'}),status=el('span',{class:'sr-only',role:'status','aria-live':'polite'});
 const dialog=el('dialog',{class:'ending-overlay','aria-label':'원정 엔딩'},content,status);
 const controls=el('nav',{class:'ending-controls','aria-label':'엔딩 재생'});
 const pendingImages=new Set();
 const previousFocus=document.activeElement,media=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 let sequence,disposed=false,manualPause=false,generation=0,stageName='',frameState=null,parade=null,titleSent=false,resizeObserver,idleTimer;
 const wakeControls=()=>{
  clearTimeout(idleTimer);controls.classList.remove('is-idle');
  if(!manualPause&&!disposed)idleTimer=setTimeout(()=>controls.classList.add('is-idle'),2500);
 };
 const reduced=()=>effectsOff||media?.matches;
 const cleanParade=()=>{if(!parade)return;parade.dispose();parade=null;};
 const cleanup=()=>{
  if(disposed)return;disposed=true;generation++;sequence?.dispose();cleanParade();resizeObserver?.disconnect();clearTimeout(idleTimer);
  for(const image of pendingImages){image.onload=null;image.onerror=null;image.removeAttribute('src');}pendingImages.clear();
  document.removeEventListener('visibilitychange',visibility);window.removeEventListener('resize',resize);document.removeEventListener('atlas:viewport',resize);media?.removeEventListener?.('change',motionChange);
  dialog.remove();if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
 };
 const finish=()=>{if(disposed)return;cleanup();onDone?.();};
 const fail=error=>{console.warn('Ending presentation unavailable:',error);queueMicrotask(finish);};
 const visibility=()=>document.hidden?sequence?.pause('visibility'):sequence?.resume('visibility');
 const resize=()=>{if(!disposed){parade?.measure();if(frameState)paint(frameState);}};
 const motionChange=()=>{dialog.classList.toggle('ending-still',reduced());if(stageName==='parade'){const f=frameState;enter('parade');if(f)paint(f);}};
 const skip=button('건너뛰기',()=>sequence?.skip(),'secondary ending-skip',{id:'skip-ending'});
 const pause=button('일시정지',()=>{manualPause=!manualPause;wakeControls();pause.textContent=manualPause?'계속':'일시정지';pause.setAttribute('aria-pressed',String(manualPause));if(manualPause)sequence?.pause();else sequence?.resume();},'secondary',{id:'pause-ending','aria-pressed':'false'});
 const speed=button('1×',()=>sequence?.setSpeed(sequence.current.speed===1?2:1),'secondary',{id:'ending-speed','aria-label':'행진 배속'});
 speed.hidden=true;controls.append(speed,pause,skip);dialog.append(controls);
 for(const event of ['pointermove','pointerdown','keydown','focusin'])dialog.addEventListener(event,wakeControls);
 dialog.addEventListener('cancel',event=>{event.preventDefault();sequence?.skip();});dialog.addEventListener('close',()=>sequence?.skip());

 function background(target,path){
  const token=generation,url=sceneAssetUrl(path);if(!url)return;
  const image=new Image();pendingImages.add(image);image.decoding='async';image.onload=async()=>{try{await image.decode();}catch{}pendingImages.delete(image);if(!disposed&&generation===token&&target.isConnected)target.style.backgroundImage=`url("${url}")`;};
  image.onerror=()=>{pendingImages.delete(image);if(!disposed&&generation===token){target.dataset.failed='true';warnAsset(url);}};image.src=url;
  return ()=>{image.onload=null;image.onerror=null;image.removeAttribute('src');pendingImages.delete(image);};
 }
 function createParade(){
  const back=el('div',{class:'ending-parade-backgrounds','aria-hidden':'true'}),label=el('h2',{class:'ending-region'}),monsters=el('div',{class:'ending-monster-track','aria-hidden':'true'}),cards=el('div',{class:'ending-card-track','aria-hidden':'true'});
  const panel=el('section',{class:'ending-parade',dataset:{cardRows:model.cardRows}},back,label,monsters,cards);content.append(panel);
  const actorNodes=new Map(),cardNodes=new Map(),backgrounds=new Map();let width=0,monsterHeight=0,currentRegion=-1,actorMotion,cardLayout;
  const measure=()=>{
   width=monsters.clientWidth;monsterHeight=monsters.clientHeight;
   actorMotion=actorParadeMotion(model.actors,timings.parade,model.stages.length,width,monsterHeight);
   cardLayout=cardParadeLayout(width,cards.clientHeight,model.cards.length,timings.parade,model.cardRows);
   for(const actor of model.actors){const node=actorNodes.get(actor.enemyId);if(node)fit(node,actor);}
   for(const [i,card]of model.cards.entries()){const node=cardNodes.get(card.id);if(node)fitCard(node,i);}
  };
  function fitCard(node,i){
   const {width:w,height:h,rowGap}=cardLayout;
   node.style.setProperty('--ending-card-width',w+'px');node.style.width=w+'px';node.style.height=h+'px';node.style.top=((i%model.cardRows)*(h+rowGap))+'px';
  }
  const remove=(map,key)=>{const n=map.get(key);if(!n)return;n.querySelectorAll('img').forEach(i=>{i.onload=null;i.onerror=null;i.removeAttribute('src');});n.remove();map.delete(key);};
  const actorNode=actor=>{
   const fallback=el('span',{class:'ending-monster-fallback',text:actor.name});
   const art=el('div',{class:'ending-monster-art',style:`transform:scaleX(${actor.flipX?-1:1})`}),float=el('div',{class:'ending-monster-float'},art,fallback),node=el('div',{class:'ending-parade-actor',dataset:{enemyId:actor.enemyId,battleNumber:actor.battleNumber,flipX:String(actor.flipX)}},float);
   if(actor.idle){const image=el('img',{alt:'',decoding:'async'});image.onload=()=>{if(disposed||!node.isConnected)return;fallback.hidden=true;fit(node,actor);node.dataset.loaded='true';};image.onerror=()=>{if(disposed||!node.isConnected)return;image.hidden=true;fallback.hidden=false;node.dataset.failed='true';warnAsset(image.src);};art.append(image);image.src=sceneAssetUrl(actor.idle);}
   fit(node,actor);monsters.append(node);actorNodes.set(actor.enemyId,node);return node;
  };
  function fit(node,actor){
   const b=actor.bounds??[100,100,0,0,100,100],{width:w,height:h,unit}=reduced()?actorBodySize(actor,width,monsterHeight,true):actorMotion.get(actor.enemyId);
   node.style.width=w+'px';node.style.height=h+'px';node.style.top=(monsterHeight-h)/2+'px';
   const image=node.querySelector('img');if(image){const iw=image.naturalWidth||b[0],ih=image.naturalHeight||b[1];image.style.width=iw*unit+'px';image.style.height=ih*unit+'px';image.style.left=((b[0]-iw)/2-b[2])*unit+'px';image.style.top=((b[1]-ih)-b[3])*unit+'px';}
  }
  function paintParade(frame){
   const total=frame.duration,time=frame.stageTime,stageCount=Math.max(1,model.stages.length),margin=Math.min(3000,total*.1),segment=(total-margin*2)/stageCount;
   const region=Math.max(0,Math.min(stageCount-1,Math.floor((time-margin)/segment))),stage=model.stages[region];
   if(region!==currentRegion){
    currentRegion=region;
    label.replaceChildren(el('span',{text:'REGION '+String(region+1).padStart(2,'0')}),`✦ ${stage?.name??'여정'} ✦`);
    status.textContent=`여정의 행진 · ${stage?.name??''}`;panel.dataset.stageId=stage?.id??'';
   }
   const transition=clamp((time-(margin+(region+1)*segment)+900)/900);
   for(const index of [region,Math.min(stageCount-1,region+1)])if(!backgrounds.has(index)&&model.stages[index]){const n=el('div',{class:'ending-parade-background'});back.append(n);backgrounds.set(index,n);n.cleanup=background(n,model.stages[index].background);}
   for(const [index,n]of backgrounds){if(index<region||index>region+1){n.cleanup?.();n.remove();backgrounds.delete(index);continue;}n.style.opacity=index===region?'1':String(transition);n.style.transform=reduced()?'none':`translateX(${-2*clamp((time-margin-region*segment)/segment)}%)`;}
   const wanted=new Set();
   for(const actor of model.actors){
    const {center,travel,width:w,height:h}=actorMotion.get(actor.enemyId),pos=paradePosition(time,center,travel,width,w);
    if(reduced()?actor.stageIndex!==region:time<center-travel/2-1000||pos.progress>1.05)continue;
    wanted.add(actor.enemyId);const node=actorNodes.get(actor.enemyId)??actorNode(actor);
    if(reduced()){
     const col=actor.localIndex,count=actor.stageCount;node.style.transform=`translateX(${width*(col+.5)/count}px) translateX(-50%)`;node.style.opacity='1';node.querySelector('.ending-monster-float').style.transform='none';
     // fit() reserves one share of the row for each complete static stage group.
    }else{
     node.style.transform=`translateX(${pos.x-w/2}px)`;
     const amplitude=Math.min(width<600?6:10,h*.03),phase=actor.battleNumber*.87,period=3000+(actor.battleNumber%5)*180;
     node.querySelector('.ending-monster-float').style.transform=`translateY(${Math.sin(frame.activeTime/period*Math.PI*2+phase)*amplitude}px)`;
    }
   }
   for(const key of actorNodes.keys())if(!wanted.has(key))remove(actorNodes,key);
   const desired=new Set(),rows=model.cardRows,{width:w,travel}=cardLayout;
   const staticCount=Math.max(1,Math.floor(width/(w+8))*rows),groups=Math.max(1,Math.ceil(model.cards.length/staticCount)),group=Math.min(groups-1,Math.floor(clamp(time/total)*groups));
   for(const [i,card]of model.cards.entries()){
    const center=cardCenter(i,model.cards.length,total,rows),pos=paradePosition(time,center,travel,width,w);
    if(reduced()?Math.floor(i/staticCount)!==group:pos.progress<-.05||pos.progress>1.05)continue;
    desired.add(card.id);const node=cardNodes.get(card.id)??displayCard(card);if(!cardNodes.has(card.id)){fitCard(node,i);cards.append(node);cardNodes.set(card.id,node);}
    if(reduced()){const col=Math.floor((i%staticCount)/rows),columns=Math.min(Math.floor(width/(w+8)),Math.ceil(Math.min(staticCount,model.cards.length-group*staticCount)/rows));node.style.transform=`translateX(${(width-columns*(w+8))/2+col*(w+8)}px)`;node.style.opacity='1';}
    else node.style.transform=`translateX(${pos.x-w/2}px)`;
   }
   for(const key of cardNodes.keys())if(!desired.has(key))remove(cardNodes,key);
  }
  measure();return {paint:paintParade,measure,dispose(){for(const key of actorNodes.keys())remove(actorNodes,key);for(const key of cardNodes.keys())remove(cardNodes,key);for(const n of backgrounds.values())n.cleanup?.();backgrounds.clear();panel.remove();}};
 }
 function enter(stage){
  if(stage!=='parade'&&document.activeElement===speed)pause.focus({preventScroll:true});
  generation++;cleanParade();stageName=stage;dialog.dataset.stage=stage;dialog.classList.toggle('ending-still',reduced());content.replaceChildren();speed.hidden=stage!=='parade';
  const labels={fade:'마지막 일격의 여운',dark:'마지막 문장',title:'Syntax Atlas',parade:'여정의 행진',sentence:'You made it!',message:'여정의 말',player:'플레이어',credits:'제작자',return:'귀환'};status.textContent=labels[stage]??stage;
  if(stage==='dark')content.append(el('p',{class:'ending-prelude',text:ENDING_PRESENTATION.prelude}));
  if(stage==='title'){content.append(el('h1',{text:ENDING_PRESENTATION.title}));if(!titleSent){titleSent=true;onTitle?.();}}
  if(stage==='parade')parade=createParade();
  if(stage==='sentence'){const row=sentenceCards([['You','PRONOUN'],['made','VERB'],['it','PRONOUN']]);row.append(el('span',{class:'ending-exclamation',text:'!','aria-hidden':'true'}));content.append(row);}
  if(stage==='message')content.append(...ENDING_PRESENTATION.messageParagraphs.map(lines=>el('p',{class:'ending-message'},lines.map(line=>el('span',{text:line})))));
  if(stage==='player')content.append(sentenceCards([['Played','VERB'],['by','PREPOSITION'],[model.playerName,'NOUN',true]],{player:true}));
  if(stage==='credits')content.append(el('h2',{class:'ending-credit-role',text:ENDING_PRESENTATION.creatorRole}),sentenceCards([['Made','VERB'],['by','PREPOSITION'],[creatorName,'NOUN',true]]),el('p',{class:'ending-teacher',text:ENDING_PRESENTATION.teacherName}),el('p',{class:'ending-thanks',text:ENDING_PRESENTATION.thanks}));
  if(stage==='return'){const panel=el('div',{class:'ending-homecoming','aria-hidden':'true'});content.append(panel);background(panel,SCENE_ASSETS.ending?.background??'assets/ending/background.png');}
 }
 function paint(frame){
  if(disposed)return;frameState=frame;dialog.dataset.progress=String(frame.progress);dialog.dataset.paused=String(frame.paused);dialog.style.setProperty('--ending-progress',frame.progress);
  if(speed.textContent!==`${frame.speed}×`)speed.textContent=`${frame.speed}×`;
  if(frame.stage==='parade'){parade?.paint(frame);return;}
  const p=frame.progress;
  if(frame.stage==='fade'){dialog.style.backgroundColor=`rgb(5 14 22 / ${clamp(p)})`;return;}
  dialog.style.backgroundColor='#050e16';
  if(frame.stage==='sentence')content.querySelectorAll('.ending-card,.ending-exclamation').forEach((n,i)=>{n.style.opacity=String(reduced()?1:clamp((p-i*.19)*6));n.style.transform=reduced()?'none':`translateY(${(1-clamp((p-i*.19)*6))*18}px)`;});
  if(frame.stage==='message')content.querySelectorAll('.ending-message').forEach((n,i)=>n.style.opacity=String(reduced()?1:clamp((p-i/3)/.125)*clamp((1-p)/.125)));
  if(frame.stage==='credits'){const teacher=content.querySelector('.ending-teacher'),thanks=content.querySelector('.ending-thanks');teacher.style.opacity=String(reduced()?1:clamp((p-.28)*5));thanks.style.opacity=String(reduced()?1:clamp((p-.56)*5));}
 }
 root.append(dialog);dialog.showModal();pause.focus({preventScroll:true});wakeControls();
 document.addEventListener('visibilitychange',visibility);window.addEventListener('resize',resize);document.addEventListener('atlas:viewport',resize);media?.addEventListener?.('change',motionChange);
 if(globalThis.ResizeObserver){resizeObserver=new ResizeObserver(resize);resizeObserver.observe(dialog);}
 try{sequence=createEndingSequence({...clock,durations:timings,onComplete:finish,onStage:stage=>{try{enter(stage);}catch(error){fail(error);}},onFrame:frame=>{try{paint(frame);}catch(error){fail(error);}}});visibility();}catch(error){fail(error);}
 cleanup.sequence=sequence;cleanup.model=model;return cleanup;
}
