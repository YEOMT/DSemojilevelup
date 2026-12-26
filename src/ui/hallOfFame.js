import {el,button,modal} from './dom.js';
import {starterBadge} from './starterDeckArt.js';
import {recordTabs,trackRecordBack} from './recordTabs.js';
import {renderClearLeaderboard,versionNote} from './finale.js';
import {DIFFICULTY_RULESETS,difficultyLabel} from '../../shared/hallLocalContract.js';
import {PLAY_FEEDBACK_RULESET} from '../data/playFeedbackPolicy.js';
import {sceneBackdrop} from '../services/sceneAssets.js';
import './hallOfFame.css';

const labels={UNCONFIGURED:'공용 랭킹 준비 중',INELIGIBLE_RULESET:'이 규칙의 공용 랭킹은 지원하지 않습니다.',LOCAL_ONLY:'기기에 저장됨',OPTED_OUT:'참여 해제 · 이 기기에만 기록됩니다.',STORAGE_FAILED:'참여 설정 또는 기기 저장을 확인하지 못했습니다.',PENDING:'온라인 전송 대기',REGISTERED:'등록 완료',OUTSIDE_TOP50:'이번 기록은 등록 기준 밖',KEPT:'기존 등록 기록 유지',REJECTED:'기록을 등록하지 못했습니다'};
export function hallRegistrationLabel(status){return labels[typeof status==='string'?status:status?.state]||'';}
export const hallStatusText=hallRegistrationLabel;
const progress=record=>record.clearedBattles===50?'CLEAR':`${record.clearedBattles} / 50`;
const rankingStats=(r,index)=>['이 브라우저 기록 · ',el('span',{text:index+1+'위'}),' · ',el('span',{text:progress(r)}),' · ',el('span',{text:'최고 위력 '+r.bestDamage.toLocaleString('ko-KR')})];
const stats=record=>`${progress(record)} · 최고 위력 ${record.bestDamage.toLocaleString('ko-KR')}`;

function entryRow(record,rank,own,viewer=null){
  return el('div',{class:`hall-entry${own?' hall-own':''}`,dataset:{uid:record.uid,rank},role:'row'},
    el('div',{class:'hall-row',role:'presentation'},
      el('span',{role:'cell'},el('span',{class:'hall-rank',text:rank})),
      el('span',{class:'hall-traveler',role:'cell'},
        own&&el('small',{text:'이 브라우저 기록'}),
        button(record.displayName,event=>{
          // Keep the selected name open on tab changes. Collapsing a long
          // name on blur would shorten the table and move the last row.
          const name=event.currentTarget;
          name.setAttribute('aria-pressed',String(name.getAttribute('aria-pressed')!=='true'));
          name.focus({preventScroll:true});
        },'hall-name',{title:record.displayName,'aria-pressed':'false'}),starterBadge(record.starterDeckId,viewer)),
      el('span',{role:'cell',text:progress(record)}),
      el('strong',{role:'cell',class:'hall-damage',text:record.bestDamage.toLocaleString('ko-KR')})));
}

// Opened from records, reuse its modal shell. The original nodes retain all
// disclosure states. No second dialog or route change is needed here.
function localView(parent,onClose){
  const {dialog}=parent,original=[...dialog.children],focus=document.activeElement;
  const scroll=focus.closest('[role=tabpanel]'),top=scroll?.scrollTop;
  const content=el('div',{class:'dialog-body'});
  const cancel=event=>{event.preventDefault();close();};
  function close(){
    if(!dialog.contains(content))return;
    dialog.removeEventListener('cancel',cancel);
    dialog.removeEventListener('close',close);
    dialog.classList.replace('hall-dialog','records-dialog');
    dialog.replaceChildren(...original);
    if(scroll)scroll.scrollTop=top;
    if(dialog.open)focus.focus({preventScroll:true});
    onClose();
  }
  dialog.classList.replace('records-dialog','hall-dialog');
  dialog.replaceChildren(el('header',{class:'dialog-header'},el('h2'),button('',close,'quiet')),content);
  dialog.addEventListener('cancel',cancel);
  dialog.addEventListener('close',close);
  dialog.querySelector('button').focus();
  return {dialog,content,close};
}

export function openHallOfFame(service,{profile,rulesetId=PLAY_FEEDBACK_RULESET,repository,memory=false,
  parent,deviceOnly=!!parent,returnTo='로비',trackBack=false,onRetrySubmission,shouldContinue=()=>true,onClose}={}){
  let disposed=false,status,requested=false,retried=false,generation=0,unsubscribe;
  const refreshRegistration=async()=>{
    if(!current()||deviceOnly)return;
    const ticket=++generation;
    const next=await service.getStatus(query).catch(()=>({state:'FAILED'}));
    if(!current()||ticket!==generation)return;
    const refresh=status?.state==='PENDING'&&next.state==='REGISTERED';
    status=next;showStatus();
    if(next.state!=='PENDING')dialog.querySelector('.retry-submission')?.remove();
    if(refresh&&requested)void loadPublic(tabs.panels.get('public'));
  };
  const finish=()=>{
    if(disposed)return;
    disposed=true;
    unsubscribe?.();backdrop?.cleanup();
    leave();
  };
  const view=parent?localView(parent,finish):modal('명예의 전당',[],{wide:true,onClose:finish});
  const {dialog,content}=view;
  const leave=trackBack?trackRecordBack(view.close,onClose):()=>onClose?.();
  const current=()=>!disposed&&content.isConnected&&dialog.open&&shouldContinue();
  dialog.classList.add('hall-dialog');
  const backdrop=sceneBackdrop(dialog,'hall','background');
  const title=dialog.querySelector('h2'),closeButton=dialog.querySelector('.dialog-header button');
  title.replaceChildren(el('small',{text:'HALL OF FAME'}),'명예의 전당',el('span',{text:'가장 위대한 문장을 완성한 여행자들'}));
  closeButton.textContent=parent?'내 기록으로':returnTo+'로';
  closeButton.setAttribute('aria-label','명예의 전당 닫기 · '+closeButton.textContent);
  const query={playerId:profile?.playerId,rulesetId};
  const notices=el('div',{class:'hall-notices',role:'status'});
  const message=el('p',{class:'hall-connection'});
  const tabs=recordTabs('hall','명예의 전당',deviceOnly?[['device','내 기기 기록']]:[['public','공용 랭킹'],['device','내 기기 기록']],(key,panel)=>{
    if(!['UNCONFIGURED','FAILED'].includes(status.state))message.hidden=key==='device';
    if(key==='device'&&!panel.childElementCount)loadDevice(panel);
    if(key==='public'&&!requested)void loadPublic(panel);
  });
  const picker=el('select',{'aria-label':'공용 랭킹 난이도',class:'hall-board-select'},
    [...DIFFICULTY_RULESETS,PLAY_FEEDBACK_RULESET].map(id=>el('option',{value:id,selected:rulesetId===id,text:difficultyLabel(id)})));
  picker.addEventListener('change',async()=>{
    if(picker.value===rulesetId)return;
    const ticket=++readTicket;
    rulesetId=query.rulesetId=picker.value;
    requested=false;
    const panel=tabs.panels.get('public');
    panel.replaceChildren(picker);
    await refreshRegistration();
    if(current()&&ticket===readTicket&&!requested)void loadPublic(panel);
  });
  const shell=el('section',{class:'hall-of-fame'},tabs.list,notices,...tabs.panels.values());
  content.append(shell);
  tabs.list.hidden=true;
  notices.append(message);
  message.textContent='기록을 읽는 중입니다.';

  const best=id=>profile?.playerId?service.getOwnBest({...query,rulesetId:id}):null;
  function loadDevice(panel){
    const local=el('div',{class:'hall-local-best'});
    const board=el('section',{class:'finale-leaderboard'});
    const footer=el('div',{class:'hall-summary'});
    panel.append(el('div',{class:'hall-device-list',tabIndex:0},local,board),footer);
    let generation=0;
    async function showOwn(){
      const request=++generation;
      local.replaceChildren();footer.textContent='기록을 읽는 중입니다.';
      try{
        const {runs,best:own,clears}=await service.deviceSummary(profile?.playerId);
        if(!current()||request!==generation)return;
        footer.textContent=own?(profile.displayName||'여행자')+'의 최고 기록 · '+stats(own):'아직 이 기기에 남긴 원정 기록이 없습니다.';
        if(own)local.append(el('h3',{text:'개인 최고'},versionNote(own.appVersion,own.rulesetId,own.starterDeckId,profile)),el('strong',{text:own.displayName+' · '+stats(own)}),el('p',{class:'hall-sentence',text:own.bestSentence||'아직 확정된 공격 문장이 없습니다.'}));
        if(runs.length){
          const history=el('details',{class:'device-history'},el('summary',{text:'내 원정 기록 · '+runs.length+'회'}));
          let offset=0;
          const more=button('더 보기',appendPage,'secondary');
          function appendPage(){
            more.remove();
            for(const run of runs.slice(offset,offset+10)){
              const date=run.endedAt?new Date(run.endedAt).toLocaleDateString('ko-KR')+' · ':'';
              history.append(el('p',{text:date+run.displayName+' · '+stats(run)},versionNote(run.appVersion,run.rulesetId,run.starterDeckId,profile)));
            }
            offset+=10;
            if(offset<runs.length)history.append(more);
          }
          appendPage();local.append(history);
        }
        if(repository)await renderClearLeaderboard(board,repository,{profile,embedded:true,memory,clears});
      }catch{if(current()&&request===generation)footer.textContent='기기 개인 기록을 읽지 못했습니다.';}
    }
    void showOwn();

  }

  function showStatus(){
    message.textContent=hallStatusText(status);
    notices.replaceChildren(message);
    if(status.state==='UNCONFIGURED')notices.append(el('p',{text:'지금은 이 기기에 저장된 나의 원정 기록을 확인할 수 있습니다.'}));
    if(status.persistent===false||memory||repository?.persistence==='MEMORY')notices.append(el('strong',{class:'finale-memory-notice',text:'이번 세션에만 남는 기록'}));
  }
  async function retry(event){
    if(!current()||retried||navigator.onLine===false)return;
    retried=true;
    const btn=event.currentTarget;
    btn.disabled=true;
    message.textContent='전송 중입니다.';
    try{
      await onRetrySubmission();
      await refreshRegistration();
    }catch{if(current())message.textContent='온라인 전송 대기 · 나중에 다시 시도해 주세요.';}
    finally{retried=false;btn.disabled=false;if(status.state!=='PENDING')btn.remove();}
  }
  let readTicket=0;
  async function loadPublic(panel){
    const ticket=++readTicket;
    panel.replaceChildren();
    const reload=()=>{if(current()){showStatus();void loadPublic(panel);}};
    requested=true;
    const guide=el('details',{class:'hall-rules'},el('summary',{text:'순위 기준'}),
      el('p',{text:'클리어한 전투 수가 많은 순으로 최대 50명을 표시합니다. 50전 완주자끼리만 최고 위력으로 비교합니다.'}),
      el('p',{text:'기기·브라우저의 익명 인증으로 여행자를 구분합니다. 서버가 모든 플레이를 재검증하지는 않습니다. 원문은 기기에만 남습니다.'}));
    const list=el('div',{class:'hall-list',tabIndex:0,role:'table','aria-label':'공용 랭킹'});
    const position=el('p',{class:'hall-own-position'});
    const summary=el('div',{class:'hall-summary'},picker,position,guide);
    panel.append(list,summary);
    if(['UNCONFIGURED','INELIGIBLE_RULESET','FAILED'].includes(status.state)){
      list.replaceChildren(picker,guide);summary.remove();guide.open=true;return;
    }
    if(navigator.onLine===false){
      summary.prepend(button('다시 불러오기',reload,'secondary'));
      message.textContent=status.state==='PENDING'?'오프라인 · 온라인 전송 대기':'오프라인 · 명예의 전당을 불러올 수 없습니다.';
      return;
    }
    position.textContent='공용 랭킹을 읽는 중입니다.';
    try{
      const {entries,uid}=await service.listTop({rulesetId,shouldContinue:current});
      if(!current()||ticket!==readTicket)return;
      const rows=entries.slice(0,50);
      const index=uid?rows.findIndex(row=>row.uid===uid):-1;
      list.append(el('div',{class:'hall-columns',role:'row'},['순위','여행자','진행도','최고 위력'].map(text=>el('span',{text,role:'columnheader'}))),
        ...rows.map((row,i)=>entryRow(row,i+1,i===index,profile)));
      if(!rows.length)list.append(el('p',{class:'hall-empty',text:'아직 등록된 기록이 없습니다.'}));
      if(index>=0)position.replaceChildren(...rankingStats(rows[index],index));
      else{
        const outside=uid&&profile?.playerId&&(status.state==='OUTSIDE_TOP50'||(rows.length===50&&['REGISTERED','KEPT'].includes(status.state)));
        position.textContent='확인된 내 순위가 없습니다.';
        if(outside){
          const own=await Promise.resolve(best(rulesetId)).catch(()=>null);
          if(current()&&own)position.textContent='50위 밖 · 기기 기록 '+stats(own);
        }
      }
      if(status.state==='PENDING'&&onRetrySubmission&&current())summary.insertBefore(button('전송 다시 시도',retry,'secondary retry-submission'),guide);
    }catch(error){
      if(!current()||ticket!==readTicket)return;
      summary.prepend(button('다시 불러오기',reload,'secondary'));
      position.textContent='내 기기 기록을 확인할 수 있습니다.';
      message.textContent=navigator.onLine===false||error?.code==='OFFLINE'?'오프라인 · 명예의 전당을 불러오지 못했습니다':'랭킹을 불러오지 못했습니다';
    }
  }
  async function start(){
    try{status=deviceOnly?{state:'LOCAL',persistent:service.persistent}:await service.getStatus(query);}
    catch{status={state:'FAILED'};}
    if(!current())return;
    showStatus();
    if(status.state==='FAILED')message.textContent='등록 상태를 읽지 못했습니다.';
    if(!deviceOnly)unsubscribe=service.subscribe?.(refreshRegistration);
    tabs.list.hidden=false;
    tabs.select(parent||['UNCONFIGURED','INELIGIBLE_RULESET','FAILED'].includes(status.state)?'device':'public',false);
  }
  void start();
  return view;
}
