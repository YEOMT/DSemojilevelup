import {scoreHeatVisual} from './scoreHeat.js';

// Presentation starting values only. These never feed damage, boss rules or RNG.
export const IMPACT_THRESHOLDS=Object.freeze([100,300,600,1000,2000,5000]);
const tuning=[
 [0,24,30,.005,4,1],[1,25,40,.01,8,2],[2,40,50,.015,12,2],
 [3,55,60,.02,18,3],[4,70,70,.03,24,3],[6,90,85,.04,36,4],[8,110,100,.05,48,4],
];
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0?n:0;

/** Derive bounded decoration from a committed receipt; retain power vs HP loss separately. */
export function impactProfile(receipt,options={}){
 const power=nonnegative(receipt.finalPower),actualHpLoss=nonnegative(receipt.actualHpLoss);
 const maxHp=Math.max(1,nonnegative(receipt.visualBasis?.enemyMaxHp??receipt.visualBasis?.enemyBefore?.maxHp??receipt.enemyHpBefore));
 const tier=IMPACT_THRESHOLDS.filter(n=>power>=n).length;
 const [baseShake,baseStop,flash,compression,particles,layers]=tuning[tier];
 const grammar=['INCOMPLETE_SENTENCE','ACCURACY_ZERO'].includes(receipt.zeroReason);
 const protection=receipt.preventedDamage>0||(!actualHpLoss&&power>0&&receipt.enemyHpAfter===1);
 const kind=!actualHpLoss?(grammar?'grammar':protection?'protected':'blocked'):receipt.killed?'kill':receipt.phaseBreak?'phase':'hit';
 const mobile=Boolean(options.mobile),short=Boolean(options.shortLandscape);
 const quiet=Boolean(options.effectsOff||options.reducedMotion),hit=actualHpLoss>0;
 const ratio=Math.min(1,actualHpLoss/maxHp);
 // Power drives the travelling energy; real HP loss drives bodily reaction.
 const recoil=hit?Math.min(short?2:mobile?3:10,1+ratio*9):0;
 const shake=hit&&!quiet?Math.min(baseShake,short?2:mobile?4:8):0;
 return Object.freeze({power,actualHpLoss,maxHp,tier,kind,killed:hit&&Boolean(receipt.killed),
  phaseBreak:hit&&!receipt.killed&&Boolean(receipt.phaseBreak),overkill:nonnegative(receipt.overkill),
  damageRatio:ratio,recoil:quiet?0:recoil,shake,hitStop:hit&&!quiet?baseStop:0,
  flash:hit?flash:30,compression:quiet?0:compression,
  particles:hit&&!quiet?Math.min(particles,short?12:mobile?24:48):0,layers:hit?layers:1,
  color:hit?scoreHeatVisual(power).color:grammar?'#ff956d':'#a9c8df',
  duckGain:hit?(power>=5000?.6:power>=2000?.7:power>=1000?.8:1):1,
  settle:hit?(receipt.killed?450:300):180,
 });
}
