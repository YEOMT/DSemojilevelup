import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base = process.env.SB_BASE_URL || 'http://127.0.0.1:5173/';
const browser = await chromium.launch();
try {
  const context = await browser.newContext({serviceWorkers: 'block'});
  const errors = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin
    ? route.continue() : route.abort());
  const open = async () => {
    const tab = await context.newPage();
    await tab.goto(base + '?debug=1#lobby');
    await tab.locator('#start-run').waitFor();
    return tab;
  };
  const first = await open();
  const {profile, other, snapshots} = await first.evaluate(async () => {
    const {LocalStore, canSaveRun} = await import('/src/services/localStore.js');
    const {RunController} = await import('/src/game/runController.js');
    const {registry} = await import('/src/data/language/index.js');
    const db = await new LocalStore({registry}).init();
    const profile = await db.createProfile('Slot A');
    const other = await db.createProfile('Slot B');
    profile.guidedTutorialCompletedVersion = '0.2.1';
    await db.saveProfile(profile);
    const c = new RunController({profile});
    const act = command => {
      const result = c.dispatch(command);
      if (!result.ok) throw Error(result.message);
      return result;
    };
    act({type: 'NEW_RUN', config: {seed: 'crescendo.1'}});
    act({type: 'START_BATTLE'});
    const start = c.getState();
    const id = word => start.combat.handIds.find(i => start.cardInstances[i].cardDefId === 'card.' + word);
    act({type: 'ADD_CARD', cardId: id('i')});
    act({type: 'ADD_CARD', cardId: id('run')});
    act({type: 'SET_FORM', cardId: id('run'), formId: 'form.run.present'});
    const snapshots = [c.getState()];
    const {resolution} = act({type: 'SUBMIT'});
    if (canSaveRun(c.getState())) throw Error('Unsafe save during attack');
    act({type: 'FINISH_PRESENTATION', attackId: resolution.attackId});
    snapshots.push(c.getState());
    act({type: 'SKIP_REWARD', offerId: c.getState().reward.offerId});
    snapshots.push(c.getState());
    for (const [i, run] of snapshots.entries()) await db.saveRun(profile.playerId, i + 1, run, null);
    db.db.close();
    return {profile, other, snapshots};
  });
  assert.deepEqual(snapshots.map(s => s.status), ['BATTLE', 'REWARD', 'BETWEEN_BATTLES']);
  const verify = async tab => {
    const actual = await tab.evaluate(async ({profile, other}) => {
      const {LocalStore} = await import('/src/services/localStore.js');
      const {RunController} = await import('/src/game/runController.js');
      const {registry} = await import('/src/data/language/index.js');
      const db = await new LocalStore({registry}).init();
      if (!(await db.listSlots(other.playerId)).every(row => row.empty)) throw Error('Cross-profile slot leak');
      const restored = [];
      for (const slot of [1, 2, 3]) {
        const c = new RunController({profile});
        const result = c.restoreRun(await db.loadRun(profile.playerId, slot));
        if (!result.ok) throw Error(result.message);
        restored.push(c.getState());
      }
      db.db.close();
      return restored;
    }, {profile, other});
    assert.deepEqual(actual, snapshots);
  };
  await first.reload();
  await first.locator('#start-run').waitFor();
  await verify(first);
  await first.close();
  await verify(await open());
  assert.deepEqual(errors, []);
  console.log('PASS three IndexedDB slots, two profiles, reload and new tab, full RunState equality');
} finally {
  await browser.close();
}
