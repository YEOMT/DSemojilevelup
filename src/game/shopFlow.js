// A run keeps its own ordering, even across app upgrades. No marker = historical entry-first flow.
export const SHOP_FLOW_POLICY = 'BOSS_REWARD_FIRST_V1';
export const SHOP_BEFORE_ENTRY_POLICY = 'SHOP_BEFORE_ENTRY_V2';
export const SHOP_BOUNDARIES = Object.freeze({
  'stage.02':'STAGE1_CLEAR', 'stage.04':'STAGE3_CLEAR', 'stage.06':'STAGE5_CLEAR',
  'stage.08':'STAGE7_CLEAR', 'stage.10':'STAGE9_CLEAR', 'stage.final':'STAGE10_CLEAR',
});
export const usesShopBeforeEntry = run => run?.version === '0.14.0' && run.config?.shopFlowPolicy === SHOP_BEFORE_ENTRY_POLICY;
export const usesPostBossShop = run => usesShopBeforeEntry(run) ||
  (['0.11.0','0.12.0','0.12.1','0.14.0'].includes(run?.version) && run.config?.shopFlowPolicy === SHOP_FLOW_POLICY);
export const isPreparedShopIntro = run => usesPostBossShop(run) && run.status === 'STAGE_INTRO' && run.combat === null && run.shop?.stageId === run.progress.stageId && run.shop.closed === true;

// Only the current V2 shop/arrival boundary may have stock but no entry receipt.
export function shopBeforeGrant(run) {
  const stage = run.progress.stageId;
  return usesShopBeforeEntry(run) && run.progress.roundIndex === 0 && run.combat === null &&
    run.shop?.stageId === stage && run.milestoneIds.includes(SHOP_BOUNDARIES[stage]) &&
    ((run.status === 'SHOP' && !run.shop.closed) || isPreparedShopIntro(run)) && !run.entryGrants[stage];
}
