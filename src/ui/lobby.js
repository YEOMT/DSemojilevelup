import {lobbyDestination} from '../services/scenePreloadPlan.js';
import {soundButton} from './soundControls.js';
import './lobby.css';
import './installGuide.css';
import {sceneBackdrop} from '../services/sceneAssets.js';
import {fullscreenButton, appInstallButton} from './immersive.js';
import {applyStageTheme} from './theme.js';
import { el, button, modal, heading } from './dom.js';
import './hallOfFame.css';
export function renderLobby(root,{storageAvailable=true,profiles=[],activeProfile,onStart,onLoad,onProfile,onCreateProfile,onSandbox,onSettings,onRecords,onHallOfFame,hall,hasSaves}={}){
  applyStageTheme(null);
  const nameInput=el('input',{id:'player-name',type:'text',maxLength:24,placeholder:'이름을 입력하세요',value:activeProfile?.displayName||'',readOnly:!!activeProfile?.displayName?.trim(),'aria-label':'플레이어 이름',autocomplete:'off'});
  const vocabularyModes=[['BEGINNER','초급'],['STANDARD','중급'],['ADVANCED','고급'],['FREE','자유']];
  const initialMode=vocabularyModes.some(([value])=>value===activeProfile?.settings?.vocabularyMode)?activeProfile.settings.vocabularyMode:'BEGINNER';
  const modeGroup=el('fieldset',{class:'vocabulary-field',id:'vocabulary-mode'},el('legend',{text:'어휘 수준'}),el('div',{class:'vocabulary-segments'},vocabularyModes.map(([value,text])=>el('label',{},el('input',{type:'radio',name:'vocabularyMode',value,checked:initialMode===value}),el('span',{text})))),el('small',{text:'어휘만 달라집니다. 점수와 전투 규칙은 같습니다.'}));
  const seedInput=el('input',{id:'run-seed',type:'text',maxLength:64,placeholder:'비워 두면 무작위', 'aria-label':'선택 시드'});
  const profileSelect=el('select',{'aria-label':'로컬 프로필 선택',onchange:e=>onProfile?.(e.target.value)},el('option',{value:'',text:'새 여행자'}),profiles.map(p=>el('option',{value:p.playerId,text:p.displayName,selected:p.playerId===activeProfile?.playerId})));
  const load=button('불러오기',onLoad,'secondary full-width',{id:'load-run'});
  if(hasSaves)hasSaves().then(found=>{load.disabled=!found;}).catch(()=>{
    load.title='저장 목록 조회 실패 · 다시 확인하기';
  });
  const publish=el('input',{type:'checkbox',checked:true,id:'share-best'});
  const note=el('small',{id:'share-notice','aria-live':'polite'});
  const sharing=hall?.configured&&el('div',{class:'hall-choice'},
    el('label',{},publish,'공용 랭킹 참여'),
    note);
  const start=el('button',{type:'submit',class:'primary start-button',id:'start-run',text:'원정 시작하기 →'});
  let touched=false,failed=false,initial,waiting=false;
  const id=activeProfile?.playerId;
  function notice(){
    note.textContent=!storageAvailable?'이 기기에 저장할 수 없습니다. 현재 화면에서만 기록을 확인할 수 있습니다.':
      failed?'참여 설정을 확인하지 못해 이 기기에만 기록합니다.':
      !publish.checked?'새 기록은 이 기기에만 남습니다. 이미 공개된 기록은 유지됩니다.':
      '원정이 끝나면 이름, 클리어 전투 수, 최고 위력이 공개될 수 있습니다.'+(touched&&id?' 다음 개인 최고 기록부터 참여합니다.':'');
    note.hidden=!note.textContent;
  }
  async function syncChoice(write){
    waiting=true;start.disabled=true;
    publish.disabled=true;
    try{
      if(write){await hall.setParticipation(id,publish.checked);initial=publish.checked;}
      else{initial=await hall.getParticipation(id);publish.checked=initial!==false;}
      failed=false;
    }catch{failed=true;publish.checked=false;}
    finally{notice();publish.disabled=false;start.disabled=false;waiting=false;}
  }
  if(sharing){
    notice();
    if(id)void syncChoice(false);
    publish.addEventListener('change',()=>{
      touched=true;
      if(id)void syncChoice(true);
      else notice();
    });
  }
  const setup=el('form',{class:`setup-card lobby-compact${onHallOfFame?' has-hall':''}`,onsubmit:async e=>{e.preventDefault();if(waiting)return;await onStart?.({...(sharing&&initial==null&&!failed?{participate:publish.checked}:{}),...(failed?{localOnly:true}:{}),displayName:activeProfile?.displayName?.trim()?activeProfile.displayName:(nameInput.value.trim()||'여행자'),profileId:activeProfile?.playerId,character:'traveler',difficulty:1,vocabularyMode:modeGroup.querySelector('input:checked').value,seed:seedInput.value.trim()||undefined});}},
    el('div',{class:'setup-fields'},
    el('div',{class:'setup-heading'},el('div',{class:'expedition-title'},el('span',{class:'traveler-icon','aria-hidden':'true',text:'🧭'}),el('h2',{text:'새로운 원정'})),el('small',{class:'traveler-summary',text:'여행자 · 난이도 1'})),
    profiles.length?el('div',{class:'profile-row'},profileSelect,button('+',()=>{nameInput.value='';profileSelect.value='';onCreateProfile?.();root.querySelector('#player-name')?.focus();},'quiet new-profile',{'aria-label':'새 프로필',title:'새 프로필'})):null,
    !activeProfile?.displayName?.trim()?el('label',{class:'field profile-name-field'},el('span',{text:'여행자 이름'}),nameInput):null,
    modeGroup,sharing,
    el('details',{class:'seed-details'},el('summary',{text:'원정 시드 직접 입력'}),seedInput)),
    el('div',{class:'setup-actions'},
    start,
    load,
    onHallOfFame&&button('명예의 전당',onHallOfFame,'secondary full-width hall-open-button',{id:'open-hall-of-fame'}),
    !sharing&&!storageAvailable?el('p',{class:'local-note',text:'기기 저장을 사용할 수 없습니다.'}):null));
  const preview=el('div',{class:'hero-card-fan','aria-hidden':'true'},[['I','대명사','PRONOUN'],['make','동사','VERB'],['stories','명사','NOUN']].map(([word,pos,type],i)=>el('div',{class:`hero-word-card pos-${type} fan-${i}`},el('span',{text:pos}),el('strong',{text:word}),el('small',{text:'10  ◇'}))));
  const brand=el('a',{class:'brand-small',href:'#lobby',text:'SYNTAX ATLAS'});
  brand.draggable=false;
  const header=el('header',{class:'topbar lobby-topbar'},brand,
    el('nav',{},soundButton(),fullscreenButton({entry:true}),el('span',{class:'lobby-install'},appInstallButton()),
      button('내 기록',onRecords,'quiet'),button('설정',onSettings,'quiet lobby-settings',{'aria-label':'설정',title:'설정'})));
  const regions=el('div',{class:'chapter-preview region-summary',role:'img','aria-label':'11개 지역, 50번의 전투'},
    '11 REGIONS　',el('span',{text:'✦'}),'　50 BATTLES');
  root.replaceChildren(header,
    el('main',{class:'lobby'},el('section',{class:'hero'},el('div',{class:'eyebrow hero-eyebrow'},el('span',{class:'tiny-diamond'}),'SENTENCE BECOMES POWER'),el('h1',{},'Syntax',el('br'),el('span',{text:'Atlas'})),el('p',{class:'hero-description',text:'영문장 덱빌딩 로그라이트 게임'}),preview,
    regions),setup),
    el('footer',{class:'lobby-footer',lang:'en'},
      el('span',{class:'lobby-slogan',text:'Every world begins with a word.'}),
      onSandbox&&button('문장 샌드박스 ↗',onSandbox,'quiet',{lang:'ko'}),
      el('small',{class:'lobby-signature'},'Developed by ',el('span',{text:'YeomT'}))));
  sceneBackdrop(root,'lobby','background',{full:true,next:lobbyDestination});
}
