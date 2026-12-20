/** Safe small DOM helpers; all dynamic labels use textContent. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  if(tag==='img')node.draggable=false;
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key in node && key !== 'role') node[key] = value;
    else node.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) if (child != null && child !== false) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return node;
}
export const button = (label, action, className = '', props = {}) => el('button', { type: 'button', class: className, text: label, onclick: action, ...props });
export function heading(eyebrow, title, description = '') {
  return el('div', { class: 'section-heading' }, el('span', { class: 'eyebrow', text: eyebrow }), el('h2', { text: title }), description && el('p', { text: description }));
}
let dismissToast;
export function toast(message) {
  dismissToast?.();
  const node = document.querySelector('#toast') ?? el('div', {
    id:'toast', class:'toast', role:'status', 'aria-live':'polite'
  });
  const place = () => {
    const host = document.fullscreenElement ?? document.body;
    if (node.parentNode !== host) host.append(node);
    const header = document.querySelector('.game-header, .topbar');
    node.style.setProperty('--menu-edge', (header?.getBoundingClientRect().bottom ?? 0) + 'px');
  };
  const close = () => {
    if (dismissToast !== close) return;
    dismissToast = null;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    changes.disconnect();
    window.removeEventListener('resize', place);
    document.removeEventListener('atlas:viewport', place);
    document.removeEventListener('fullscreenchange', place);
    node.classList.remove('visible');
    node.tabIndex = -1;
  };
  dismissToast = close;
  node.onclick = event => { event.stopPropagation(); close(); };
  node.onkeydown = event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault(); event.stopPropagation(); close();
    }
  };
  place();
  // Loading a slot may replace the toolbar after the notice was opened.
  const changes = new MutationObserver(place);
  const app = document.getElementById('app');
  if (app) changes.observe(app, { childList:true });
  const frame = requestAnimationFrame(place);
  window.addEventListener('resize', place);
  document.addEventListener('atlas:viewport', place);
  document.addEventListener('fullscreenchange', place);
  node.tabIndex = 0;
  node.textContent = message;
  node.classList.add('visible');
  const timer = setTimeout(close, 3600);
}
export function downloadJson(filename, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = el('a', { href: url, download: filename }); link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
let modalSerial = 0;
export function modal(title, content, { wide = false, size, onClose, closeable = true, footerClose = false, actions } = {}) {
  const serial = ++modalSerial;
  let dismissal;
  document.dispatchEvent(new Event('atlas:cancel-drag'));
  document.querySelectorAll('dialog.app-dialog').forEach(d => d.close());
  const dialog = el('dialog', { class: `app-dialog ${wide ? 'wide' : ''}` });
  if(['settings','grammar','dictionary'].includes(size))dialog.dataset.size=size;
  const close = () => dialog.close();
  const dismiss = event => { dismissal = event; close(); };
  const header = el('header', { class: 'dialog-header' }, el('h2', { text: title }), closeable && !footerClose && button('닫기 ×', dismiss, 'quiet', { 'aria-label': `${title} 닫기` }));
  dialog.append(header, el('div', { class: 'dialog-body' }, content));
  // Explicit actions stay outside the scrolling choice area. DOM order is also
  // keyboard order: cancel/save first, the forward action last.
  if(actions){dialog.classList.add('with-actions');dialog.append(el('footer',{class:'dialog-footer flow-actions'},actions));}
  dialog.addEventListener('cancel', event => {
    if (!closeable) event.preventDefault();
    else dismissal = event;
  });
  const previousFocus = document.activeElement;
  dialog.addEventListener('close', () => {
    dialog.remove(); onClose?.();
    // A replacement dialog owns focus; returning to a card must not scroll its page.
    if (previousFocus?.isConnected && document.activeElement===document.body && !document.querySelector('dialog[open]')) previousFocus.focus({preventScroll:true});
  });
  document.body.append(dialog); dialog.showModal();
  // A native close is queued. Ignore replacements and Escape consumed by an inline confirmation.
  const wasDismissed = () => serial === modalSerial && dismissal?.defaultPrevented === false;
  return { dialog, close, wasDismissed, content: dialog.querySelector('.dialog-body') };
}
export function confirmDialog(title, message, confirmLabel, action) {
  let view;
  view = modal(title, el('p', { class: 'body-copy', text: message }), {actions:[button('취소', () => view.close(), 'secondary'), button(confirmLabel, async () => { view.close(); await action(); }, 'primary')]});
}
