// Idle alpha >= 16 in the original pair's bottom-centred virtual canvas.
// Use a single planted scale for idle, reaction and every golem core state.
// The hit canvas can be much wider than the idle (notably the Sky Gatekeeper).
const silhouettes={
  'boss.stage1':[51,47,1221,1207],
  'boss.stage2':[23,76,1232,1199],
  'boss.stage3':[11,17,1302,1180],
  'boss.stage4':[289,34,1021,1153],
  'boss.stage5':[222,14,1038,1246],
  'boss.stage6':[233,21,1232,1219], // 1254 wide, centred in 1312
  'boss.stage7':[30,159,1223,1160],
  'boss.stage8':[70,10,1221,1218],
  'boss.stage9':[95,7,1162,1241],
  'boss.stage10':[0,0,1254,1253],
  'boss.final.surface':[8,4,1250,1249],
  'boss.final.deep':[177,12,1048,1239],
  'boss.final.universal':[42,2,1205,1235],
};
const finales={'boss.final.surface':1,'boss.final.deep':2,'boss.final.universal':3};

export function bossStage(slot,avatar,enemy,art,settings){
  if(!['REGIONAL_BOSS','FINAL_BOSS'].includes(enemy.kind))return null;
  const id=enemy.enemyId,phase=finales[id]??0;
  const [w,h,l,,r]=art.bounds;
  const bounds=silhouettes[id]??art.bounds.slice(2);
  const [left,top,right,bottom]=bounds,cx=(left+right)/2;
  // These two pairs contain very faint pixels out to the canvas edge.
  // Reserve actual hit extremities, without sizing to transparent padding.
  const [minX,maxX]=id==='boss.stage6'?[225,1241]:id==='boss.stage7'?[22,1241]:[l,r];
  const target=phase ? .95+.007*phase : id==='boss.stage7' ? .902 : .926;
  const stage=slot.closest('.enemy-area');
  stage.dataset.bossStage=id;
  const light=slot.ownerDocument.createElement('div');
  light.className='boss-aura';light.setAttribute('aria-hidden','true');
  slot.prepend(light);
  slot.style.setProperty('--aura-level',String(.64+.11*phase));
  const reduce=slot.ownerDocument.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
  let entered=false,landing=null,shake=null,rest=null;
  function settle(){
    entered=true;
    landing?.cancel();shake?.cancel();landing=shake=null;
  }
  return {
    bounds:[w,h,...bounds],
    fit(box,unit,x,y){
      // Only the stage and the two poses limit scale. The HUD is free to reflow.
      const wanted=box.height*target;
      const factor=Math.min(wanted/(bottom-top),(box.width/2-2)/Math.max(cx-minX,maxX-cx));
      const floor=box.height*(phase ? .012 : .026);
      const height=(bottom-top)*factor,width=(right-left)*factor;
      rest={left:(box.width-width)/2,top:box.height-floor-height,width,height};
      slot.style.setProperty('--boss-height',height+'px');
      slot.style.setProperty('--boss-ground',floor+'px');
      return {scale:factor/unit,origin:x+cx*unit,foot:y+bottom*unit,ground:box.bottom-floor,wanted,height};
    },
    restingRect(){
      if(!rest)return null;
      const b=slot.getBoundingClientRect();
      return {...rest,left:b.left+rest.left,top:b.top+rest.top};
    },
    show(visible,dead){
      light.hidden=!visible||dead;
      if(dead){settle();return;}
      if(entered||!visible)return;
      entered=true;
      if(settings?.effectsOff||settings?.reducedMotion||reduce.matches||!avatar.animate||slot.ownerDocument.hidden)return;
      const duration=390+phase*26;
      // Animate the outer avatar only. The alpha fit, breath, core and recoil
      // keep their own transforms. Starting an attack cancels this cue immediately.
      landing=avatar.animate([
        {transform:'translateY(-0.2%) scale(1.012)',filter:'brightness(1.24)',opacity:.55},
        {offset:.56,transform:'translateY(.5%) scale(1.009,.985)',filter:'brightness(1.06)',opacity:1},
        {transform:'none',filter:'brightness(1)',opacity:1}
      ],{duration,easing:'ease-out'});
      const scenery=stage.closest('.responsive-battle')?.querySelector('.combat-backdrop');
      shake=scenery?.animate([{translate:'0 0'},{translate:'0 1px'},{translate:'0 -0.7px'},{translate:'0 0'}],
        {delay:duration*.45,duration:135});
    },
    settle,
    pause(value){for(const cue of [landing,shake])if(cue&&cue.playState!=='finished')value?cue.pause():cue.play();},
  };
}
