import {STARTER_DECKS,starterDeckById} from '../data/starterDecks.js';
import {unlockedStarterDeckIds} from '../game/starterUnlocks.js';
import {el,button} from './dom.js';
import {trackRecordBack} from './recordTabs.js';
import {emblem,mysteryEmblem,warmStarterArt} from './starterDeckArt.js';
const mysteryColor='#c0d1e7';

// Only static deck definitions are shown. Previewing never builds a run or consumes a seed.
function describe(deck,locked){
  if(locked)return [
    el('div',{class:'starter-medallion'},mysteryEmblem()),
    el('div',{class:'starter-details'},el('h3',{text:'??'}),el('p',{text:'??'}),
      el('p',{class:'starter-reason'},el('strong',{text:'해금 조건'}),deck.unlock.instruction))
  ];
  const art=el('div',{class:'starter-medallion','aria-hidden':'true'},emblem(deck.id));
  if(deck.id==='traveler')art.append(el('span',{class:'starter-bearings'},
    Array.from({length:8},(_,i)=>el('i',{style:'--n:'+i}))));
  const stats=[['덱 장수',deck.size],['첫 손패',deck.openingHand],['턴당 뽑기',3],['버리기',deck.discards],['최대 턴',6]];
  const equipment={
    traveler:'시작 룬과 운영 카드 없음',
    herald:'호박을 장착한 동안 적용 · 운영 카드 없음',
    editor:'교환 ★1 · 되찾기 ★0 · 시작 룬 없음',
    collector:'금빛 장착 시 첫 손패 6장 + 2장 · 보급 ★0 두 장',
    storyteller:'시작 룬과 운영 카드 없음'
  };
  return [art,el('div',{class:'starter-details'},
    el('span',{class:'starter-english',lang:'en',text:deck.english}),
    el('h3',{text:deck.name}),el('p',{text:deck.quote}),
    el('p',{class:'starter-benefit',text:deck.kit}),
    el('p',{class:'starter-equipment',text:equipment[deck.id]}),
    el('dl',{class:'starter-stats'},stats.map(([key,n])=>el('div',{},el('dt',{text:key}),el('dd',{text:n})))),
    el('p',{class:'starter-reason'},el('strong',{text:deck.id==='traveler'?'기본 제공':'사용 가능'}),
      deck.id==='traveler'?'':deck.unlock.label))];
}

function openPicker(profile,chosen,apply,trigger){
  warmStarterArt();
  const unlocked=unlockedStarterDeckIds(profile);
  const details=el('section',{class:'starter-info','aria-live':'polite',tabIndex:0});
  const confirm=button('선택 확정',()=>{
    if(!unlocked.includes(viewing.id))return;
    apply(viewing);
    dialog.close();
  },'starter-confirm');
  let viewing=chosen;
  function inspect(deck){
    viewing=deck;
    const locked=!unlocked.includes(deck.id);
    dialog.style.setProperty('--ink-deck',locked?mysteryColor:deck.accent);
    for(const item of options.children){
      const current=STARTER_DECKS[Number(item.dataset.index)]===deck;
      item.setAttribute('aria-pressed',String(current));
      item.tabIndex=current?0:-1;
    }
    details.dataset.locked=String(locked);
    details.replaceChildren(...describe(deck,locked));
    details.scrollTop=0;
    confirm.disabled=locked;
    confirm.textContent=locked?'?? · 잠김':deck.name+' 선택 확정';
  }
  const options=el('div',{class:'starter-options',role:'group','aria-label':'시작 덱'},
    STARTER_DECKS.map((deck,index)=>{
      const locked=!unlocked.includes(deck.id),selected=chosen.id===deck.id;
      return el('button',{type:'button',dataset:{index,locked,selected,...(!locked&&{deck:deck.id})},
        style:'--tint:'+(locked?mysteryColor:deck.accent),
        'aria-label':locked?'?? 잠김 · '+deck.unlock.instruction:deck.name+(selected?' 선택됨':' 사용 가능'),
        onclick:()=>inspect(deck)},locked?mysteryEmblem():emblem(deck.id),el('b',{text:locked?'??':deck.name}),
        locked&&el('span',{class:'starter-lock','aria-hidden':'true'}),
        selected&&el('span',{class:'starter-check','aria-hidden':'true',text:'✓'}));
    }));
  options.addEventListener('keydown',e=>{
    const i=STARTER_DECKS.indexOf(viewing),size=STARTER_DECKS.length;
    const next={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-1,ArrowDown:i+1,Home:0,End:size-1}[e.key];
    if(next===undefined)return;
    e.preventDefault();
    const index=(next+size)%size;
    inspect(STARTER_DECKS[index]);
    options.children[index].focus();
  });
  const dialog=el('dialog',{class:'starter-dialog starter-picker','aria-labelledby':'starter-title'},
    el('h2',{id:'starter-title',text:'시작 덱 선택'}),options,details,
    el('footer',{},button('취소',()=>dialog.close()),confirm));
  inspect(chosen);
  dialog.addEventListener('close',trackRecordBack(()=>dialog.close()),{once:true});
  dialog.addEventListener('close',()=>{
    dialog.remove();
    if(trigger.isConnected)trigger.focus({preventScroll:true});
  },{once:true});
  document.body.append(dialog);
  dialog.showModal();
  options.querySelector('[aria-pressed=true]').focus({preventScroll:true});
}

export function starterChoice(profile,onSelect){
  const id=profile?.selectedStarterDeckId;
  let selected=starterDeckById(unlockedStarterDeckIds(profile).includes(id)?id:'traveler');
  const trigger=el('button',{id:'choose-starter',type:'button','aria-haspopup':'dialog',
    onclick:()=>openPicker(profile,selected,deck=>{
      selected=deck;
      paint();
      onSelect?.(deck.id);
    },trigger)});
  function paint(){
    trigger.dataset.deck=selected.id;
    trigger.replaceChildren(emblem(selected.id),
      el('span',{},el('small',{text:'시작 덱'}),el('b',{text:selected.name})),
      el('span',{class:'starter-change',text:'변경'}));
  }
  paint();
  return {trigger,value:()=>selected.id};
}
