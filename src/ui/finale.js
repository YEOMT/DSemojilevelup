import {el,button,modal} from './dom.js';
import {starterBadge,runBadge} from './starterDeckArt.js';
import {applyStageTheme} from './theme.js';
import {finaleTaskLabel} from '../game/finaleTasks.js';
import {runeForVersion} from '../data/runes.js';
import {rulesetForVersion,LOCAL_LEADERBOARD_LABEL,LOCAL_LEADERBOARD_NOTICE,MEMORY_LEADERBOARD_NOTICE} from '../services/clearLeaderboard.js';
import {sceneBackdrop} from '../services/sceneAssets.js';
import {endingPermanentDeck} from './endingModel.js';
import {stageDisplayName} from './displayText.js';
import {STAGE_BY_ID} from '../data/stages.js';
import {isFinalEndingResult} from './endingEligibility.js';

/** Displays committed mechanics only; never evaluates the player's edited sentence. */
export function finaleStatusText(bossState,run){
  const m=bossState;if(!m)return '';
  if(m.id==='FINALE_SURFACE')return `${m.layersRemaining?`방어막 ${m.layersRemaining}겹 · ${finaleTaskLabel(m.activeTask)}`:'방어막 모두 해제'} · 생존 턴 종료 회복 +400`;
  if(m.id==='FINALE_DEEP'){
    const rune=run?.runes?.instances?.[m.sealedRuneInstanceId]??m.orderedSealTargets?.find(r=>r.instanceId===m.sealedRuneInstanceId);
    const name=rune?runeForVersion(rune.runeId,run?.version??'0.11.0')?.nameKo:'공격 룬';
    const count=m.orderedSealTargets?.length??0,progress=count?`해방 ${m.completedRuneSeals??0}/${count} · `:'';
    const active=m.sealedRuneInstanceId?`${name} 봉인 · 주절 ${finaleTaskLabel(m.activeTask)} → 해방 ×1.25`:m.pendingNextRuneSeal?'다음 턴에 다음 룬 봉인':'룬 봉인 없음';
    return `${progress}${active} · 매 턴 손패 단어 최대 2장 배치 봉인`;
  }
  if(m.id==='FINALE_UNIVERSAL')return '모든 방해 해제 · 문장의 위력으로 돌파하세요';
  return '';
}

import {versionLabel} from '../appVersion.js';
import {difficultyLabel} from '../../shared/hallLocalContract.js';
export function versionNote(version,rulesetId,starterDeckId,viewer=null){
  return el('small',{class:'device-version',text:(version?versionLabel(version)+' · ':'')+difficultyLabel(rulesetId)},starterBadge(starterDeckId,viewer));
}
function recordRow(record,rank,appVersion=null,viewer=null){
  const best=record.bestAttackSnapshot;
  return el('details',{class:'finale-ranking-entry',dataset:{playerId:record.playerId,clearId:record.clearId}},
    el('summary',{},el('strong',{text:`${rank}  ${record.displayName}`},versionNote(appVersion,record.rulesetId,record.starterDeckId,viewer)),el('span',{class:'finale-ranking-line',text:`${best.finalPower.toLocaleString()}점 · ${best.sentenceText}`})),
    el('p',{class:'finale-full-sentence',text:best.sentenceText}),el('small',{text:`달성 전투 ${best.battleNumber} · 실제 제출 문장`}));
}


/** The local tab and the standalone leaderboard share one read-only renderer. */
export async function renderClearLeaderboard(content,repository,{profile,memory=false,version='0.15.0',embedded=false,clears}={}){
  const local=repository.mode==='LOCAL',sessionOnly=memory||repository.persistence==='MEMORY';
  if(!local&&repository.connected===false){content.replaceChildren(el('p',{text:'공용 랭킹 미연결'}));return;}
  const result=el('div',{'aria-live':'polite'});
  if(local){
    content.replaceChildren(el('div',{class:'clear-controls'},el('h3',{text:'완주 기록 · 상위 20명'})),
      !embedded?el('p',{class:'helper',text:LOCAL_LEADERBOARD_NOTICE}):'',
      sessionOnly?el('p',{class:'helper finale-memory-notice',text:MEMORY_LEADERBOARD_NOTICE}):'',result);
    result.textContent='클리어 기록을 읽는 중입니다.';
    try{
      const {entries,own}=await repository.deviceBoard(profile?.playerId,clears);
      const position=entries.findIndex(row=>row.record.playerId===profile?.playerId);
      const best=own?.record.bestAttackSnapshot;
      result.replaceChildren(...[
        own&&el('p',{class:'finale-own-rank',text:`클리어 완료 · ${position<0?'Top20 밖':(position+1)+'위'} · 개인 최고 ${best.finalPower.toLocaleString()}점`},position<0&&versionNote(own.appVersion,own.record.rulesetId,own.record.starterDeckId,profile)),
        own&&position<0&&el('p',{class:'finale-full-sentence',text:best.sentenceText}),
        entries.length?el('div',{class:'finale-ranking-list'},entries.map(({record,appVersion},i)=>recordRow(record,i+1,appVersion,profile))):
          el('p',{text:'아직 등록된 50전투 클리어 기록이 없습니다.'}),
      ].filter(Boolean));
    }catch(error){result.textContent='클리어 기록을 읽지 못했습니다. '+error.message;}
    return;
  }
  content.replaceChildren(result);
  try{
    const entries=await repository.listTop({rulesetId:rulesetForVersion(version),limit:20});
    result.replaceChildren(...entries.slice(0,20).map((entry,index)=>recordRow(entry,index+1,null,profile)));
  }catch{result.textContent='공용 클리어 기록을 읽지 못했습니다.';}
}

export async function openClearLeaderboard(repository,options={}){
  const content=el('section',{class:'finale-leaderboard'});
  const view=modal(repository.mode==='LOCAL'?LOCAL_LEADERBOARD_LABEL:'공용 클리어 랭킹',content,
    {wide:true,onClose:options.onClose,actions:options.onClose?[button('명예의 전당으로 돌아가기',()=>view.close(),'secondary')]:undefined});
  await renderClearLeaderboard(content,repository,options);
  return view;
}

// Fit the actual rendered glyphs, including spaces. Only the text viewport
// scrolls and the buttons live beside it, so neither endpoint is obscured.
function bestSentence(text){
  const words=el('span',{text}),line=el('p',{class:'finale-full-sentence',lang:'en'},words);
  const previous=button('‹',()=>move(-1),'secondary',{'aria-label':'문장 왼쪽으로 이동',hidden:true});
  const next=button('›',()=>move(1),'secondary',{'aria-label':'문장 오른쪽으로 이동',hidden:true});
  const row=el('div',{class:'finale-sentence-row'},previous,line,next);
  let observer,alive=true,measuredWidth;
  function update(){
    previous.disabled=line.scrollLeft<1;
    next.disabled=line.scrollWidth-line.clientWidth-line.scrollLeft<1;
  }
  function move(direction){
    line.scrollLeft+=direction*Math.max(1,Math.floor(line.clientWidth*.8));update();
  }
  line.addEventListener('scroll',update);
  line.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    switch(event.key){
      case 'Home':line.scrollLeft=0;break;
      case 'End':line.scrollLeft=line.scrollWidth;break;
      case 'ArrowLeft':move(-1);break;
      case 'ArrowRight':move(1);break;
      default:return;
    }
    event.preventDefault();update();
  });
  function fit(){
    if(!alive||!row.isConnected||!row.clientWidth)return;
    measuredWidth=row.clientWidth;
    const style=getComputedStyle(row),minimum=parseInt(style.getPropertyValue('--sentence-min'),10);
    let low=minimum,high=parseInt(style.getPropertyValue('--sentence-max'),10),size=minimum;
    while(low<=high){
      const trial=Math.floor((low+high)/2);
      line.style.fontSize=trial+'px';
      if(words.getBoundingClientRect().width<=measuredWidth){size=trial;low=trial+1;}
      else high=trial-1;
    }
    line.style.fontSize=size+'px';
    const overflow=words.getBoundingClientRect().width>measuredWidth;
    previous.hidden=next.hidden=!overflow;
    line.tabIndex=overflow?0:-1;
    line.scrollLeft=0;update();
  }
  function mount(){
    fit();
    document.fonts?.ready.then(fit);
    if(globalThis.ResizeObserver){
      observer=new ResizeObserver(()=>{if(row.clientWidth!==measuredWidth)fit();});
      observer.observe(row);
    }
    document.addEventListener('atlas:viewport',fit);
    return ()=>{alive=false;observer?.disconnect();document.removeEventListener('atlas:viewport',fit);};
  }
  return {row,mount};
}

export function renderFinalClear(root,state,{viewer,onLobby,onSaves,onLeaderboard,onHallOfFame,onReplayEnding,registrationStatus,playerName,localSaved=false,sessionOnly=false,onRetryLocal}={}){
  applyStageTheme(state);
  const qa=state.config?.qaFixture===true,best=qa?state.finale?.qaBestAttackSnapshot:state.finale?.bestAttackSnapshot;
  const clear=isFinalEndingResult(state);
  // Archiving the completed run and keeping the local ranking are separate writes.
  const localStatus=localSaved
    ? (sessionOnly?'이 기기에 기록이 자동 저장됐습니다. 기기 랭킹은 이번 세션에만 보관합니다.':'이 기기에 기록이 자동 저장됐습니다.')
    : (sessionOnly?'이번 세션에만 보관 중':'기기 저장이 확인되지 않았습니다.');
  const sentence=best&&bestSentence(best.sentenceText);
  const header=el('header',{class:'finale-result-header'},
    el('span',{class:qa?'eyebrow finale-qa-notice':'eyebrow',text:qa?'지정 덱 QA · 랭킹 제외':clear&&localSaved?'✦ 50 / 50 CLEAR ✦':'원정 결과'}),
    el('h1',{text:'여정의 끝'}),
    el('p',{class:'finale-player',text:state.finale?.clearRecord?.displayName?.trim()||playerName?.trim()||'여행자'}),
    el('p',{class:'finale-run-summary',text:`공격 ${state.stats?.attacks??0}회 · 최종 덱 ${endingPermanentDeck(state).length}장`},runBadge(state,viewer)));
  const record=el('section',{class:'finale-best-attack'},
    el('h2',{text:'YOUR BEST SENTENCE'}),
    best?[sentence.row,el('strong',{class:'finale-best-power',text:best.finalPower.toLocaleString()}),
      el('small',{text:`${stageDisplayName(STAGE_BY_ID[best.stageId]??{id:best.stageId})||best.stageId} · ${best.battleNumber}번째 전투`})]
      :el('p',{text:'최고 문장 기록이 없습니다.'}));
  const status=el('div',{class:'finale-save-state',role:'status'},
    el('span',{class:'finale-local-status',text:localStatus}),
    el('span',{class:qa?'finale-registration':'finale-registration finale-registration-status',id:'finale-registration',text:qa?'QA 기록은 공용 랭킹에 등록하지 않습니다.':registrationStatus||'공용 명예의 전당 미연결'}),
    !localSaved&&onRetryLocal&&button('기기 기록 저장 다시 시도',onRetryLocal,'secondary',{id:'retry-ending-save'}));
  function action(id,full,short,callback){
    return callback&&el('button',{id,type:'button',class:'secondary',onclick:callback,'aria-label':full},
      el('span',{class:'long-label',text:full}),el('span',{class:'short-label',text:short}));
  }
  const actions=el('div',{class:'reward-footer flow-actions'},
    onHallOfFame?button('명예의 전당으로 →',onHallOfFame,'primary',{id:'finale-hall-of-fame'}):onLeaderboard&&button(LOCAL_LEADERBOARD_LABEL,onLeaderboard,'primary',{id:'finale-leaderboard'}),
    action('save-final-clear','슬롯에 저장','슬롯에 저장',onSaves),
    action('replay-ending','엔딩 다시보기','다시보기',onReplayEnding),
    action('finale-lobby','메인 화면으로','메인으로',onLobby));
  const panel=el('section',{class:'finale-result-panel'},el('div',{class:'finale-result-body'},header,record,status),actions);
  root.replaceChildren(el('main',{class:'result-page finale-clear'},panel));
  const backdrop=sceneBackdrop(root,'ending','background',{full:true});
  if(backdrop)backdrop.style.removeProperty('background-position');
  const release=sentence?.mount();
  return ()=>{release?.();backdrop?.cleanup?.();};
}
