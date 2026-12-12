import {createBossArena} from './bossArena.js';
import {compactBossIcons,showBossProgress} from './bossGuide.js';

const views=new WeakMap();
export const bossViewFor=root=>views.get(root);

// Retained alongside the monster. No attack ID, art or timer enters a saved run.
export function bindBossView(root,enemy){
 const stage=root.querySelector('.enemy-area');
 const status=()=>stage.querySelector('.boss-status-compact');
 const arena=createBossArena(stage,enemy.bossMechanic,{onCompact:keys=>compactBossIcons(status(),keys)});
 const seen=new Set();
 const view={
  begin(resolution){if(!seen.has(resolution.attackId))arena.begin(resolution);},
  impact(resolution,feedback,options){
   if(seen.has(resolution.attackId))return;
   seen.add(resolution.attackId);
   arena.impact(resolution,options);
   showBossProgress(status(),feedback,options);
  },
  sync:(mechanic,killed)=>arena.sync(mechanic,killed),
  cleanup(){arena.cleanup();views.delete(root);}
 };
 views.set(root,view);
 return view;
}
