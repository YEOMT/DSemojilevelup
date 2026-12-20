import {button,el} from './dom.js';
import {shareControls} from './immersive.js';
import {OFFICIAL_GAME_URL} from '../config/publicIdentity.js';
import './classroom.css';

const png = import.meta.env.BASE_URL + 'assets/SyntaxAtlas_QR.png';
let serial = 0;

// One native dialog. Menu → QR replaces the menu's stack entry. Only zoom
// adds a second entry; both system Back and our buttons unwind the same way.
export function openClassroom(trigger, {onRecords, onSettings, direct = false}) {
  if (document.querySelector('dialog[open]')) return;
  const id = ++serial;
  const title = el('h2',{id:'classroom-title'});
  const body = el('div',{class:'classroom-body'});
  const close = button('닫기',back,'secondary');
  const dialog = el('dialog',{class:'classroom-dialog','aria-labelledby':title.id},
    el('header',{},title,close),body);
  const [address,copy,status] = shareControls('링크 복사','게임 주소를 복사했어요.');
  const image = el('img',{alt:'신택스 아틀라스 시작 주소 QR 코드',width:1312,height:1312});
  const zoom = button('크게 보기',()=>{if (!busy && !large) show(true);},'primary');
  const save = el('a',{class:'secondary',href:png,download:'SyntaxAtlas_QR.png',text:'QR 저장'});
  const share = navigator.share && button('공유하기',async()=>{
    try { await navigator.share({title:'Syntax Atlas',url:OFFICIAL_GAME_URL}); }
    catch(e){ if(e.name!=='AbortError') status.textContent='링크를 복사해 공유해 주세요.'; }
  },'secondary');
  let busy = false, large = false, follow, tracked = false;
  function push(depth) {
    try {
      history.pushState({...history.state,atlasShare:id,depth},'');
      tracked=true;
    } catch { tracked=false; }
  }
  function back() {
    if (busy) return;
    if (tracked && history.state?.atlasShare===id) { busy=true; history.back(); }
    else unwind();
  }
  function unwind() {
    busy=false;
    if (large && (!tracked || history.state?.atlasShare===id)) {
      large=false;
      dialog.classList.remove('zoomed');
      close.textContent='닫기';
      zoom.focus({preventScroll:true});
      return;
    }
    window.removeEventListener('popstate',unwind);
    dialog.close();
    dialog.remove();
    trigger.focus({preventScroll:true});
    follow?.();
  }
  function show(big=false) {
    if (big) {
      large=true;
      push(2);
      close.textContent='작게 보기';
      dialog.classList.add('zoomed');
      body.scrollTop=0;
      close.focus();
      return;
    }
    title.textContent='QR 공유하기';
    body.replaceChildren(
      el('p',{text:'카메라로 QR 코드를 비추면 게임이 열려요.'}),
      image,address,el('div',{class:'share-actions'},zoom,copy,save,share),status,
      el('small',{},'저장이 안 되면 ',el('a',{href:png,target:'_blank',rel:'noopener',text:'원본 열기'}),' 후 길게 눌러 저장하세요.'));
    image.onerror=()=>{
      if (large) back();
      image.hidden=zoom.hidden=save.hidden=true;
      status.textContent='QR을 불러오지 못했어요. 게임 주소를 복사해 주세요.';
    };
    image.src=png;
    close.focus();
  }
  const openNext=fn=>()=>{if(!busy){follow=fn;back();}};
  document.body.append(dialog);
  dialog.addEventListener('cancel',e=>{e.preventDefault();back();});
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)back();
  });
  window.addEventListener('popstate',unwind);
  push(1);
  if (direct) show();
  else {
    title.textContent='메뉴';
    body.append(button('QR 공유하기',()=>show(),'primary'),
      button('내 기록',openNext(onRecords),'secondary'),button('설정',openNext(onSettings),'secondary'));
  }
  dialog.showModal();
}
