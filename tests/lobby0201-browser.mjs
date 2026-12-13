/** Chromium layout, actual lobby controls and isolated profile/config fixtures. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {APP_VERSION} from '../src/appVersion.js';

const base=process.env.SB_BASE_URL??'http://127.0.0.1:5194/';
const browser=await chromium.launch();
const views=[[1366,768,false],[1920,1080,false],[1024,768,true],[360,740,true],[390,844,true],[844,390,true],[390,844,true,690],[844,390,true,310]];
const resize=async(page,h)=>{
  await page.evaluate(h=>{
    Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>h});
    visualViewport.dispatchEvent(new Event('resize'));
  },h);
  await page.waitForFunction(h=>document.querySelector('#app').clientHeight===h,h);
};
try {
 for(const [width,height,touch,visible=height] of views) {
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+'#lobby',{timeout:90000});
  await page.locator('#start-run').waitFor();
  if(visible!==height)await resize(page,visible);
  const top=page.locator('.lobby-topbar'),card=page.locator('.setup-card');
  await expect(page.locator('.hero h1')).toBeVisible();
  await expect(page.locator('.hero-description')).toHaveText('단어 카드로 영어 문장을 만들어 몬스터를 쓰러뜨리세요.');
  await expect(page.locator('.hero-eyebrow')).toHaveText('SENTENCE BECOMES POWER');
  await expect(page.locator('.lobby-slogan')).toHaveText('Every world begins with a word.');
  await expect(page.locator('.lobby-signature')).toHaveText('Developed by YeomT');
  const slogan=await page.locator('.lobby-slogan').boundingBox(),byline=await page.locator('.lobby-signature').boundingBox();
  assert.ok(slogan && byline && slogan.x>=0 && byline.x+byline.width<=width+1);
  assert.ok(slogan.x+slogan.width<=byline.x || slogan.y+slogan.height<=byline.y);
  const setupBounds=await card.boundingBox();
  assert.ok(byline.y>=setupBounds.y+setupBounds.height);
  await expect(page.getByRole('img',{name:'11개 지역, 50번의 전투'})).toHaveCount(1);
  assert.equal(await page.locator('.region-summary').textContent(),'11 REGIONS　✦　50 BATTLES');
  await expect(page.locator('.region-name-list')).toHaveCount(0);
  await expect(card.locator('.traveler-summary')).toHaveText('여행자 · 난이도 1');
  await expect(card.locator('.traveler-summary')).toBeVisible();
  await expect(card).not.toContainText('난이도 2');
  await expect(card.locator('.vocabulary-field small')).toHaveText('어휘만 달라집니다. 점수와 전투 규칙은 같습니다.');
  await expect(card.locator('input[type=radio]:checked')).toHaveValue('BEGINNER');
  if(width>height){
    await expect(page.locator('.hero-card-fan')).toBeVisible();
    await expect(page.locator('.hero-word-card strong')).toHaveText(['I','make','stories']);
  }else await expect(page.locator('.hero-card-fan')).toBeHidden();
  const geometry=async()=>await page.evaluate(()=>{
    const node=s=>document.querySelector(s),box=s=>node(s).getBoundingClientRect();
    const panel=box('.setup-card'),main=box('.lobby'),seed=box('.seed-details'),load=box('.setup-actions .secondary'),hall=box('#open-hall-of-fame');
    const nav=[...document.querySelectorAll('.lobby-topbar button')].map(n=>n.getBoundingClientRect());
    const headerFits=nav.every((b,i)=>b.x>=0&&b.right<=innerWidth&&b.height>=40&&(!i||nav[i-1].right<=b.x));
    const range=document.createRange();range.selectNodeContents(node('.region-summary'));
    return {panelHeight:panel.height,center:Math.abs((main.top+main.bottom-panel.top-panel.bottom)/2),gap:box('.setup-actions').top-seed.bottom,
      hallBottom:hall.bottom,equal:load.y===hall.y&&load.height===hall.height&&Math.abs(load.width-hall.width)<1,
      headerFits,oneLine:range.getBoundingClientRect().height<=parseFloat(getComputedStyle(node('.region-summary')).fontSize)*1.8,
      overflow:document.querySelector('#app').scrollWidth-innerWidth};
  });
  const before=await geometry();
  console.log(width,visible,JSON.stringify(before));
  assert.ok(before.headerFits&&before.oneLine&&before.equal&&before.overflow<=1&&before.hallBottom<=visible);
  const controls=top.locator('button');
  await expect(controls).toHaveCount(5);
  for(const [i,name] of [/소리/,/전체화면/,/앱으로 설치/,/내 기록/,/설정/].entries())await expect(controls.nth(i)).toHaveAccessibleName(name);
  if(width>=1024){
    assert.ok(before.center<=1&&before.gap>=18&&before.gap<=24);
    await page.locator('.seed-details summary').click();
    const open=await geometry();
    assert.ok(open.panelHeight>before.panelHeight&&open.gap>=18&&open.center<=1);
    await page.locator('.seed-details summary').click();
  }
  const name=page.locator('#player-name');
  await name.fill('빛 & 별 <atlas>');
  const settings=top.getByRole('button',{name:'설정',exact:true});
  await settings.click();
  await expect(page.locator('dialog .game-info')).toHaveText('게임 정보 · Syntax Atlas v'+APP_VERSION);
  await page.keyboard.press('Escape');
  if(touch){
    await controls.first().tap();
    const mute=page.locator('.sound-dialog input[type=checkbox]');
    await mute.check();
    await expect(controls.first()).toHaveAccessibleName(/음소거 중/);
    await mute.uncheck();await page.keyboard.press('Escape');
    await controls.nth(1).tap();
    await expect(controls.nth(1)).toHaveAttribute('aria-pressed','true');
    await expect(controls.nth(1)).toHaveAccessibleName('전체화면 종료');
    await controls.nth(1).tap();
    await expect(controls.nth(1)).toHaveAttribute('aria-pressed','false');
    await controls.nth(2).tap();
    await expect(page.locator('.install-guide-dialog .install-browser-select')).toBeVisible();
    await page.keyboard.press('Escape');
    await controls.nth(3).tap();await expect(page.locator('dialog[open]')).toBeVisible();await page.keyboard.press('Escape');
    await expect(name).toHaveValue('빛 & 별 <atlas>');
    await page.getByRole('radio',{name:'고급'}).check();
    await page.locator('.seed-details summary').click();await page.locator('#run-seed').fill('keyboard-test');
    await name.focus();await resize(page,Math.max(210,visible-190));
    await expect(page.locator('html')).toHaveAttribute('data-keyboard','true');
    await page.locator('#open-hall-of-fame').scrollIntoViewIfNeeded();
    await name.evaluate(n=>n.blur());await resize(page,visible);
    if(width===390&&height===visible){
      await page.evaluate(()=>delete visualViewport.height);
      await page.setViewportSize({width:844,height:390});
      await expect(page.locator('html')).toHaveAttribute('data-portrait','false');
      await page.setViewportSize({width,height});
      await expect(page.locator('html')).toHaveAttribute('data-portrait','true');
    }
    await expect(name).toHaveValue('빛 & 별 <atlas>');
    await expect(page.locator('#run-seed')).toHaveValue('keyboard-test');
    await expect(page.getByRole('radio',{name:'고급'})).toBeChecked();
  }
  if(width===1366||width===1024||width===390&&visible===height){
    await page.evaluate(async()=>{
      const {renderLobby}=await import('/src/ui/lobby.js');
      window.calls=[];
      const profile={playerId:'lobby-test',displayName:'문장을만드는여행자',settings:{vocabularyMode:'STANDARD'}};
      const mount=activeProfile=>renderLobby(document.querySelector('#app'),{profiles:[profile],activeProfile,
        onStart:config=>calls.push(config),onCreateProfile:()=>mount(null),onProfile:id=>mount(id?profile:null)});
      mount(profile);
    });
    await expect(page.getByRole('radio',{name:'중급'})).toBeChecked();
    await page.locator('.seed-details summary').click();
    await page.locator('#run-seed').fill('fixed-seed');
    for(const [index,mode] of ['BEGINNER','STANDARD','ADVANCED','FREE'].entries()){
      await page.locator('#vocabulary-mode input').nth(index).check();
      await page.locator('#start-run').click();
      assert.deepEqual(await page.evaluate(()=>calls.at(-1)),{character:'traveler',difficulty:1,displayName:'문장을만드는여행자',profileId:'lobby-test',seed:'fixed-seed',vocabularyMode:mode});
    }
    await page.getByRole('button',{name:'새 프로필'}).click();
    await name.fill('새 여행자');await page.locator('#start-run').click();
    assert.equal(await page.evaluate(()=>calls.at(-1).displayName),'새 여행자');
    await page.getByLabel('로컬 프로필 선택').selectOption('lobby-test');
    await expect(page.getByLabel('로컬 프로필 선택')).toHaveValue('lobby-test');
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('PASS lobby 0.20.1 Chromium / emulated touch, synthetic visual viewport and isolated profile fixtures');
}finally{await browser.close();}
