// Chromium's CDP touch path includes arbitrary pointer travel and cancellation.
// Simulated lifecycle transitions are marked below. No click is synthesized.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {boot,base,settle} from './helpers/battle024.js';
import {mountInputScene} from './helpers/input097.js';
const origin=new URL(base).origin;
assert(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));
const browser=await chromium.launch();
const errors=[];
try{
 const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:320,height:568},serviceWorkers:'block'});
 p.setDefaultNavigationTimeout(180000);
 await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await p.routeWebSocket('**/*',()=>{});
 p.on('pageerror',e=>errors.push(e.message));
 await boot(p);
 await p.evaluate(mountInputScene);
 const cdp=await p.context().newCDPSession(p);
 const send=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
 const start=point=>send('touchStart',point);
 const end=()=>send('touchEnd');
 const move=point=>send('touchMove',point);
 const one=s=>p.locator(s).first();
 const box=async s=>{
  const b=await one(s).boundingBox();
  assert(b&&b.width&&b.height,s);
  return {...b,center:[b.x+b.width/2,b.y+b.height/2]};
 };
 const read=()=>p.evaluate(()=>q.read());
 const setup=async scene=>{await p.evaluate(scene=>q.setup(scene),scene);await settle(p);return read();};
 const title='.rune-title-action';
 const hand='.hand-cards>.word-card:not([hidden])';
 const board='.combat-sentence .word-card';
 const travel=async (from,to)=>{
  await start(from);
  for(let i=1;i<=4;i++)await move(from.map((v,j)=>v+(to[j]-v)*i/4));
 };
 const clean=async()=>assert.equal(await p.locator('.drag-ghost,.drag-source,.drop-before,.drop-after,.drop-replace,.rune-drag-source,.rune-drop-before,.rune-drop-after,.swap-progress').count(),0);
 const normal=await setup('normal');
 for(const mode of ['outside','excursion','touchCancel','second','scroll','modal','revision','disable','detach','rerender','orientation','hidden','blur']){
  const b=await box(title),[x,y]=b.center;
  const point=mode==='outside'?[b.x+2,y]:[x,y];
  await start(point);
  if(mode==='outside')await move([b.x-3,y]);
  if(mode==='excursion'){await move([x+29,y]);await move(point);}
  if(mode==='second')await send('touchStart',point,[x,y+55]);
  // DOM & lifecycle interruptions occur while the browser still owns contact.
  await p.evaluate(mode=>{
   const node=document.querySelector('.rune-title-action');
   if(mode==='scroll')node.closest('.rune-panel').dispatchEvent(new Event('scroll'));
   if(mode==='revision')node.closest('[data-input-revision]').dataset.inputRevision+='1';
   if(mode==='disable'){node.disabled=true;node.disabled=false;}
   if(mode==='detach'){const host=node.parentElement;node.remove();host.prepend(node);}
   if(mode==='rerender')q.show();
   if(mode==='modal'){
    document.dispatchEvent(new Event('atlas:cancel-drag'));
    const modal=document.createElement('dialog');
    document.body.append(modal);modal.showModal();modal.close();modal.remove();
   }
   if(mode==='orientation')window.dispatchEvent(new Event('orientationchange'));
   if(mode==='hidden'){
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
   }
   if(mode==='blur')window.dispatchEvent(new Event('blur'));
  },mode);
  if(mode==='touchCancel')await send('touchCancel');else await end();
  assert.deepEqual(await read(),normal,mode);
  await clean();
  await p.touchscreen.tap(...(await box(title)).center);
  assert.equal(await p.locator('.rune-reader[open] .equipped-row').count(),2,'recovered '+mode);
  await p.keyboard.press('Escape');
  await p.locator('dialog[open]').waitFor({state:'detached'});
 }
 console.log('13 interrupted contacts and immediate new taps PASS');
 // Simulated pointer-id reuse on the same connected node, without any click.
 const repeated=await p.evaluate(()=>{
  const node=document.querySelector('#discard-selected');
  const {x,y,width,height}=node.getBoundingClientRect();
  const fire=(type,id,dx=0)=>node.dispatchEvent(new PointerEvent(type,{pointerType:'touch',pointerId:id,
   clientX:x+width/2+dx,clientY:y+height/2,button:0,bubbles:true,cancelable:true}));
  const states=[];
  fire('pointerdown',8);fire('pointerup',9);states.push(q.view.discardMode);
  fire('pointermove',8,11);fire('pointerup',8);states.push(q.view.discardMode);
  for(let i=0;i<2;i++){
   fire('pointerdown',8);fire('pointermove',8,8);fire('pointerup',8);states.push(q.view.discardMode);
  }
  return states;
 });
 assert.deepEqual(repeated,[false,false,true,false]);
 assert.deepEqual(await read(),normal);

 const assigned=await setup('rows');
 const rects=await p.locator(board).evaluateAll(cards=>cards.map(n=>{
  const r=n.getBoundingClientRect();return {id:n.dataset.cardId,x:r.x,y:r.y,w:r.width,h:r.height};
 }));
 const boundary=rects.findIndex(r=>r.y>=rects[0].y+rects[0].h);
 assert(boundary>1);
 let expected=assigned.board.slice();
 const drag=async (from,to,target,after=false)=>{
  await travel(from,to);await end();await clean();
  const preview=await p.evaluate(()=>q.preview);
  assert.deepEqual(preview,target?[target,after]:null);
 };
 const at=(i,right=false)=>[rects[i].x+(right?rects[i].w-2:2),rects[i].y+rects[i].h*.35];
 await drag((await box(hand+' .card-body')).center,at(boundary),expected[boundary]);
 expected.splice(boundary,0,assigned.hand[0]);
 assert.deepEqual((await read()).board,expected);
 // Start with horizontal movement so portrait scroll arbitration hands off to drag.
 const transfer=async (from,to,anchor,after=false)=>{
  const before=await read();
  const item=await box('[data-card-id="'+from+'"] .card-body');
  await start(item.center);
  await move([item.center[0]+(item.x>150?-18:18),item.center[1]]);
  await move(to);await end();await clean();
  const preview=await p.evaluate(()=>q.preview);
  assert.deepEqual(preview,anchor?[anchor,after]:null);
  const next=await read();
  if(!anchor||before.hand.includes(anchor))return next;
  const ids=before.board.filter(id=>id!==from);
  ids.splice(ids.indexOf(anchor)+Number(after),0,from);
  assert.deepEqual(next.board,ids);
  assert.deepEqual(next.commands,[...before.commands,'REORDER_SENTENCE']);
  return next;
 };
 // Use short words for consistent width as they cross a row.
 const edge=async(id,right=false)=>{
  const b=await box('[data-card-id="'+id+'"]');
  return [b.x+(right?b.width-2:2),b.y+b.height*.35];
 };
 let state=await transfer(expected[2],await edge(expected[0]),expected[0]);
 state=await transfer(state.board[0],await edge(state.board[3]),state.board[3]);
 state=await transfer(state.board[1],await edge(state.board[boundary-1],true),state.board[boundary-1],true);
 const out=await transfer(state.board[0],[12,52]);
 assert.deepEqual(out,state);
 const target=await box(hand);
 const returned=await transfer(state.board[0],[target.x+2,target.y+target.height*.35],state.hand[0]);
 assert.deepEqual(returned.board,state.board.slice(1));
 assert(returned.hand.includes(state.board[0]));
 assert.deepEqual(returned.commands,[...state.commands,'RETURN_CARD']);
 assert.deepEqual(returned.commands,['ADD_CARD','REORDER_SENTENCE','REORDER_SENTENCE','REORDER_SENTENCE','RETURN_CARD']);
 console.log('Insert previews, row boundary, reorder, outside release and return PASS');
 const special=await setup('special');
 await one('.operation-use').tap();
 const operation=await read();
 assert.deepEqual(operation.commands,['USE_OPERATION']);
 assert(!operation.hand.includes(special.hand[0]));
 assert.equal(operation.left,special.left);
 assert.equal(operation.turns,special.turns);
 // A separate legally saveable first-stage fixture exercises actual local
 // storage. The assigned harbor scene skips campaign entry and cannot be saved.
 const before=await setup('save');
 await one('.rune-info').tap();
 await one('.rune-backward').tap();
 await p.keyboard.press('Escape');
 const restored=await p.evaluate(async()=>{
  const {LocalStore}=await import('/src/services/localStore.js');
  const {RunController}=await import('/src/game/runController.js');
  const {registryForVersion}=await import('/src/data/language/index.js');
  const profile=q.c.getProfile(),id=profile.playerId,state=q.c.getState();
  const store=new LocalStore({registry:registryForVersion(state)});
  await store.init();
  await store.saveProfile(profile);
  await store.saveRun(id,1,state);
  q.c=new RunController({profile});
  q.f.checked(q.c,{type:'RESUME_RUN',state:await store.loadRun(id,1)});
  q.show();
  return q.read();
 });
 const reverse=before.order.slice().reverse();
 assert.deepEqual(restored.order,reverse);
 assert.deepEqual(restored.commands,['REORDER_RUNES']);
 await one('#attack-submit').tap();
 await p.waitForFunction(()=>q.resolution&&!q.presenting);
 assert.deepEqual(await p.evaluate(()=>q.resolution.scoreTimeline.filter(e=>e.runeInstanceId).map(e=>e.runeInstanceId)),reverse);
 console.log('Operation, save, resume and next attack order PASS');
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
