import {starterDeckById} from '../data/starterDecks.js';
import {pendingStarterDeckIds} from '../game/starterUnlocks.js';
import {el,button} from './dom.js';
import {emblem,warmStarterArt} from './starterDeckArt.js';

function flourish(id){
  const counts={herald:2,editor:1,collector:3,storyteller:9};
  return el('span',{class:'starter-glints','aria-hidden':'true'},
    Array.from({length:counts[id]},(_,i)=>el('i',{style:`--n:${i}`,text:id==='storyteller'?'✦':''})));
}

// The controller already owns the reward and unlock. Only an explicit confirmation
// may mark a card seen. Navigating away or losing the storage write leaves it pending.
export function showStarterReveals({profile,acknowledge,audio,effectsOff,signal,lobby=false}){
  let ids=pendingStarterDeckIds(profile);
  if(!ids.length||signal?.aborted)return Promise.resolve();
  warmStarterArt();
  const reduced=effectsOff||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const summary=lobby&&ids.length>1&&ids.every(id=>profile.starterDeckUnlocks[id]?.retroactive);
  const total=ids.length;
  const dialog=el('dialog',{class:'starter-dialog starter-reveal','aria-labelledby':'reveal-title',
    oncancel:e=>e.preventDefault()});
  let card,frame,closing,saving=false,ready=false,unsealed=false,pressedDuringFlip=false,guardUntil=0;
  const previous=document.activeElement;
  document.dispatchEvent(new Event('atlas:cancel-drag'));
  document.body.append(dialog);
  const error=el('div',{class:'starter-failure',role:'alert'});
  const sound=(name,intensity)=>{if(!audio?.muted&&audio?.volume!==0)audio?.play(name,{intensity});};
  const close=()=>dialog.close();
  const finished=new Promise(resolve=>{
    dialog.addEventListener('close',()=>{
      cancelAnimationFrame(frame);
      clearTimeout(closing);
      signal?.removeEventListener('abort',close);
      dialog.remove();
      if(previous?.isConnected&&previous!==document.body)previous.focus({preventScroll:true});
      resolve();
    },{once:true});
  });
  signal?.addEventListener('abort',close,{once:true});

  function finish(){
    saving=true;
    // Keep a modal surface under a second tap while a reward or shop is resuming.
    closing=setTimeout(close,320);
  }
  async function save(confirmed){
    if(saving||performance.now()<guardUntil)return;
    saving=true;
    dialog.setAttribute('aria-busy','true');
    try{
      const next=await acknowledge(confirmed);
      if(!dialog.open)return;
      const pending=pendingStarterDeckIds(next);
      ids=ids.filter(id=>pending.includes(id));
      error.replaceChildren();
      if(!ids.length)return finish();
      saving=false;
      guardUntil=performance.now()+250;
      if(summary)list();else reveal(ids[0]);
    }catch{
      saving=false;
      error.replaceChildren('확인 상태를 저장하지 못했습니다. 다시 시도하세요.',
        button('나중에 확인',finish));
    }finally{dialog.removeAttribute('aria-busy');}
  }
  function list(){
    card=null;
    dialog.dataset.step='summary';
    dialog.removeAttribute('data-deck');
    dialog.style.removeProperty('--ink-deck');
    dialog.replaceChildren(el('h2',{id:'reveal-title',text:'기존 기록으로 열린 시작 덱'}),
      el('div',{class:'starter-list'},ids.map(id=>{
        const deck=starterDeckById(id);
        return el('button',{type:'button',onclick:()=>{if(!saving)reveal(id);}},
          emblem(id),el('span',{},el('b',{text:deck.name}),el('small',{text:deck.unlock.label})),
          el('span',{text:'개별 보기'}));
      })),error,button('모두 확인',()=>save(ids),'starter-confirm'));
    dialog.querySelector('button').focus({preventScroll:true});
  }
  function unseal(){
    if(unsealed)return;
    unsealed=true;
    dialog.dataset.step='front';
    sound('rune',1.15);
  }
  function showFront(skipped){
    cancelAnimationFrame(frame);
    unseal();
    ready=true;
    dialog.dataset.step='ready';
    if(skipped){
      dialog.classList.remove('is-animated');
      guardUntil=performance.now()+250;
    }
    card.textContent=!summary&&ids.length>1?'다음':'확인';
    card.focus({preventScroll:true});
  }
  function reveal(id){
    const deck=starterDeckById(id);
    ready=unsealed=false;
    dialog.dataset.deck=id;
    dialog.dataset.step='back';
    dialog.style.setProperty('--ink-deck',deck.accent);
    const still=reduced||document.documentElement.dataset.starterArt==='missing';
    dialog.classList.toggle('is-animated',!still);
    const field=el('div',{class:'starter-field'},emblem('back'),emblem(id),flourish(id));
    const info=el('div',{class:'starter-announcement','aria-live':'polite'},
      el('span',{class:'starter-english',lang:'en',text:deck.english}),
      el('h3',{text:deck.name}),el('p',{text:deck.quote}),
      el('p',{class:'starter-benefit',text:deck.kit}),
      el('p',{class:'starter-cause',text:'달성 · '+deck.unlock.label}));
    card=button('바로 보기',()=>{},'starter-confirm');
    dialog.replaceChildren(el('h2',{id:'reveal-title',text:'새로운 시작 덱 해금'}),
      field,info,error,el('footer',{},card),
      el('small',{class:'starter-order',text:total>1?
        `${total-ids.length+1} / ${total} · 남은 덱 ${ids.length-1}개`:'다음 원정부터 선택할 수 있습니다.'}));
    if(still){showFront(false);return;}
    sound('card',.8);
    const start=performance.now();
    function tick(now){
      if(!dialog.open)return;
      const elapsed=now-start;
      if(elapsed>=210&&elapsed<560&&dialog.dataset.step==='back'){
        dialog.dataset.step='glow';
        sound('operation',.5);
      }
      if(elapsed>=560)unseal();
      if(elapsed>=1170)showFront(false);
      else frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  function activate(confirm){
    if(!card||saving||performance.now()<guardUntil)return;
    if(!ready)showFront(true);
    else if(confirm)void save([dialog.dataset.deck]);
  }
  dialog.addEventListener('pointerdown',()=>{pressedDuringFlip=!ready;});
  dialog.addEventListener('click',event=>{
    if(!card||event.target.closest('.starter-failure,.starter-list'))return;
    const held=pressedDuringFlip&&event.detail>0;
    pressedDuringFlip=false;
    activate(event.target===card&&!held);
  });
  dialog.addEventListener('keydown',event=>{
    if(!['Enter',' '].includes(event.key))return;
    if(event.repeat){event.preventDefault();return;}
    if(!card||event.target.closest('.starter-failure'))return;
    event.preventDefault();
    activate(true);
  });
  dialog.showModal();
  if(summary)list();else reveal(ids[0]);
  return finished;
}
