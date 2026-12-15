/** Real UI, controller and IndexedDB. Assigned starting victories, no network or natural campaign. */
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const base = process.env.SB_BASE_URL || 'http://127.0.0.1:5173/';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin
    ? route.continue() : route.abort());
  const loc = selector => page.locator(selector);
  const dialog = loc('dialog[open]');
  const button = name => dialog.getByRole('button', { name, exact: true });
  const close = () => dialog.locator('.dialog-header button').click();
  const state = () => page.evaluate(() => __SB_DEV__.getState());
  const read = slot => page.evaluate(slot => db.loadRun(owner, slot), slot);
  const writes = () => page.evaluate(() => window.writes);
  const openSave = async selector => {
    const action = loc(selector + ' .save-action');
    await expect(action).toHaveText('저장하기');
    await action.click();
    await expect(button('슬롯 1 저장')).toBeEnabled();
  };
  await page.goto(base + '?debug=1#lobby');
  await loc('#start-run').waitFor();
  await page.evaluate(async () => {
    const { LocalStore } = await import('/src/services/localStore.js');
    const { registry } = await import('/src/data/language/index.js');
    const { RunController } = await import('/src/game/runController.js');
    const db = await new LocalStore({ registry }).init();
    const profile = await db.createProfile('Return QA');
    profile.guidedTutorialCompletedVersion = '0.2.1';
    await db.saveProfile(profile);
    for (const slot of [1, 3]) {
      const c = new RunController({ profile });
      if (!c.dispatch({ type: 'NEW_RUN', config: { seed: 'reward.return.' + slot } }).ok) throw Error('setup');
      const s = c.getState();
      s.economy.gold = 100;
      Object.assign(s.progress, { roundIndex: slot - 1, battleNumber: slot });
      c._beginBattle(s);
      s.combat.enemyState.hp = 0;
      c._settleVictory(s);
      await db.saveRun(profile.playerId, slot, s, null);
    }
    db.db.close();
  });
  await page.reload();
  await loc('#load-run').click();
  await button('슬롯 1 불러오기').click();
  const choices = dialog.locator('.mixed-rewards [data-choice-id]');
  await expect(choices).toHaveCount(3);
  const first = await state();
  await page.evaluate(async () => {
    const { LocalStore } = await import('/src/services/localStore.js');
    const { registry } = await import('/src/data/language/index.js');
    window.db = await new LocalStore({ registry }).init();
    window.owner = __SB_DEV__.getProfile().playerId;
    window.writes = 0;
    const write = LocalStore.prototype.saveRun;
    LocalStore.prototype.saveRun = async function (...args) {
      window.writes++;
      if (window.failWrite) throw Error('QuotaExceededError');
      if (window.holdWrite) await new Promise(resolve => { window.releaseWrite = resolve; });
      return write.apply(this, args);
    };
  });
  const unchanged = async () => {
    await expect(choices).toHaveCount(3);
    assert.deepEqual(await choices.evaluateAll(rows => rows.map(x => x.dataset.choiceId)),
      first.reward.choices.map(x => x.choiceId));
    assert.deepEqual(await state(), first);
    await expect(dialog).toHaveCount(1);
  };
  const fromReward = () => openSave('dialog[open] .dialog-footer');
  await button('사전').click();
  await expect(dialog.locator('.dictionary-toolbar')).toBeVisible();
  await page.keyboard.press('Escape');
  await unchanged();
  await fromReward();
  await button('슬롯 1 저장').click();
  await button('취소').click();
  await button('슬롯 1 저장').click();
  await page.keyboard.press('Escape');
  await expect(button('슬롯 1 저장')).toBeEnabled();
  await close();
  await unchanged();
  assert.equal(await writes(), 0);

  await fromReward();
  const status = dialog.locator('[role=status]');
  await page.evaluate(() => { window.holdWrite = true; });
  await button('슬롯 2 저장').dblclick();
  await expect(status).toHaveText('처리 중입니다…');
  await page.keyboard.press('Escape');
  await expect(dialog.locator('.dialog-header button')).toBeDisabled();
  assert.equal(await page.evaluate(async () => (await db.listSlots(owner))[1].empty), true);
  await page.evaluate(() => { window.holdWrite = false; releaseWrite(); });
  await expect(status).toContainText('슬롯 2에 저장했습니다');
  assert.equal(await writes(), 1);
  assert.deepEqual(await read(2), first);
  const prior = await read(3);
  await page.evaluate(() => { window.failWrite = true; });
  await button('슬롯 3 저장').click();
  await button('덮어쓰기').click();
  await expect(status).toContainText('QuotaExceededError');
  assert.deepEqual(await read(3), prior);
  await page.evaluate(() => { window.failWrite = false; });
  await close();
  await unchanged();
  console.log('PASS close, Escape, overwrite cancellation, 0 read-only writes, double click, delayed success and failed overwrite');

  // A queued close must not reopen an old offer on top of a replacement dialog.
  await fromReward();
  await page.evaluate(async () => {
    const { modal } = await import('/src/ui/dom.js');
    document.querySelector('dialog[open] .dialog-header button').click();
    modal('Replacement', 'Different flow');
  });
  await expect(dialog.locator('h2')).toHaveText('Replacement');
  await close();
  await expect(dialog).toHaveCount(0);
  await loc('.reward-access').getByText('보상 다시 열기').click();
  await unchanged();
  await loc('#skip-reward').click();
  await loc('#next-battle').waitFor();
  const between = await state();
  assert.equal(between.economy.gold, first.economy.gold + first.reward.skipGold);
  const saveCurrent = async selector => {
    const before = await state(), count = await writes();
    await openSave(selector);
    await button('슬롯 2 저장').click();
    await button('덮어쓰기').click();
    await expect(status).toContainText('슬롯 2에 저장했습니다');
    await close();
    assert.equal(await writes(), count + 1);
    assert.deepEqual(await read(2), before);
    assert.deepEqual(await state(), before);
  };
  await saveCurrent('.preparation-actions');
  await openSave('.preparation-actions');
  await button('슬롯 1 불러오기').click();
  await unchanged();
  await fromReward();
  await button('슬롯 3 불러오기').click();
  await expect(choices).toHaveCount(3);
  assert.deepEqual(await state(), prior);
  assert.notEqual(prior.reward.offerId, first.reward.offerId);
  assert.deepEqual(await choices.evaluateAll(rows => rows.map(x => x.dataset.choiceId)),
    prior.reward.choices.map(x => x.choiceId));
  await dialog.locator('[data-rune-id] button').first().click();
  await loc('#leave-shop').waitFor();
  const shop = await state();
  assert.equal(shop.runes.orderedInstanceIds.length, prior.runes.orderedInstanceIds.length + 1);
  await loc('.shop-item[data-item-kind=CARD] button:enabled').first().click();
  await expect(loc('.shop-item[data-purchased=true]')).toHaveCount(1);
  await saveCurrent('.shop-footer');
  for (const service of ['연마', '제거']) {
    await page.getByRole('button', { name: service + ' 대상 선택' }).click();
    await dialog.locator('[data-target-id]:enabled').first().click();
    if (service === '제거') await loc('#confirm-card-service').click();
    await loc('#confirm-card-service').click();
    await expect(dialog).toHaveCount(0);
    if(service==='연마'){
      const saved=await state();
      await loc('.polish-feedback.polish-success').click();
      await expect(loc('.polish-feedback.polish-success')).toHaveCount(0);
      assert.deepEqual(await state(),saved);
    }
    await saveCurrent('.shop-footer');
  }
  const purchased = await state();
  assert.equal(purchased.shop.services.POLISH.used && purchased.shop.services.REMOVE.used, true);
  assert.deepEqual(purchased.rng, shop.rng);
  console.log('PASS replacement, exact reward skip / choice, controller change and exact save after purchase, polish and removal');

  await openSave('.shop-footer');
  await button('슬롯 1 불러오기').click();
  await unchanged();
  await fromReward();
  await page.evaluate(() => { window.holdWrite = true; });
  await button('슬롯 2 저장').click();
  await button('덮어쓰기').click();
  await expect(status).toHaveText('처리 중입니다…');
  await page.evaluate(() => { location.hash = 'lobby'; });
  await loc('#start-run').waitFor();
  await page.evaluate(() => releaseWrite());
  await page.waitForFunction(async () => (await db.loadRun(owner, 2)).status === 'REWARD');
  await expect(dialog).toHaveCount(0);
  await expect(loc('#start-run')).toBeVisible();
  await expect(loc('#toast')).not.toContainText('슬롯 2 저장 완료');
  console.log('PASS delayed save response after lobby navigation cannot revive or announce old reward');

  const count = await writes();
  await loc('#start-run').click();
  await loc('#start-battle').waitFor();
  const entry = await state();
  assert.equal(entry.status, 'STAGE_INTRO');
  await loc('.topbar').getByRole('button', { name: '불러오기', exact: true }).click();
  await expect(button('슬롯 1 불러오기')).toBeEnabled();
  await expect(button('슬롯 1 저장')).toBeDisabled();
  await close();
  await loc('#start-battle').click();
  const loadOnly = loc('.preparation-actions .save-action');
  await expect(loadOnly).toHaveText('불러오기');
  await loadOnly.click();
  await expect(button('슬롯 1 불러오기')).toBeEnabled();
  await expect(button('슬롯 1 저장')).toBeDisabled();
  await close();
  assert.equal(await writes(), count);
  assert.deepEqual(await state(), entry);
  assert.deepEqual(errors, []);
  console.log('PASS first entry and preview allow load, disable save and leave run and writes unchanged');
} finally {
  await browser.close();
}
