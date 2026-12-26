// Display policy only: consumes committed integers; never feeds scoring or RNG.
export const SCORE_HEAT_THRESHOLDS=Object.freeze([100,300,600,1000,1500,2000,3000,4000,5000,6000,10000]);
export const SCORE_HEAT_SCALES=Object.freeze([1,1.06,1.13,1.22,1.32,1.41,1.50,1.60,1.69,1.78,1.88,2.02]);
export const scoreHeatTier=value=>SCORE_HEAT_THRESHOLDS.filter(n=>value>=n).length;
const heatColors=['#fff3db','#fff0d0','#ffe096','#ffd371','#ffc25b','#ffae48','#ff963a','#ff7e32','#ff6735','#ff5438','#ff4140','#fff8ec'];
const glowColors=['#ead8a2','#eed396','#e9b857','#efb64c','#ffa33f','#ff9333','#ff7a2d','#ff652c','#ff4d2c','#ff3f2f','#ff3033','#ff3e32'];
const blend=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)+(parseInt(b.slice(i,i+2),16)-parseInt(a.slice(i,i+2),16))*t).toString(16).padStart(2,'0')).join('');
/** Only paint interpolates. Existing thresholds and gameplay remain independent. */
export function scoreHeatVisual(value){
 const tier=scoreHeatTier(value),lower=tier?SCORE_HEAT_THRESHOLDS[tier-1]:0,upper=SCORE_HEAT_THRESHOLDS[tier]??lower,t=upper>lower?Math.min(1,Math.max(0,(value-lower)/(upper-lower))):0;
 const heat=value>=10000?'white':value>=2000?'blaze':value>=600?'fire':value>=300?'ember':value>=100?'warm':'cold';
 return {tier,heat,scale:SCORE_HEAT_SCALES[tier],color:blend(heatColors[tier],heatColors[tier===10?10:Math.min(11,tier+1)],t),glow:blend(glowColors[tier],glowColors[Math.min(11,tier+1)],t),flame:value>=300,whiteHot:value>=10000};
}
export function createScoreHeat(){
 let attackId=null,value=0,seen=new Set(),events=new Set();
 return {
  begin(id){if(id===attackId)return false;attackId=id;value=0;seen.clear();events.clear();return true;},
  apply(event){
   if(!Number.isSafeInteger(event.after)||event.after<0)throw Error('Invalid score heat value');
   if(events.has(event.eventId))return {value,tier:scoreHeatTier(value),burst:false,duplicate:true};
   events.add(event.eventId);const crossed=SCORE_HEAT_THRESHOLDS.filter(n=>n>event.before&&n<=event.after&&!seen.has(n));
   for(const n of SCORE_HEAT_THRESHOLDS)if(event.after>=n)seen.add(n);
   value=event.after;return {value,tier:scoreHeatTier(value),burst:crossed.length>0,crossed,delta:event.after-event.before};
  },
  reset(){attackId=null;value=0;seen.clear();events.clear();},
 };
}
