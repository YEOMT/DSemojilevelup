import {canSelectDifficulty} from '../game/difficulty.js';
import {starterChoice} from './starterPicker.js';
import {openClassroom} from './classroom.js';
import {lobbyDestination} from '../services/scenePreloadPlan.js';
import {soundButton} from './soundControls.js';
import './lobby.css';
import './installGuide.css';
import {sceneBackdrop} from '../services/sceneAssets.js';
import {fullscreenButton, appInstallButton} from './immersive.js';
import {applyStageTheme} from './theme.js';
import { el, button, modal, heading } from './dom.js';
import './hallOfFame.css';
export function renderLobby(root,{storageAvailable=true,profiles=[],activeProfile,onStart,onLoad,onProfile,onCreateProfile,onStarterChoice,onSandbox,onSettings,onRecords,onHallOfFame,hall,hasSaves}={}){
  applyStageTheme(null);
  const nameInput=el('input',{id:'player-name',type:'text',maxLength:24,placeholder:'닉네임을 입력하세요',value:activeProfile?.displayName||'',readOnly:!!activeProfile?.displayName?.trim(),'aria-label':'플레이어 이름',autocomplete:'off'});
  const vocabularyModes=[['BEGINNER','초급'],['STANDARD','중급'],['ADVANCED','고급'],['FREE','자유']];
  const initialMode=vocabularyModes.some(([value])=>value===activeProfile?.settings?.vocabularyMode)?activeProfile.settings.vocabularyMode:'BEGINNER';
  const modeGroup=el('fieldset',{class:'vocabulary-field',id:'vocabulary-mode'},el('legend',{text:'어휘 수준'}),el('div',{class:'vocabulary-segments'},vocabularyModes.map(([value,text])=>el('label',{},el('input',{type:'radio',name:'vocabularyMode',value,checked:initialMode===value}),el('span',{text})))),el('small',{text:'어휘만 달라집니다. 점수와 전투 규칙은 같습니다.'}));
  const seedInput=el('input',{id:'run-seed',type:'text',maxLength:64,placeholder:'비워 두면 무작위', 'aria-label':'선택 시드'});
  const profileSelect=el('select',{'aria-label':'로컬 프로필 선택',onchange:e=>onProfile?.(e.target.value)},el('option',{value:'',text:'새 여행자'}),profiles.map(p=>el('option',{value:p.playerId,text:p.displayName,selected:p.playerId===activeProfile?.playerId})));
  const load=button('불러오기',onLoad,'secondary full-width',{id:'load-run'});
  if(hasSaves)hasSaves().then(found=>{
    load.disabled=!(found?.available??found);
    if(found?.recovery){
      const hint=modeGroup.querySelector('small');
      hint.classList.add('recent-notice');
      hint.textContent='새 원정은 최근 진행을 바꿉니다. 보존하려면 불러오기 후 슬롯에 저장하세요.';
    }
  }).catch(()=>{
    load.title='저장 목록 조회 실패 · 다시 확인하기';
  });
  const publish=el('input',{type:'checkbox',checked:false,id:'share-best','aria-describedby':'share-notice'});
  const note=el('small',{id:'share-notice','aria-live':'polite'});
  const sharing=hall?.configured&&el('div',{class:'hall-choice'},
    el('label',{},publish,'공용 랭킹 참여'),
    note);
  const start=el('button',{type:'submit',class:'primary start-button',id:'start-run',text:'원정 시작하기 →'});
  const unlocked=canSelectDifficulty(activeProfile,2);
  const deck=starterChoice(activeProfile,onStarterChoice);
  const difficulty=el('select',{id:'difficulty','aria-label':'난이도','aria-describedby':unlocked?null:'difficulty-lock'},
    el('option',{value:'1',text:'난이도 1'}),
    el('option',{value:'2',text:unlocked?'난이도 2':'난이도 2 · 잠김',disabled:!unlocked}));
  const selectedMode=()=>modeGroup.querySelector('input:checked').value;
  const summary=el('small',{class:'departure-choice','aria-live':'polite'});
  function refresh(){
    summary.textContent='난이도 '+difficulty.value+' · '+vocabularyModes.find(([v])=>v===selectedMode())[1];
  }
  difficulty.addEventListener('change',refresh);
  modeGroup.addEventListener('change',refresh);
  start.prepend(summary);
  refresh();
  let touched=false,failed=false,confirmPrevious=false,waiting=false;
  const id=activeProfile?.playerId;
  const disclosure='원정이 끝나면 닉네임, 시작 덱, 클리어 전투 수, 최고 위력이 공개될 수 있어요.';
  function notice(){
    note.textContent=!storageAvailable?'이 기기에 저장할 수 없습니다. 현재 화면에서만 기록을 확인할 수 있습니다.':
      failed?'참여 설정을 확인하지 못해 이 기기에만 기록합니다.':
      !publish.checked?'새 기록은 이 기기에만 남습니다. 이미 공개된 기록은 유지됩니다.':
      disclosure+(confirmPrevious?' 시작할 때 참여 여부를 다시 확인합니다.':touched&&id?' 다음 개인 최고 기록부터 참여합니다.':'');
  }
  async function syncChoice(write){
    waiting=true;start.disabled=publish.disabled=true;
    try{
      if(write){
        await hall.setParticipation(id,publish.checked);
        confirmPrevious=false;
      }else{
        const choice=hall.participationChoice?await hall.participationChoice(id):{checked:await hall.getParticipation(id)===true};
        publish.checked=choice.checked;
        confirmPrevious=!!choice.needsConfirmation;
      }
      failed=false;
    }catch{failed=true;publish.checked=false;confirmPrevious=false;}
    finally{notice();publish.disabled=!storageAvailable;start.disabled=waiting=false;}
  }
  if(sharing){
    notice();
    publish.disabled=!storageAvailable;
    if(id&&storageAvailable)void syncChoice(false);
    publish.addEventListener('change',()=>{
      touched=true;
      if(id)void syncChoice(true);
      else notice();
    });
  }
  async function startJourney(){
    if(waiting||!setup.isConnected)return;
    if(confirmPrevious){
      const choose=async enabled=>{
        if(waiting)return;
        publish.checked=enabled;
        dialog.close();
        await syncChoice(true);
        if(setup.isConnected)await startJourney();
      };
      const dialog=modal('공용 랭킹에 참여할까요?',el('p',{text:disclosure+' 참여하지 않아도 같은 게임을 즐길 수 있어요.'}),{
        actions:[button('이 기기에만 저장',()=>choose(false),'secondary'),button('참여하고 시작',()=>choose(true),'primary')]
      });
      return;
    }
    waiting=start.disabled=true;
    try{
      await onStart?.({
        ...(sharing&&!id&&!failed&&storageAvailable?{participate:publish.checked}:{}),
        ...(failed||!sharing||!publish.checked?{localOnly:true}:{}),
        displayName:activeProfile?.displayName?.trim()?activeProfile.displayName:(nameInput.value.trim()||'여행자'),
        profileId:id,character:'traveler',starterDeckId:deck.value(),difficulty:Number(difficulty.value),vocabularyMode:selectedMode(),seed:seedInput.value.trim()||undefined
      });
    }finally{waiting=start.disabled=false;}
  }
  const setup=el('form',{class:`setup-card lobby-compact${onHallOfFame?' has-hall':''}`,onsubmit:e=>{e.preventDefault();void startJourney();}},
    el('div',{class:'setup-fields'},
    el('div',{class:'setup-heading'},el('div',{class:'expedition-title'},el('span',{class:'traveler-icon','aria-hidden':'true'}),el('h2',{text:'새로운 원정'}))),
    el('div',{class:'starter-settings'},deck.trigger,difficulty),
    !unlocked&&el('small',{id:'difficulty-lock',class:'difficulty-lock',text:'난이도 1에서 50번째 전투를 클리어하면 열립니다.'}),
    profiles.length?el('div',{class:'profile-row'},profileSelect,button('+',()=>{nameInput.value='';profileSelect.value='';onCreateProfile?.();root.querySelector('#player-name')?.focus();},'quiet new-profile',{'aria-label':'새 프로필',title:'새 프로필'})):null,
    !activeProfile?.displayName?.trim()?el('label',{class:'field profile-name-field'},el('span',{},'여행자 이름',el('small',{text:'실명 대신 별명을 써 주세요.'})),nameInput):null,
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
      button('QR 공유',e=>openClassroom(e.currentTarget,{direct:true}),'quiet quick-qr'),
      button('내 기록',onRecords,'quiet quick-records'),
      button('메뉴',e=>openClassroom(e.currentTarget,{onRecords,onSettings}),'quiet lobby-menu'),
      button('설정',onSettings,'quiet lobby-settings',{'aria-label':'설정',title:'설정'})));
  const regions=el('div',{class:'chapter-preview region-summary',role:'img','aria-label':'11개 지역, 50번의 전투'},
    '11 REGIONS　',el('span',{text:'✦'}),'　50 BATTLES');
  root.replaceChildren(header,
    el('main',{class:'lobby'},el('section',{class:'hero'},el('div',{class:'eyebrow hero-eyebrow'},el('span',{class:'tiny-diamond'}),'SENTENCE BECOMES POWER'),el('h1',{},'Syntax',el('br'),el('span',{text:'Atlas'})),el('p',{class:'hero-description',text:'영문장 덱빌딩 로그라이트'}),preview,
    regions),setup),
    el('footer',{class:'lobby-footer',lang:'en'},
      el('span',{class:'lobby-slogan',text:'Every world begins with a word.'}),
      onSandbox&&button('문장 샌드박스 ↗',onSandbox,'quiet',{lang:'ko'}),
      el('small',{class:'lobby-signature'},'Developed by ',el('span',{text:'YeomT'}))));
  sceneBackdrop(root,'lobby','background',{full:true,next:lobbyDestination});
}
