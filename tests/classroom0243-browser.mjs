/** Local browser only. Set QR_DECODER to a test-only jsQR dist for pixel round trips. */
import {chromium,expect} from '@playwright/test';
import {mkdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {OFFICIAL_GAME_URL as url} from '../src/config/publicIdentity.js';
const base=process.env.SB_BASE_URL||'http://127.0.0.1:5173/';
const out='.local-validation/v0243/classroom';
await mkdir(out,{recursive:true});
const png=await readFile('public/assets/SyntaxAtlas_QR.png');
assert.equal(createHash('sha256').update(png).digest('hex'),'a514f774a36e7712e5cfa127cf36b145f04bbb1e7ff08c1f8b183226491828a4');
assert.equal(url,'https://yeomt.github.io/SyntaxAtlas/');
const b=await chromium.launch(),errors=[];
const decoder=await b.newPage();
async function decode(bytes){
 if(!process.env.QR_DECODER)return;
 const actual=await decoder.evaluate(async src=>{
  const img=new Image();img.src='data:image/png;base64,'+src;await img.decode();
  const c=document.createElement('canvas'),g=c.getContext('2d');
  c.width=img.width;c.height=img.height;g.drawImage(img,0,0);
  return jsQR(g.getImageData(0,0,c.width,c.height).data,c.width,c.height)?.data;
 },bytes.toString('base64'));
 assert.equal(actual,url);
}
try{
 if(process.env.QR_DECODER)await decoder.addScriptTag({path:process.env.QR_DECODER});
 await decode(png);
 for(const [width,height,deviceScaleFactor] of [[390,844,2],[320,568,1],[360,800,1.5],[430,932,1],[667,375,1],[844,390,1],[768,1024,1],[820,1180,1],[1023,768,1],[1024,768,1],[1025,768,1],[1180,820,1],[1366,768,1],[1440,800,1.25],[1796,1005,1],[1920,1080,1],[2048,1243,1],[2048,1280,1]]){
  const mobile=width<=1180;
  const p=await b.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor});
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});p.setDefaultTimeout(6500);
  await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  await p.route('**/src/services/firestoreHallTransport.js*',r=>r.fulfill({contentType:'text/javascript',body:'export const createFirestoreHallTransport=()=>({configured:true,getUid(){throw Error("unexpected auth")}})'}));
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{if(window.reject)throw Error();window.copied=text;}}});
   Object.defineProperty(navigator,'share',{value:async data=>{window.payload=data;throw new DOMException('cancel','AbortError');}});
  });
  await p.goto(base+'?seed=PRIVATE#lobby',{timeout:30000});
  const loc=s=>p.locator(s),dialog=loc('.classroom-dialog[open]'),btn=name=>dialog.getByRole('button',{name,exact:true});
  const act=l=>mobile?l.tap():l.click();
  await loc('#player-name').fill('별명');
  await expect(loc('#share-best')).not.toBeChecked();
  await loc('#share-best').check();
  await loc('.seed-details summary').click();await loc('#run-seed').fill('my seed');
  await loc('.seed-details summary').click();
  await p.evaluate(()=>scrollTo(0,0));await p.evaluate(()=>document.fonts.ready);
  if([390,1440,320,667].includes(width))await p.screenshot({path:out+'/lobby-'+width+'.jpg',quality:90,fullPage:true});
  const bounds=await p.evaluate(()=>[...document.querySelectorAll('.lobby-topbar button')].filter(n=>n.offsetWidth).map(n=>{const r=n.getBoundingClientRect();return [r.left,r.right];}));
  assert.ok(bounds.every(([l,r])=>l>=-1&&r<=width+1),JSON.stringify(bounds));
  await act(loc('.lobby-menu'));await act(btn('QR 공유하기'));
  await expect(dialog.getByRole('heading')).toHaveText('QR 공유하기');
  await expect(dialog.locator('input')).toHaveValue(url);
  const image=dialog.locator('img');
  await image.evaluate(i=>i.decode());
  for(const zoom of [false,true]){
   if(zoom)await act(btn('크게 보기'));
   await image.scrollIntoViewIfNeeded();
   const r=await image.boundingBox();
   assert.ok(Math.abs(r.width-r.height)<1&&r.y>=0&&r.y+r.height<=height+1,JSON.stringify(r));
   if(zoom)assert.ok(r.width>=Math.min(width,height)*.74);
   await decode(await image.screenshot());
   if([390,1440,320,667,820].includes(width))await p.screenshot({path:out+'/'+(zoom?'zoom':'share')+'-'+width+'.png'});
  }
  await p.goBack();await expect(btn('크게 보기')).toBeVisible();
  await act(btn('링크 복사'));assert.equal(await p.evaluate(()=>window.copied),url);
  await act(btn('공유하기'));assert.deepEqual(await p.evaluate(()=>window.payload),{title:'Syntax Atlas',url});
  if(width===390||width===1440){
   const download=p.waitForEvent('download');
   await act(dialog.getByText('QR 저장',{exact:true}));
   const bytes=await readFile(await (await download).path());assert.deepEqual(bytes,png);await decode(bytes);
   await p.evaluate(()=>window.reject=true);await act(btn('링크 복사'));
   await expect(dialog.getByRole('status')).toContainText('직접 복사');
   assert.equal(await dialog.locator('input').evaluate(e=>e.selectionEnd-e.selectionStart),url.length);
  }
  await p.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
  await expect(loc('.lobby-menu')).toBeFocused();await expect(loc('#player-name')).toHaveValue('별명');
  await expect(loc('#run-seed')).toHaveValue('my seed');await expect(loc('#share-best')).toBeChecked();
  if(width===390){
   await loc('#player-name').focus();
   await p.setViewportSize({width,height:520});
   await loc('#player-name').fill('별명');
   await loc('#player-name').scrollIntoViewIfNeeded();
   const field=await loc('#player-name').boundingBox();
   assert.ok(field.y>=0&&field.y+field.height<=520);
   await p.setViewportSize({width,height});
   await p.evaluate(async()=>{
    const {renderLobby}=await import('/src/ui/lobby.js');
    const profiles=['a','b'].map(playerId=>({playerId,displayName:'동명'}));
    window.calls=[];
    window.select=(id,mode)=>renderLobby(document.querySelector('#app'),{
     profiles,activeProfile:profiles.find(o=>o.playerId===id),onStart:c=>calls.push(c),
     hall:{configured:true,participationChoice:async()=>{
      if(mode==='slow')return new Promise(res=>window.resume=()=>res({checked:true}));
      if(mode==='failure')throw Error('read failed');
      return {checked:id==='a',needsConfirmation:id==='a'};
     },setParticipation:async(key,enabled)=>{
      if(mode==='quota')throw Error('write failed');
      calls.push([key,enabled]);
     }}});
    select('a','slow');select('b');resume();
   });
   const toggle=loc('#share-best');
   await expect(toggle).toBeEnabled();await expect(toggle).not.toBeChecked();
   await p.evaluate(()=>select('a'));
   await expect(toggle).toBeChecked();
   await loc('#start-run').tap();
   await expect(loc('dialog[open]')).toContainText('공용 랭킹에 참여할까요?');
   assert.deepEqual(await p.evaluate(()=>calls),[]);
   await p.getByRole('button',{name:'이 기기에만 저장'}).tap();
   assert.deepEqual(await p.evaluate(()=>calls[0]),['a',false]);
   for(const mode of ['failure','quota']){
    await p.evaluate(mode=>select('b',mode),mode);
    if(mode==='quota')await toggle.tap();
    await expect(toggle).not.toBeChecked();await expect(loc('#share-notice')).toContainText('이 기기에만');
    await loc('#start-run').tap();
   }
   assert.deepEqual(await p.evaluate(()=>calls.slice(1).map(c=>[c.profileId,c.localOnly])),[['a',true],['b',true],['b',true]]);
  }
  if(width===1440){
   await p.route('**/SyntaxAtlas_QR.png',r=>r.abort());
   await loc('.quick-qr').click();await expect(dialog.getByRole('status')).toContainText('불러오지');
   await p.evaluate(()=>window.reject=false);await btn('링크 복사').click();
   await expect(dialog.getByRole('status')).toHaveText('게임 주소를 복사했어요.');
   await p.mouse.click(2,2);await expect(dialog).toHaveCount(0);
  }
  console.log(width,height,'PASS',process.env.QR_DECODER?'decoded':'hash only');await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await b.close();}
