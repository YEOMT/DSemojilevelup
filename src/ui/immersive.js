import {button, el, modal, toast} from './dom.js';
import {OFFICIAL_GAME_URL} from '../config/publicIdentity.js';
import {INSTALL_GUIDES,detectInstallBrowser,appInstallState} from './installGuidance.js';

const pending = new WeakMap();
const restricted = new WeakSet();
let closeHelp;
let installPrompt = null;
const consumedInstallPrompts = new WeakSet();
let installationPending = false;
let installationConfirmed = false;

export function lobbyAddress(origin=OFFICIAL_GAME_URL, base='./') {
  const url = new URL(base, origin);
  url.search = '';
  url.hash = 'lobby';
  return url.href;
}

function fullscreenHost(doc) {
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function displayMode(win) {
  if (win.matchMedia?.('(display-mode: standalone)').matches || win.navigator?.standalone) return 'standalone';
  if (win.matchMedia?.('(display-mode: fullscreen)').matches) return 'fullscreen';
  return 'browser';
}

/** Capability is about the document API, never a promise of OS/browser support. */
export function fullscreenCapability(doc) {
  if (typeof doc.documentElement?.requestFullscreen === 'function' && doc.fullscreenEnabled !== false) return 'standard';
  if (typeof doc.documentElement?.webkitRequestFullscreen === 'function' && doc.webkitFullscreenEnabled !== false) return 'webkit';
  return null;
}

// Older WebKit can return void and publish its fullscreen element in a later event.
function requestWebKitFullscreen(doc) {
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      doc.removeEventListener('webkitfullscreenchange', finish);
      doc.removeEventListener('webkitfullscreenerror', finish);
      resolve();
    };
    doc.addEventListener('webkitfullscreenchange', finish);
    doc.addEventListener('webkitfullscreenerror', finish);
    const timer = setTimeout(finish, 1500);
    try {
      const result = doc.documentElement.webkitRequestFullscreen();
      if (fullscreenHost(doc)) finish();
      else result?.then(finish,finish);
    } catch { finish(); }
  });
}

/** Called directly in the activating handler; never forces a playable screen direction. */
export function enterLandscape(win=window, doc=document) {
  if (pending.has(doc)) return pending.get(doc);
  const request = async () => {
    if (!fullscreenHost(doc)) {
      const root = doc.documentElement;
      const capability = fullscreenCapability(doc);
      if (!capability) return 'unavailable';
      try {
        if (capability === 'webkit') await requestWebKitFullscreen(doc);
        else await root.requestFullscreen();
      } catch {
        return 'denied';
      }
      if (!fullscreenHost(doc)) return 'unavailable';
    }
    try {
      win.screen?.orientation?.unlock?.();
    } catch {
      // Browsers may refuse unlock; fullscreen remains independently usable.
    }
    return fullscreenHost(doc) ? 'active' : 'unavailable';
  };
  const result = request().finally(() => pending.delete(doc));
  pending.set(doc, result);
  return result;
}

export function shareControls(label = '게임 주소 복사', success = '공식 게임 주소를 복사했습니다.') {
  const url = OFFICIAL_GAME_URL;
  const address = el('input',{value:url,readOnly:true,'aria-label':'게임 주소'});
  const status = el('span',{role:'status'});
  const copy = button(label, async () => {
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = success;
    } catch {
      address.focus();
      address.select();
      status.textContent = '선택된 주소를 직접 복사해 주세요.';
    }
  }, 'secondary');
  return [address, copy, status];
}

const storageNote = '브라우저나 홈 화면 앱을 바꾸면 이 기기의 원정 저장이 공유되지 않을 수 있습니다.';

export function linkSettings() {
  const installed = appInstallState(window,installationConfirmed);
  return el('details',{class:'link-settings'},
    el('summary',{text:'공식 링크 · 홈 화면 안내'}),
    appInstallButton(),
    el('p',{text:installed.standalone ? '홈 화면 앱으로 실행 중입니다.' : installed.installed ? '설치된 Syntax Atlas 아이콘에서 실행하세요.' : '주소창 없이 더 넓은 화면으로 플레이하세요.'}),
    el('p',{text:storageNote}), ...shareControls());
}

// A failed explicit request offers help without trapping input or replacing another dialog.
function showHelp(trigger, {title='전체화면 안내', message='이 브라우저에서는 전체화면이 제한됩니다. 현재 방향과 화면에서 계속 플레이할 수 있습니다.'}={}) {
  if (closeHelp) { closeHelp(); return; }
  const help = el('aside',{class:'fullscreen-help',role:'region','aria-label':title});
  function close(restoreFocus=false) {
    help.remove();
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', escape, true);
    window.removeEventListener('hashchange', closeOnRoute);
    hostDialog?.removeEventListener('close', closeOnRoute);
    closeHelp = null;
    if (restoreFocus && trigger.isConnected) trigger.focus({preventScroll:true});
  }
  const outside = e => { if (!help.contains(e.target) && e.target !== trigger) close(); };
  const escape = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
  };
  const closeOnRoute = () => close();
  const hostDialog = trigger.closest('dialog[open]');
  const resume = button('현재 화면에서 계속', () => close(true), 'primary');
  help.append(el('strong',{text:title}),el('p',{text:message}),
    el('p',{text:storageNote}), ...shareControls(), resume);
  if (hostDialog) hostDialog.querySelector('.dialog-body').prepend(help);
  else (fullscreenHost(document) ?? document.body).append(help);
  resume.focus({preventScroll:true});
  closeHelp = close;
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('keydown', escape, true);
  window.addEventListener('hashchange', closeOnRoute);
  hostDialog?.addEventListener('close', closeOnRoute);
}

function label(node) {
  const active = !!fullscreenHost(document);
  const installed = appInstallState(window).standalone;
  const available = fullscreenCapability(document) && !restricted.has(document);
  node.classList.toggle('standalone-hint',installed&&!active);
  node.textContent = active ? '전체화면 종료' : installed ? '앱 실행 중' : available ? '전체화면' : '화면 안내';
  node.setAttribute('aria-pressed', String(active));
  node.setAttribute('aria-label', active ? '전체화면 종료' : installed ? '홈 화면 앱 안내' : available ? '전체화면 전환' : '전체화면 안내');
  node.title = node.textContent;
}

function installationLabel(node) {
  const state = appInstallState(window,installationConfirmed);
  node.textContent = state.standalone ? '앱 실행 중' : state.installed ? '설치됨 · 실행 안내' : '앱으로 설치';
  node.setAttribute('aria-label',node.textContent);
  node.dataset.installState = state.standalone ? 'standalone' : state.installed ? 'installed' : 'browser';
  node.title = state.installed ? 'Syntax Atlas 설치 및 실행 안내' : '주소창 없이 더 넓은 화면으로 플레이하세요.';
  node.disabled = installationPending;
}

function showInstallHelp() {
  closeHelp?.();
  const state=appInstallState(window,installationConfirmed);
  const title=state.standalone?'홈 화면 앱 실행 중':state.installed?'설치 및 실행 안내':'앱으로 설치';
  const method=el('section',{class:'install-guide-method','aria-live':'polite'});
  const picker=el('select',{class:'install-browser-select','aria-label':'설치할 브라우저'},INSTALL_GUIDES.map(guide=>el('option',{value:guide.id,text:guide.label})));
  picker.value=detectInstallBrowser(navigator);
  const showMethod=()=>{const guide=INSTALL_GUIDES.find(g=>g.id===picker.value)??INSTALL_GUIDES.at(-1);method.dataset.browser=guide.id;method.replaceChildren(el('h3',{text:`${guide.icon} ${guide.label}`}),el('ol',{class:'install-guide-steps'},guide.steps.map(text=>el('li',{text}))),el('p',{class:'install-guide-note',text:guide.note}));};
  picker.addEventListener('change',showMethod);showMethod();
  let view;
  view=modal(title,[
    el('p',{class:'install-guide-status',text:state.standalone?'홈 화면 앱으로 실행 중입니다.':state.installed?'설치되었습니다. 홈 화면 또는 앱 목록의 Syntax Atlas를 실행하세요.':'주소창 없이 더 넓은 화면으로 플레이하세요.'}),
    !state.installed&&el('label',{class:'install-browser-label'},'브라우저 선택',picker),
    !state.installed&&method,
    el('p',{class:'install-storage-note',text:storageNote+' 새 원정 전에 설치하는 것을 권장합니다.'}),
    el('div',{class:'install-guide-share'},...shareControls()),
    el('div',{class:'dialog-actions'},button('계속 플레이',()=>view.close(),'primary'))
  ]);
  view.dialog.classList.add('install-guide-dialog');
  return view;
}

export function appInstallButton() {
  const node = button('', async event => {
    if (!event.isTrusted || installationPending) return;
    if (!installPrompt || appInstallState(window,installationConfirmed).installed) { showInstallHelp(); return; }
    // prompt() must run in this trusted click; a consumed event is never replayed.
    const prompt = installPrompt;
    installPrompt = null;
    consumedInstallPrompts.add(prompt);
    installationPending = true;
    document.querySelectorAll('.app-install').forEach(installationLabel);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (node.isConnected) {
        if (choice?.outcome === 'accepted') toast('설치 요청을 보냈습니다. 완료되면 Syntax Atlas 아이콘에서 실행하세요.');
        else showInstallHelp();
      }
    } catch { if (node.isConnected) showInstallHelp(); }
    finally {
      installationPending = false;
      document.querySelectorAll('.app-install').forEach(installationLabel);
    }
  }, 'secondary app-install');
  installationLabel(node);
  return node;
}

export function fullscreenButton({entry=false}={}) {
  const node = button('', async event => {
    if (!event.isTrusted) return;
    const host = fullscreenHost(document);
    if (host) {
      try {
        await (document.exitFullscreen ?? document.webkitExitFullscreen).call(document);
      } catch { toast('브라우저의 전체화면 종료 기능을 이용하세요.'); }
    } else if (appInstallState(window).standalone) {
      showInstallHelp();
    } else if (!fullscreenCapability(document) || restricted.has(document)) {
      showHelp(node);
    } else {
      const result = await enterLandscape();
      if (result !== 'active') {
        restricted.add(document);
        if (node.isConnected) showHelp(node);
      }
    }
    document.querySelectorAll('.fullscreen-toggle').forEach(label);
  },'quiet fullscreen-toggle',{'aria-label':'전체화면 전환'});
  if (entry) node.dataset.entry = 'true';
  label(node);
  return node;
}

export function syncFullscreenButtons() {
  const queries = ['standalone','fullscreen'].map(mode => matchMedia('(display-mode: '+mode+')'));
  function sync() {
    document.documentElement.dataset.displayMode = displayMode(window);
    document.querySelectorAll('.fullscreen-toggle').forEach(label);
    document.querySelectorAll('.app-install').forEach(installationLabel);
  }
  const beforeInstall = event => { event.preventDefault(); if(!consumedInstallPrompts.has(event)&&!installationPending&&!appInstallState(window,installationConfirmed).installed)installPrompt = event; sync(); };
  const installed = () => { installPrompt = null; installationConfirmed = true; sync(); };
  for (const event of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(event, sync);
  queries.forEach(query => query.addEventListener?.('change', sync));
  window.addEventListener('beforeinstallprompt', beforeInstall);
  window.addEventListener('appinstalled', installed);
  sync();
  return () => {
    for (const event of ['fullscreenchange','webkitfullscreenchange']) document.removeEventListener(event, sync);
    queries.forEach(query => query.removeEventListener?.('change', sync));
    window.removeEventListener('beforeinstallprompt', beforeInstall);
    window.removeEventListener('appinstalled', installed);
    installPrompt = null;
    closeHelp?.();
  };
}
