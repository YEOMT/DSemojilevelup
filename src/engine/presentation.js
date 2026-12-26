import {veilLabel,relativeSealLabel,crystalLabel} from '../ui/bossLabels.js';
import {effectLabel} from '../ui/displayText.js';
import {fateStatusText} from './fateThreads.js';
import {createScoreOverlay} from '../ui/scoreOverlay.js';
import {syncBossStatus} from '../ui/bossGuide.js';
import {bossViewFor} from '../ui/bossView.js';
import {bossFeedback} from '../ui/bossFeedback.js';
import {scoreFeedback,scoreFeedbackLabel} from './scoreFeedback.js';
import {monsterViewFor} from '../ui/monsterArt.js';
import {finaleStatusText} from '../ui/finale.js';
import {buildScoreCrescendoPlan,RUNE_TRAVEL_MS} from './scoreCrescendo.js';
import {runeFxProfile,isRuneScoreEvent} from '../ui/runeFxProfiles.js';
import {createRuneEffects} from '../ui/runeFX.js';
import {createScoreEffects} from '../ui/scoreEffects.js';
import {frameLabel} from './foresight.js';
import {presentationClock} from './presentationClock.js';
import {impactProfile} from './impactProfile.js';
import {impactHaptics} from '../services/haptics.js';
import {createCombatImpact} from '../ui/combatImpact.js';
/** Presentation consumes a committed AttackResolution and never calculates score or mutates run state. */
export const PRESENTATION_VERSION = '0.18.6';
/** Read-only feel classification. No damage, reward or RNG is calculated here. */
export function impactFeel(r){
 const positive=n=>Number.isSafeInteger(n)&&n>0?n:1;
 const max=positive(r.visualBasis?.enemyMaxHp??r.visualBasis?.enemyBefore?.maxHp??r.visualBasis?.intensityBaseline??r.enemyHpBefore),power=Number.isSafeInteger(r.finalPower)&&r.finalPower>0?r.finalPower:0,ratio=power/max;
 if(!power||r.actualHpLoss===0)return {tier:'BLOCKED',ratio,hitStop:0,recoil:0,shake:0,settle:180};
 if(r.killed&&r.overkill>0){
  const remainingRatio=power/positive(r.enemyHpBefore);
  const tier=remainingRatio>=2.5&&ratio>=1?'MASSIVE':remainingRatio>=1.5&&ratio>=.5?'LARGE':'SMALL';
  const [hitStop,recoil,shake]=({SMALL:[90,8,3],LARGE:[120,14,5],MASSIVE:[150,22,8]})[tier];
  return {tier,ratio,hitStop,recoil,shake,settle:450};
 }
 return ratio<.5?{tier:'LIGHT',ratio,hitStop:20,recoil:2,shake:0,settle:200}:ratio<1?{tier:'HEAVY',ratio,hitStop:75,recoil:7,shake:0,settle:300}:{tier:'OVERPOWER',ratio,hitStop:110,recoil:10,shake:0,settle:400};
}
const ALLOWED_SPEEDS = [1, 1.5, 2];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const safeCall = (view, name, ...args) => typeof view[name] === 'function' ? view[name](...args) : undefined;

/** Legacy receipts remain untouched; visual polish comes from their committed physical-card snapshot. */
export function polishPresentationEvent(event,resolution){
  if(event.phase!=='CARD_BASE'||event.polishLevel!==undefined)return event;
  const card=resolution?.cardScoringSnapshot?.find(c=>c.instanceId===event.sourceId);
  const bonus=event.operand-card?.baseScore;
  return card?.polishLevel>0&&Number.isSafeInteger(bonus)&&bonus>0
    ?{...event,polishLevel:card.polishLevel,polishBonus:bonus}:event;
}

function validateResolution(resolution) {
  if (!resolution || typeof resolution !== 'object' || !Array.isArray(resolution.scoreTimeline)) throw new TypeError('AttackResolution with scoreTimeline required');
  for (const key of ['finalPower', 'enemyHpBefore', 'enemyHpAfter', 'actualHpLoss']) {
    if (!Number.isSafeInteger(resolution[key]) || resolution[key] < 0) throw new TypeError(`Invalid AttackResolution.${key}`);
  }
  for (const event of resolution.scoreTimeline) {
    if (!event || !Number.isSafeInteger(event.before) || !Number.isSafeInteger(event.after)) throw new TypeError('Invalid ScoreEvent.before/after');
  }
}

/** A readable bounded sequence; all numbers are copied from the engine's events, never recomputed. */
export function buildPresentationTimeline(resolution, { speed = 1, effectsOff = false, reducedMotion = false, guided = false, waitForGate } = {}) {
  validateResolution(resolution);
  if (!ALLOWED_SPEEDS.includes(speed)) throw new RangeError('Presentation speed must be 1, 1.5, or 2');
  const duration=value=>Math.round(value/speed);const profile=impactProfile(resolution,{effectsOff,reducedMotion});
  const turnEnd=resolution.turnEndReceipt&&!resolution.turnEndReceipt.killed?[{kind:'TURN_END',receipt:resolution.turnEndReceipt,duration:duration(850)}]:[];
  if(resolution.zeroReason==='INCOMPLETE_SENTENCE')return [{kind:'LOCK',duration:50},{kind:'POWER',duration:180},{kind:'IMPACT',duration:1200},...turnEnd];
  const scores=[];
  for(const cue of buildScoreCrescendoPlan(resolution)){
    if(cue.duplicate)continue;
    const event=resolution.scoreTimeline[cue.eventIndex];
    const meta={cue,combo:cue.bonusOrdinal};
    const previous=scores.findLast(s=>s.duration>0);
    if(isRuneScoreEvent({...event,eventId:cue.displayEventKey})){
      const flight={kind:'RUNE_FLIGHT',runeEvent:event,...meta,duration:duration(RUNE_TRAVEL_MS)};
      // A reading gate must close before its next rune can leave the slot.
      const gated=guided&&waitForGate&&['CARD_BASE','COMPLETE_BONUS'].includes(previous?.event.phase);
      if(!previous||gated)scores.push(flight);
      else previous.flight=flight;
    }
    // Only a real clause deduction gets a reading beat. Other effects keep their rhythm.
    const dwell=event.phase==='ACCURACY'&&event.causeIds?.length?Math.max(640,cue.baseDurationMs):cue.baseDurationMs;
    scores.push({kind:'SCORE',event,...meta,duration:duration(dwell)});
  }
  const hold=profile.hitStop>0?Math.max(16,duration(profile.hitStop)):0;
  return [{kind:'LOCK',duration:duration(50)},...scores,{kind:'POWER',duration:duration(325)},
    {kind:'CHARGE',duration:duration(450)},
    {kind:'LUNGE',duration:duration(255)},{kind:'IMPACT',duration:hold},{kind:'RECOIL',duration:duration(profile.settle)},...(resolution.phaseBreak?[{kind:'PHASE_BREAK_READ',duration:duration(1000)}]:[]),...turnEnd];
}

// Session ownership is ephemeral. A guide may replay the same committed attack.
let replaySequence=0;
const playbacks=new WeakMap();
const newReplayId=()=>'replay.'+(++replaySequence);

/**
 * All viewContext callbacks are synchronous display updates. Completion never changes game state.
 * @param {Object} resolution committed, immutable attack result
 * @param {Object} viewContext callbacks begin/onScore/highlight/pulseRune/setPower/charge/lunge/impact/finish/setLocked
 * @param {{speed?:number,effectsOff?:boolean,reducedMotion?:boolean,signal?:AbortSignal,document?:Document,wait?:Function}} options
 * @returns {Promise<{status:string,reason:string|null,attackId:string|undefined}>}
 */
export async function playAttack(resolution, viewContext = {}, options = {}) {
  options = { ...options, reducedMotion: options.reducedMotion ?? globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false };
  let timeline = buildPresentationTimeline(resolution, options);
  const replaySessionId=newReplayId();
  const owner=viewContext.presentationRoot??viewContext;
  const document = options.document ?? globalThis.document;
  const basis = resolution.visualBasis?.intensityBaseline ?? resolution.visualBasis?.baselinePower ?? 100;
  const intensity = clamp(resolution.finalPower / (Number.isFinite(basis) && basis > 0 ? basis : 100), .35, 3);
  const impact = { hpBefore: resolution.enemyHpBefore, hpAfter: resolution.enemyHpAfter, finalPower: resolution.finalPower,
    actualHpLoss: resolution.actualHpLoss, overkill: resolution.overkill ?? 0, killed: Boolean(resolution.killed), zeroReason:resolution.zeroReason, feedbackKo:resolution.feedbackKo, intensity,feel:impactFeel(resolution) };
  let reason = null, timer = null, wake = null, impacted = false,clock=null,gateCancel=null,viewWorkMs=0;
  const now=options.clock?.now??(()=>performance.now());
  const interrupt = value => { reason ??= value; if (timer !== null) clearTimeout(timer); wake?.(); clock?.close();gateCancel?.(); };
  playbacks.get(owner)?.supersede();
  playbacks.set(owner,{replaySessionId,supersede(){
    interrupt('replaced');
    safeCall(viewContext,'cancel');
  }});
  const ownsView=()=>playbacks.get(owner)?.replaySessionId===replaySessionId;
  const onAbort = () => interrupt('aborted');
  const onVisibility = () => { if(!ownsView())return; if(options.guided)safeCall(viewContext,'setPaused',Boolean(document?.hidden));else if(document?.hidden)interrupt('hidden'); };
  const wait = ms => new Promise(resolve => {
    const done = () => { if (timer !== null) clearTimeout(timer); timer = null; wake = null; resolve(); };
    wake = done; timer = setTimeout(done, ms);
    // Optional test scheduler still has a native timeout fallback, so it cannot strand the UI.
    if (options.wait) Promise.resolve().then(() => options.wait(ms)).then(done, () => interrupt('wait-error'));
  });
  let plannedDuration=timeline.reduce((sum,step)=>sum+step.duration,0);
  const budget=()=>plannedDuration+Math.max(2000,Math.round(plannedDuration*.35));
  let watchdogMs=budget();
  let paintOverrunMs=0;
  // The timeline is time DISPLAYED after a synchronous view update. Returned
  // DOM work must not spend that same time a second time in the wait watchdog.
  // Credit is bounded (1s/callback, at most one timeline), never granted to an
  // async wait or a stalled phase; the original active-time allowance is intact.
  const started=now();let watchdog=null;
  const native=!options.guided&&!options.wait;
  const win=native&&document?.defaultView;
  let deadline=started,slow=false,healthy=0;
  // Keep deadlines on one clock. A missed frame only consumes slack, never a
  // score. Let the last integer paint once before the next event can replace it.
  function displayUntil(end,step){
    if(!win?.requestAnimationFrame)return wait(Math.max(1,end-now()));
    return new Promise(resolve=>{
      let id,last=now(),worst=0;
      wake=()=>{win.cancelAnimationFrame(id);wake=null;resolve();};
      function tick(time){
        const t=now();
        worst=Math.max(worst,t-last);last=t;
        // A RAF stamp can be much older than the callback when the renderer is
        // busy. Only WAAPI travel must wait for the document timeline itself.
        const elapsed=step.flight||step.kind==='RUNE_FLIGHT'?time:t;
        if(elapsed<end||step.kind==='SCORE'&&safeCall(viewContext,'scorePending',time)){
          id=win.requestAnimationFrame(tick);return;
        }
        if(worst>55||t-end>48){slow=true;healthy=0;}
        else if(worst<34&&t-end<34&&++healthy>=4)slow=false;
        wake();
      }
      id=win.requestAnimationFrame(tick);
    });
  }
  const checkBudget=()=>{
    const remaining=watchdogMs-(now()-started-viewWorkMs-paintOverrunMs);
    if(remaining<=0)interrupt('timeout');
    else watchdog=setTimeout(checkBudget,remaining);
  };
  if(!options.guided)watchdog=setTimeout(checkBudget,watchdogMs);
  const invoke=(name,...args)=>{
    const before=now();
    try{return safeCall(viewContext,name,...args);}
    finally{if(!options.guided)viewWorkMs+=Math.min(1000,Math.max(0,now()-before),Math.max(0,plannedDuration-viewWorkMs));}
  };
  if(options.guided)clock=presentationClock({document,signal:options.signal,budget:watchdogMs,onTimeout:()=>interrupt('timeout'),...options.clock});
  options.signal?.addEventListener('abort', onAbort, { once: true });
  document?.addEventListener?.('visibilitychange', onVisibility);
  if (options.signal?.aborted) interrupt('aborted');
  if (document?.hidden&&!options.guided) interrupt('hidden');
  try {
    invoke('setLocked', true);
    invoke('begin', resolution, { ...options, intensity, replaySessionId });
    let scoreStep=0,lastLeadHz=440;
    for(let timelineIndex=0;timelineIndex<timeline.length;timelineIndex++){
      if (reason) break;
      // A speed change applies to future beats. No replay/session restart,
      // no rescaling of the elapsed timeline or of durations already scaled.
      const speed=native&&options.readSpeed?.();
      if(ALLOWED_SPEEDS.includes(speed)&&speed!==(options.speed??1)){
        options.speed=speed;
        timeline=buildPresentationTimeline(resolution,options);
        plannedDuration=deadline-started+timeline.slice(timelineIndex).reduce((sum,step)=>sum+step.duration,0);
        watchdogMs=budget();clearTimeout(watchdog);checkBudget();
        if(reason)break;
        invoke('setSpeed',speed);
      }
      const step=timeline[timelineIndex];
      const beatStart=now();
      deadline+=step.duration;
      const remaining=()=>native?deadline-now():step.duration;
      const lowBudget=slow||!!options.lowBudget;
      const cue=step.cue&&{...step.cue,replaySessionId,speed:options.speed??1,actualDurationMs:step.duration,lowBudget,deadline:native?deadline:undefined};
      if (step.kind === 'SCORE') {
        if(cue.leadHz)lastLeadHz=cue.leadHz;
        invoke('clearHighlights');
        const mainFrame=step.event.phase==='MAIN_FRAME';
        invoke('highlight', step.event.highlightCardIds ?? step.event.cardIds ?? [], mainFrame ? resolution.analysis?.resolvedTokenRoles ?? [] : [], mainFrame ? resolution.analysis?.nodes?.filter(node=>['INDIRECT_OBJECT','DIRECT_OBJECT'].includes(node.grammaticalRole))??[] : []);
        invoke('onScore', step.event, { step: scoreStep++, intensity,combo:step.combo,cue });

      } else if (step.kind === 'POWER') {
        invoke('setPower', resolution.finalPower);
        if(resolution.finalPower>0)invoke('powerCue',{cueKind:'POWER',displayEventKey:'power',replaySessionId,leadHz:lastLeadHz,
          speed:options.speed??1,actualDurationMs:step.duration,pulsePeak:resolution.finalPower>=1000?1.10:1.05});
      }
      else if (step.kind === 'CHARGE') invoke('charge', { duration: step.duration, intensity, lowBudget });
      else if (step.kind === 'LUNGE') invoke('lunge', { duration: step.duration, intensity });
      else if (step.kind === 'IMPACT') { impacted = true; invoke('impact', {...impact,duration:step.duration}); }
      if(step.kind==='TURN_END')invoke('turnEnd',step.receipt);
      if(step.kind==='RECOIL')invoke('recoil',{...impact,duration:step.duration});
      const flight=step.kind==='RUNE_FLIGHT'?step:step.flight;
      let dwell=step.duration,until=deadline;
      if(flight&&!reason){
        const lead={...flight.cue,replaySessionId,speed:options.speed??1,actualDurationMs:flight.duration,lowBudget};
        // Use the end of this beat for travel. On slow frames retain enough
        // time for the trail to be visible before the arrival cue.
        const budget=Math.max(Math.round(flight.duration*.6),remaining());
        const duration=Math.min(flight.duration,budget);
        const delay=budget-duration;
        lead.actualDurationMs=duration;
        lead.launchDelayMs=delay;
        const launch=now();
        if(native)lead.arrivalAt=until=launch+budget;
        invoke('pulseRune',flight.runeEvent.sourceId,flight.runeEvent,lead);
        if(!reason)invoke('flyRune',flight.runeEvent,{duration,delay,combo:flight.combo,cue:lead});
        dwell=options.wait||options.guided?budget:Math.max(32,budget-(now()-launch));
      }else if(native&&step.duration){
        // Reserve the reading/physical portion if the previous frame ran late.
        const fraction=step.kind==='SCORE'?.64:step.kind==='LOCK'?0:.88;
        until=Math.max(deadline,beatStart+step.duration*fraction);
      }
      if(reason)break;
      if(!dwell&&step.kind==='SCORE')continue;
      if(options.guided){
        if(options.wait)await Promise.race([Promise.resolve().then(()=>options.wait(dwell)),clock.wait(dwell+2000).then(()=>{if(!reason)interrupt('timeout');})]);
        else await clock.wait(dwell);
      }else{
        const waiting=now();
        if(native)await displayUntil(until,step);
        else await wait(dwell);
        if(!reason&&step.kind==='SCORE'&&step.duration&&!options.wait){
          // Only a completed native timer after a visible score can demonstrate
          // renderer lag. No credit for stalled waits, reading gates, silent
          // rows or custom schedulers. Bound each sample and total credit.
          const overrun=Math.max(0,now()-Math.max(until,waiting));
          paintOverrunMs=Math.min(plannedDuration,paintOverrunMs+Math.min(250,overrun));
        }
      }
      const cueId=step.kind==='SCORE'&&step.event.phase==='CARD_BASE'&&timeline[timelineIndex+1]?.event?.phase!=='CARD_BASE'?'T26':step.kind==='SCORE'&&step.event.phase==='COMPLETE_BONUS'?'T27':step.kind==='POWER'?'T28':null;
      if(options.guided&&options.waitForGate&&cueId&&!reason){
        clock.pause(true);
        try{await Promise.race([options.waitForGate({cueId,attackId:resolution.attackId,event:step.event??null,value:step.event?.after??resolution.finalPower}),new Promise(resolve=>{gateCancel=resolve;})]);}
        finally{gateCancel=null;clock.pause(false);}
      }
    }
  } catch (error) {
    reason = 'view-error';
    try { safeCall(viewContext, 'onError', error); } catch { /* display errors cannot escape cleanup */ }
  } finally {
    clearTimeout(watchdog);clock?.close();
    if (timer !== null) clearTimeout(timer);
    options.signal?.removeEventListener('abort', onAbort);
    document?.removeEventListener?.('visibilitychange', onVisibility);
    // Fast-forward the display only. The controller owns the already-committed damage and settlement.
    if(ownsView())for (const [method, args] of options.guided&&reason?[['cancel',[]],['setLocked',[false]]]:[
      ['setPower', [resolution.finalPower]], ...(!impacted ? [['impact', [{...impact,silent:true}]]] : []),
      ['clearHighlights', []], ['finish', [resolution, { reason }]], ['setLocked', [false]],
    ]) { try { safeCall(viewContext, method, ...args); } catch { reason ??= 'view-error'; } }
    if(ownsView())playbacks.delete(owner);
  }
  return { status: reason ? options.guided?'INTERRUPTED':'FAST_FORWARDED' : 'FINISHED', reason, attackId: resolution.attackId,plannedDuration,watchdogMs,viewWorkMs,paintOverrunMs };
}

const find = (root, name) => root.querySelector(`[data-presentation="${name}"]`);
const findCard = (root, id) => [...root.querySelectorAll('[data-card-id]')].find(element => element.dataset.cardId === id);

/** Read-only SVG relation renderer. Call from submitted evidence or the labeled visual sandbox. */
export function connect(root, fromCardId, toCardIds) {
  if (!root?.querySelector || typeof fromCardId !== 'string' || !Array.isArray(toCardIds)) throw new TypeError('connect needs a root, a card ID, and target IDs');
  const from = findCard(root, fromCardId);
  if (!from) return null;
  const document = root.ownerDocument;
  const rootBox = root.getBoundingClientRect(), fromBox = from.getBoundingClientRect();
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true'); svg.dataset.presentation = 'connector';
  svg.setAttribute('viewBox', `0 0 ${Math.max(1, rootBox.width)} ${Math.max(1, rootBox.height)}`);
  Object.assign(svg.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible', zIndex: '6' });
  const start = { x: fromBox.left - rootBox.left + fromBox.width / 2, y: fromBox.top - rootBox.top };
  for (const cardId of toCardIds) {
    const target = findCard(root, cardId); if (!target) continue;
    const box = target.getBoundingClientRect();
    const end = { x: box.left - rootBox.left + box.width / 2, y: box.top - rootBox.top };
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const arc = Math.max(8, Math.min(start.y, end.y) - 32);
    path.setAttribute('d', `M ${start.x} ${start.y} C ${start.x} ${arc}, ${end.x} ${arc}, ${end.x} ${end.y}`);
    path.setAttribute('fill', 'none'); path.setAttribute('stroke', '#78e8db'); path.setAttribute('stroke-width', '3'); path.setAttribute('stroke-linecap', 'round');
    svg.append(path);
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', String(end.x)); dot.setAttribute('cy', String(end.y)); dot.setAttribute('r', '4'); dot.setAttribute('fill', '#78e8db'); svg.append(dot);
  }
  if (globalThis.getComputedStyle?.(root).position === 'static') root.style.position = 'relative';
  root.append(svg);
  return svg;
}

/** Small optional DOM adapter. data-presentation: score,label,sentence,enemy,hp,hp-fill,log,power. */
export function createDOMPresentation(root, { audio, hpMax } = {}) {
  if (!root?.querySelector) throw new TypeError('Presentation root element required');
  const overlay=createScoreOverlay(root);
  const scoreEffects=createScoreEffects(root,()=>({score:overlay.number,label:overlay.label}));
  const runeEffects=createRuneEffects(root,{score:()=>overlay.number,audio});
  let current = null, settings = {}, animations = [],effectNodes=[],lungeAnimation=null,attackBody=null,attackLayer=null,visualSnapshot=null;
  const fallbacks=new Set();
  let active=false,lastIndex=-1,powerPlayed=false;
  const applied=new Set();
  const currentCue=cue=>active&&!powerPlayed&&(!cue||cue.replaySessionId===settings.replaySessionId);
  const sound=(method,...args)=>{
    if(!root.ownerDocument.hidden)try{audio?.[method]?.(...args);}catch{/* Optional SFX never interrupt the visual timeline. */}
  };
  const pausedAnimations=new Set();
  let coreAnimations=[],viewportKey=null,viewportHost=null,errorTimer=null,gatherPoint=null,combatImpact=null,profile=null;
  const viewportSignature=()=>{const s=find(root,'sentence')?.getBoundingClientRect(),v=root.ownerDocument.defaultView?.visualViewport;return [s?.x,s?.y,s?.width,s?.height,v?.width,v?.height,v?.offsetLeft,v?.offsetTop].join('|');};
  const text = (name,value,updateOverlay=true)=>{
    if(updateOverlay)overlay.text(name,value);
    const node=find(root,name);if(!node)return;
    const string=String(value);
    if(node.childNodes.length===1&&node.firstChild.nodeType===3)node.firstChild.data=string;
    else node.textContent=string;
    if(name==='score')node.style.setProperty('--score-digits',String(string.length));
  };
  const animate = (node, frames, duration, fill='none') => {
    if (!node?.animate || settings.effectsOff || settings.reducedMotion) return;
    try { const animation=node.animate(frames, { duration, easing: 'ease-out', fill });animations.push(animation);if(root.ownerDocument.hidden&&settings.guided)animation.pause();return animation; } catch { /* final DOM is independent */ }
  };
  // Decoration may disappear. Core feedback always has a visible, bounded non-motion fallback.
  const animateCore=(node,frames,duration,fill='none',easing='ease-out')=>{
    if(!node)return;
    if(settings.reducedMotion||settings.effectsOff)frames=[{filter:'brightness(1)',outline:'2px solid transparent'},{filter:'brightness(1.2)',outline:'2px solid #f2d48c'},{filter:'brightness(1)',outline:'2px solid transparent'}];
    try{
      if(typeof node.animate!=='function')throw Error('WAAPI unavailable');
      const animation=node.animate(frames,{duration,easing,fill});animations.push(animation);
      // Under load the last document frame can predate this phase by hundreds
      // of ms. Hold the first keyframe until the new phase actually starts.
      const now=root.ownerDocument.timeline?.currentTime;
      if(animation.startTime===null&&typeof now==='number')animation.startTime=fill==='both'?Math.max(now,performance.now()):now;
      if(root.ownerDocument.hidden&&settings.guided)animation.pause();return animation;
    }catch(error){
      root.dataset.coreFallback=String(Number(root.dataset.coreFallback??0)+1);
      root.dataset.coreFallbackReason=error.message;
      const old={outline:node.style.outline,filter:node.style.filter};node.style.outline='2px solid #f2d48c';node.style.filter='brightness(1.2)';
      const cleanup=()=>{clearTimeout(timer);Object.assign(node.style,old);fallbacks.delete(cleanup);};
      const timer=setTimeout(cleanup,Math.max(90,duration));fallbacks.add(cleanup);
    }
  };
  // Freeze only the submitted card's layout, typography and paint. The descendants
  // otherwise inherit hundreds of unrelated computed properties on a 24-card board.
  const paintKeys=('display position inset z-index box-sizing width height min-width min-height max-width max-height '+
    'padding margin border border-radius box-shadow outline background background-clip opacity filter overflow '+
    'font-family font-size font-weight font-style line-height letter-spacing white-space text-align text-shadow '+
    'color text-overflow flex flex-direction flex-wrap align-items align-self justify-content justify-items '+
    'justify-self grid-template-columns grid-template-rows grid-column grid-row gap object-fit').split(' ');
  const sourceStyles=new Map();
  const validBox=b=>b?.width>0&&b.height>0&&Number.isFinite(b.left+b.top+b.width+b.height);
  const snapshotCards=()=>{
    const sentence=find(root,'sentence');if(!sentence)return null;
    const sources=[...sentence.querySelectorAll('.word-card')];if(!sources.length)return null;
    const boxes=sources.map(n=>n.getBoundingClientRect());
    if(!boxes.every(validBox))return null;
    const left=Math.min(...boxes.map(r=>r.left)),top=Math.min(...boxes.map(r=>r.top));
    const rect={left,top,width:Math.max(...boxes.map(r=>r.right))-left,height:Math.max(...boxes.map(r=>r.bottom))-top},body=root.ownerDocument.createElement('div');body.className='core-attack-body';body.inert=true;body.setAttribute('aria-hidden','true');
    for(const [index,source] of sources.entries()){
      const box=boxes[index],copy=source.cloneNode(true);
      const originals=[source,...source.querySelectorAll('*')],copies=[copy,...copy.querySelectorAll('*')];
      originals.forEach((node,i)=>{const style=getComputedStyle(node),target=copies[i];
        target.style.cssText+=';'+paintKeys.map(key=>key+':'+style.getPropertyValue(key)).join(';');
        for(const attr of [...target.attributes])if(attr.name==='id'||attr.name.startsWith('data-')||attr.name==='tabindex')target.removeAttribute(attr.name);
        target.removeAttribute('aria-label');if('tabIndex'in target)target.tabIndex=-1;target.style.animation='none';target.style.transition='none';target.style.transform='none';target.style.pointerEvents='none';
      });
      Object.assign(copy.style,{position:'absolute',left:`${box.left-rect.left}px`,top:`${box.top-rect.top}px`,width:`${box.width}px`,height:`${box.height}px`,margin:'0'});body.append(copy);
    }
    return {body,rect,sources};
  };
  const mountAttack=()=>{
    if(attackBody||!visualSnapshot)return;
    attackBody=visualSnapshot.body;const a=visualSnapshot.rect;
    Object.assign(attackBody.style,{left:`${a.left}px`,top:`${a.top}px`,width:`${a.width}px`,height:`${a.height}px`});
    attackLayer=root.ownerDocument.createElement('div');attackLayer.className='attack-overlay';attackLayer.append(attackBody);
    (root.ownerDocument.fullscreenElement??root.ownerDocument.body).append(attackLayer);
  };
  const clearCore=(restore=true)=>{
    if(restore){
      for(const [source,{value,priority}] of sourceStyles)source.style.setProperty('opacity',value,priority);
      sourceStyles.clear();
    }
    attackLayer?.remove();attackLayer=null;attackBody=null;
    for(const cleanup of [...fallbacks])cleanup();
  };
  const abandonCopies=reason=>{
    root.dataset.coreFallbackReason=reason;
    clearCore();
    visualSnapshot=null;
  };
  const drawn=node=>{
    if(!node?.isConnected||!validBox(node.getBoundingClientRect()))return false;
    const css=getComputedStyle(node);
    return css.visibility==='visible'&&+css.opacity>0;
  };
  const handOff=cards=>{
    const {sources}=visualSnapshot;
    if(!drawn(attackLayer)||!drawn(attackBody)||cards.length!==sources.length||
      !cards.every(drawn)||!sources.every(n=>n.isConnected)||!coreAnimations.every(Boolean)){
      abandonCopies('Unavailable charge artwork');
      return;
    }
    // In the same paint as mount. Keep the slots in flow and only take ownership once across resizes.
    for(const source of sources){
      if(sourceStyles.has(source))continue;
      sourceStyles.set(source,{value:source.style.opacity,priority:source.style.getPropertyPriority('opacity')});
      source.style.setProperty('opacity','0','important');
    }
  };
  const clearHighlights = () => {
    clearTimeout(errorTimer);errorTimer=null;
    scoreEffects.clearEvidence();
    root.querySelectorAll('[data-credit-clause]').forEach(n=>delete n.dataset.creditClause);
    root.querySelectorAll('.credit-gap').forEach(n=>n.remove());
    root.querySelectorAll('.presentation-highlight,.presentation-rune-pulse,.grammar-error').forEach(node => node.classList.remove('presentation-highlight', 'presentation-rune-pulse','grammar-error'));
    root.querySelectorAll('[data-clause-group],[data-content-object],.connector-bridge').forEach(n=>{delete n.dataset.clauseGroup;delete n.dataset.contentObject;n.classList.remove('connector-bridge');});
    root.querySelectorAll('[data-presentation-role]').forEach(node => node.remove());
    root.querySelectorAll('[data-argument-role]').forEach(node=>{delete node.dataset.argumentRole;node.classList.remove('argument-start','argument-end');});
  };
  const bossMotion=()=>({speed:settings.speed??1,reduced:!!(settings.effectsOff||settings.reducedMotion||root.ownerDocument.hidden)});
  const syncArena=resolution=>{
    if(!resolution)return;
    bossViewFor(root)?.sync(resolution.bossStateAfter,resolution.killed);
    syncBossStatus(find(root,'boss-status'),{bossMechanic:resolution.bossStateAfter,enemyHp:resolution.turnEndReceipt?.hpAfterTurnEnd??resolution.enemyHpAfter,turnEnd:null});
  };
  const showHp = value => {
    const max = hpMax ?? current?.visualBasis?.enemyMaxHp ?? current?.visualBasis?.enemyBefore?.hpMax ?? current?.visualBasis?.enemyBefore?.maxHp ?? current?.enemyHpBefore ?? 1;
    text('hp', `${value} / ${max}`);
    const fill = find(root, 'hp-fill'); if (fill) { fill.style.width = `${clamp(value / Math.max(1, max), 0, 1) * 100}%`; fill.setAttribute('aria-valuenow', String(value)); }
    syncBossStatus(find(root,'boss-status'),{enemyHp:value});
  };
  const showBossState=state=>{
    syncBossStatus(find(root,'boss-status'),{bossMechanic:state});
    if(state?.id==='FATE_FORESIGHT_THREADS')text('fate-threads',fateStatusText(state));
    if(state?.id==='FATE_FORESIGHT')text('foresight-memory','예견 · 직전 문형 '+frameLabel(state.rememberedFrame));
    if(state?.id==='FATE_CLAUSE_THREADS')text('clause-threads',Object.entries({ACTIVE:'행동',PASSIVE:'흔적',COUNTERFACTUAL:'가능성'}).map(([key,label])=>`${label} ${state.threads[key]?'●':'○'}`).join(' · '));
    if(state?.id?.startsWith('FINALE_')){const n=find(root,'finale-status');if(n)n.textContent=finaleStatusText(state);}
    if(state?.id==='DUAL_RELATIVE_SEAL'){const n=find(root,'relative-seal');if(n){n.dataset.unlocked=String(state.unlocked);n.textContent=relativeSealLabel(state);}}
    if(state?.id==='EMBER_SCALE_SHIELD'){const n=find(root,'ember-scale');if(n){n.dataset.active=String(state.active);n.textContent=state.active?'검댕 비늘 · 피해 75% 감소':'검댕 비늘 해제';}}
    if(state?.id==='FROST_CRYSTAL_LOCK'){const n=find(root,'frost-crystals');if(n){const changed=n.dataset.remaining!==undefined&&Number(n.dataset.remaining)>state.crystalsRemaining;n.dataset.remaining=String(state.crystalsRemaining);n.textContent=crystalLabel(state);if(changed)animateCore(n,[{filter:'brightness(2)'},{filter:'brightness(1)'}],300);}}
    if(state?.id==='TIME_GOLEM'){
      const phases=find(root,'golem-phases');
      for(const [i,p]of state.phases.entries()){
        const node=phases?.querySelector(`[data-phase-index="${i}"]`);if(!node)continue;
        const status=p.broken?'broken':i===state.activePhase?'active':'locked';node.className=`golem-phase ${status}`;
        node.querySelector('.golem-phase-label').textContent=`${['🛡 과거의 갑옷','⚙ 현재의 엔진','✦ 미래의 신경'][i]} · ${{broken:'파괴',active:'활성',locked:'잠금'}[status]}`;
        node.querySelector('.golem-phase-hp').textContent=`${p.hp} / ${p.maxHp}`;node.querySelector('.hp-fill').style.width=`${p.hp/p.maxHp*100}%`;
      }
      const enemy=find(root,'enemy');if(enemy)enemy.dataset.golemPhase=String(state.activePhase);
    }
    const node=find(root,'boss-veil');
    if(node&&state?.id==='CLAUSE_LINK_SHIELD'){node.dataset.active=String(state.active);node.textContent=state.active?'연결 보호막 · 피해 50%':'연결 보호막 해제';}
    if(node&&state?.id==='SVOO_VEIL'){
      node.dataset.active=String(state.active);
      node.textContent=veilLabel(state);
    }
  };
  const resizeEffects=()=>{
    try{refreshAttackGeometry();}catch(error){abandonCopies(error.message);}
  };
  const refreshAttackGeometry=()=>{
    if(!visualSnapshot){
      if(attackLayer&&root.dataset.corePhase==='CHARGE')placeLight();
      if(attackLayer&&root.dataset.corePhase==='LUNGE'){
        const elapsed=lungeAnimation?.currentTime??0;
        const duration=lungeAnimation?.effect?.getTiming().duration??0;
        const paused=lungeAnimation?.playState==='paused';
        if(duration>elapsed){
          lungeAnimation.cancel();drawLunge(duration);
          if(lungeAnimation){lungeAnimation.currentTime=elapsed;if(paused)lungeAnimation.pause();}
        }
      }
      return;
    }
    const key=viewportSignature(),host=root.ownerDocument.fullscreenElement??root.ownerDocument.body;
    if(key===viewportKey&&host===viewportHost)return;
    viewportKey=key;viewportHost=host;
    // Contact and dissolve belong to the monster, not the submitted card geometry.
    if(['IMPACT','RECOIL'].includes(root.dataset.corePhase))return;
    // Keep the submitted copies and their phase clock. Only geometry is replaceable.
    const boxes=visualSnapshot.sources.map(n=>n.getBoundingClientRect());
    if(!boxes.every(validBox)){
      const phase=root.dataset.corePhase,anim=phase==='LUNGE'?lungeAnimation:coreAnimations[0];
      const remaining=(anim?.effect?.getTiming().duration??0)-(anim?.currentTime??0);
      abandonCopies('Invalid resized card bounds');
      if(remaining>0&&phase==='CHARGE')lightCharge(remaining);
      if(remaining>0&&phase==='LUNGE')drawLunge(remaining);
      return;
    }
    const left=Math.min(...boxes.map(r=>r.left)),top=Math.min(...boxes.map(r=>r.top));
    visualSnapshot.rect={left,top,width:Math.max(...boxes.map(r=>r.right))-left,height:Math.max(...boxes.map(r=>r.bottom))-top};
    [...visualSnapshot.body.querySelectorAll(':scope > .word-card')].forEach((n,i)=>Object.assign(n.style,{left:`${boxes[i].left-left}px`,top:`${boxes[i].top-top}px`,width:`${boxes[i].width}px`,height:`${boxes[i].height}px`}));
    if(!attackBody)return;
    if(host!==attackLayer.parentNode)host.append(attackLayer);
    const r=visualSnapshot.rect;Object.assign(attackBody.style,{left:`${r.left}px`,top:`${r.top}px`,width:`${r.width}px`,height:`${r.height}px`});
    const phase=root.dataset.corePhase,old=phase==='LUNGE'?lungeAnimation:coreAnimations[0],elapsed=old?.currentTime??0,duration=old?.effect?.getTiming().duration??0,paused=old?.playState==='paused';
    if(!['CHARGE','LUNGE'].includes(phase)||!duration)return;
    const replaced=new Set([...coreAnimations,lungeAnimation]);
    for(const a of replaced)a?.cancel();animations=animations.filter(a=>!replaced.has(a));coreAnimations=[];lungeAnimation=null;
    drawCharge(phase==='CHARGE'?duration:1);
    if(!attackBody)return;
    if(phase==='LUNGE'){for(const a of coreAnimations)a.finish();drawLunge(duration);}
    const active=phase==='LUNGE'?[lungeAnimation]:coreAnimations;
    for(const a of active)if(a){a.currentTime=Math.min(elapsed,duration);if(paused)a.pause();}
  };
  // Both the original clones and the light-only fallback use viewport CSS px.
  // A scrolled row's box, the hand and the layout viewport are not launch pads.
  const launchSurface=()=>{
    const doc=root.ownerDocument,win=doc.defaultView,v=win.visualViewport;
    const b=find(root,'sentence')?.getBoundingClientRect();
    if(!validBox(b))return null;
    const left=Math.max(v?.offsetLeft??0,b.left),top=Math.max(v?.offsetTop??0,b.top);
    const right=Math.min((v?.offsetLeft??0)+(v?.width??win.innerWidth),b.right);
    const bottom=Math.min((v?.offsetTop??0)+(v?.height??win.innerHeight),b.bottom);
    if(!(right>left&&bottom>top))return null;
    const height=bottom-top,compact=doc.documentElement.dataset.handheld==='true';
    const tier=current.finalPower>=5000?2:current.finalPower>=1000?1:0;
    const size=Math.min((compact?24:clamp(height*.17,35,64))+tier*4,height*.4,(right-left)*.4);
    return {x:(left+right)/2,y:(top+bottom)/2,top,bottom,tier,size};
  };
  const glow=[
    {opacity:0,transform:'scale(.32)'},{opacity:0,transform:'scale(.32)',offset:.38},
    {opacity:1,transform:'scale(1.22)',offset:.65},{opacity:1,transform:'scale(1)'}
  ];
  const placeLight=()=>{
    const from=launchSurface();if(!from)return null;
    const doc=root.ownerDocument,orb=attackLayer??doc.createElement('div');
    orb.className='attack-core attack-projectile';
    orb.style.cssText=`position:fixed;left:${from.x}px;top:${from.y}px;--orb-size:${from.size}px;opacity:1;pointer-events:none;z-index:10010`;
    const host=doc.fullscreenElement??doc.body;
    if(orb.parentNode!==host)host.append(orb);
    attackLayer=orb;
    return from;
  };
  const lightCharge=duration=>{
    if(placeLight())coreAnimations=[animateCore(attackLayer,glow,duration,'both','linear')];
  };
  const drawCharge=duration=>{
    try{startCharge(duration);}catch(error){abandonCopies(error.message);}
    if(!attackBody)lightCharge(duration);
  };
  const startCharge=duration=>{
    mountAttack();if(!attackBody)return;
    overlay.position();
    attackBody.querySelector('.attack-core')?.remove();
    const cards=[...attackBody.children],a=visualSnapshot.rect;
    const board=launchSurface();
    if(!board)return abandonCopies('Missing launch surface');
    gatherPoint=board;
    const originX=gatherPoint.x-a.left,originY=gatherPoint.y-a.top;
    attackBody.style.transformOrigin=`${originX}px ${originY}px`;
    coreAnimations=cards.map((card,i)=>{
      const h=parseFloat(card.style.height),w=parseFloat(card.style.width);
      // Match the visible part of each row at departure. An offscreen row
      // emerges from the board edge instead of appearing over the hand or HUD.
      const top=clamp(a.top+parseFloat(card.style.top),board.top-h,board.bottom);
      const insetTop=Math.max(0,board.top-top),insetBottom=Math.max(0,top+h-board.bottom);
      card.style.top=(top-a.top)+'px';
      const x=gatherPoint.x-a.left-parseFloat(card.style.left)-w/2+(i-(cards.length-1)/2)*3;
      const y=gatherPoint.y-top-h/2;
      const from={transform:'translate(0,0) scale(1)'};
      const to={transform:`translate(${x}px,${y}px) scale(.72) rotate(${(i%5-2)*3}deg)`};
      if(insetTop||insetBottom){
        from.clipPath=`inset(${insetTop}px 0 ${insetBottom}px 0)`;
        to.clipPath='inset(0)';
      }
      const centerX=gatherPoint.x-a.left-parseFloat(card.style.left)-w/2;
      return animateCore(card,[
        {...from,opacity:1,easing:'ease-out'},
        {...to,offset:.47,opacity:1,easing:'ease-in'},
        {transform:`translate(${centerX}px,${y}px) scale(.13)`,opacity:0,offset:.74},
        {transform:`translate(${centerX}px,${y}px) scale(.1)`,opacity:0}
      ],duration,'both','linear');
    });
    const orb=root.ownerDocument.createElement('div');
    orb.className='attack-core';
    const tier=board.tier;
    orb.style.setProperty('--orb-size',board.size+'px');
    Object.assign(orb.style,{left:originX+'px',top:originY+'px',filter:`brightness(${1+tier*.08})`});
    attackBody.append(orb);
    coreAnimations.push(animateCore(orb,glow,duration,'both','linear'));
    handOff(cards);
  };
  const drawLunge=duration=>{
    const enemy=find(root,'enemy');
    const b=enemy?.getBoundingClientRect();
    // The anchor's layout box may collapse during a rotation. Its painted
    // monster still owns the hit point. Only the generic fallback needs a box.
    const point=(enemy&&monsterViewFor(enemy)?.impactPoint())??
      (validBox(b)?{x:b.left+b.width/2,y:b.top+b.height/2}:null);
    if(!point||!Number.isFinite(point.x+point.y))return abandonCopies('Missing target');
    if(!attackBody||!visualSnapshot){
      // An unavailable card clone must not suppress contact or delay settlement.
      for(const a of coreAnimations)a?.cancel();
      coreAnimations=[];
      const from=placeLight();if(!from)return;
      lungeAnimation=animateCore(attackLayer,[{transform:'translate(0,0)'},{transform:`translate(${point.x-from.x}px,${point.y-from.y}px)`}],duration,'both','cubic-bezier(.5,0,.85,.45)');
      return;
    }
    const x=point.x-gatherPoint.x,y=point.y-gatherPoint.y;
    const orb=attackBody.querySelector('.attack-core');
    if(orb){
      orb.classList.add('in-flight');
      orb.style.setProperty('--trail-angle',Math.atan2(x,-y)+'rad');
    }
    lungeAnimation=animateCore(attackBody,[{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${x}px,${y}px) scale(.65)`,opacity:1}],duration,'both');
    if(!lungeAnimation){abandonCopies('Lunge unavailable');return drawLunge(duration);}
    lungeAnimation.effect?.updateTiming({easing:'cubic-bezier(.5,0,.85,.45)'});
  };
  const adapter = {
    presentationRoot:root,
    scorePending:time=>overlay.pending(time),
    setSpeed(speed){settings.speed=speed;},
    setPaused(paused){scoreEffects.pause(paused);runeEffects.pause(paused);overlay.pause(paused);combatImpact?.pause(paused);monsterViewFor(find(root,'enemy'))?.pause(paused);
      if(paused){for(const a of animations)if(a.playState==='running'){pausedAnimations.add(a);a.pause();}audio?.resetImpact?.(settings.replaySessionId);impactHaptics.cancel(settings.replaySessionId);}
      else{for(const a of pausedAnimations)if(a.playState==='paused')a.play();pausedAnimations.clear();}
    },
    setLocked(locked) { root.dataset.presenting = String(locked); root.setAttribute('aria-busy', String(locked)); },
    begin(resolution, options) {
      if(active&&options.replaySessionId===settings.replaySessionId)return;
      if(active)adapter.cancel();
      active=true;applied.clear();lastIndex=-1;powerPlayed=false;
      if(!options.replaySessionId)options={...options,replaySessionId:newReplayId()};
      current = resolution; settings = options;pausedAnimations.clear();scoreEffects.begin(options);root.ownerDocument.addEventListener('atlas:viewport',resizeEffects);
      root.ownerDocument.addEventListener('fullscreenchange',resizeEffects);
      combatImpact?.cleanup();audio?.beginAttack?.(settings.replaySessionId);
      const mobile=root.ownerDocument.documentElement.dataset.handheld==='true';
      profile=impactProfile(resolution,{...options,mobile,shortLandscape:mobile&&root.ownerDocument.defaultView.matchMedia('(orientation:landscape) and (max-height:340px)').matches});
      combatImpact=createCombatImpact(root,profile,options);
      clearHighlights(); adapter.clearConnections();
      delete root.dataset.coreFallbackReason;
      if(!options.effectsOff&&!options.reducedMotion){
        try{visualSnapshot=snapshotCards();if(!visualSnapshot)abandonCopies('Missing card bounds');}
        catch(error){abandonCopies(error.message);}
      }
      viewportKey=viewportSignature();viewportHost=root.ownerDocument.fullscreenElement??root.ownerDocument.body; showHp(resolution.enemyHpBefore);showBossState(resolution.bossStateBefore);
      overlay.begin(resolution.attackId,options);runeEffects.begin(options,resolution);text('score', '0'); text('label', '문장을 펼칩니다'); text('power', '');
      const enemy = find(root, 'enemy');monsterViewFor(enemy)?.begin(options,resolution);bossViewFor(root)?.begin(resolution); if (enemy) { enemy.style.opacity = '1'; enemy.dataset.defeated = 'false'; }
      root.style.setProperty('--attack-intensity', String(options.intensity));
    },
    onScore(event, { step, combo=0, cue }) {
      // Reject stale callbacks before changing the label, number or heat.
      const index=cue?.eventIndex??step;
      const key=cue?.displayEventKey??event.eventId??index;
      if(!currentCue(cue)||applied.has(key)||index<=lastIndex)return;
      applied.add(key);lastIndex=index;
      if(cue?.actualDurationMs===0)return;
      event=polishPresentationEvent(event,current);
      effectNodes.forEach(n=>n.remove());effectNodes=[];
      if(event.sourceId==='CLAUSE.RELATIVE')for(const r of current.analysis.relativeClauses??[]){
        const line=connect(root,r.antecedentHeadCardId,[r.cardIds[0]]);line?.querySelectorAll('path').forEach(p=>{p.setAttribute('stroke','#b8985d');p.setAttribute('stroke-width','1.5');});
        const head=findCard(root,r.antecedentHeadCardId);if(head)head.dataset.relativeAntecedent='true';
        for(const id of r.cardIds){const card=findCard(root,id);if(card)card.dataset.relativeRole=r.relativeRole;}
        const first=findCard(root,r.cardIds[0]);if(first){const label=root.ownerDocument.createElement('span');label.dataset.relativeLabel='true';label.textContent=({SUBJECT:'주격 관계절',OBJECT:'목적격 관계절',ADVERBIAL:'관계부사절'})[r.relativeRole]+(r.markerOmitted?' · 관계사 생략':'');first.append(label);}
      }
      if(event.phase==='LINKS'){
        for(const [i,c]of (current.analysis.clauses??[]).entries()){const ids=current.analysis.nodes.find(n=>n.id===c.nodeId)?.cardIds??[];for(const id of ids){const card=findCard(root,id);if(card)card.dataset.clauseGroup=String(i%3);}}
        for(const n of current.analysis.nodes.filter(n=>n.type==='CONTENT_CLAUSE'))for(const id of n.cardIds){const card=findCard(root,id);if(card)card.dataset.contentObject='true';}
        for(const id of event.connectToCardIds??[]){const card=findCard(root,id);if(card){card.classList.add('connector-bridge');animate(card,[{filter:'brightness(1)'},{filter:'brightness(2)',boxShadow:'0 0 18px #a4edff'},{filter:'brightness(1)'}],500);}}
      }
      if(event.sourceId==='boss.skyShield.release')animate(find(root,'boss-veil'),[{filter:'brightness(2)',transform:'scale(1.08)'},{filter:'brightness(1)',transform:'scale(1)'}],500);
      const label=event.sourceId==='stage.01'?(event.labelKo??event.phase).replace('기본 문형','1·2·3형식'):(effectLabel(event.labelKo)??event.phase);
      // Show only this committed effect; the full timeline remains in attack records.
      const feedback=scoreFeedback(event);
      const credit=current.analysis?.credit;
      if(credit?.clauses?.length>1&&credit.grade!=='FULL'&&event.phase==='CARD_BASE'){
        // Follow the real card sequence, never flatten a child clause into the parent's range.
        const index=credit.clauses.findIndex(c=>c.cardIds.includes(event.sourceId));
        if(index>=0)for(const id of credit.clauses[index].cardIds){
          const n=findCard(root,id);if(n)n.dataset.creditClause=String(index+1);
        }
      }
      const correction=feedback.kind==='grammar-loss'&&current?.analysis?.issues?.find(i=>
        Number.isInteger(i.position)&&event.evidenceRefs?.includes(i.id));
      // Keep the changing total readable. The record displays the same correction with its reason.
      const detail=scoreFeedbackLabel(event,correction?correction.messageKo.split(' · ')[0]:label);
      text('label',detail,false);text('score',event.after,false);
      const score = find(root, 'score'); if (score) { score.title = `${event.before} → ${event.after}`; score.dataset.before = String(event.before); score.dataset.after = String(event.after); }
      // The live visual label stays compact even on a rotated phone. The detailed
      // expression and full explanation also remain in the player's record.
      const creditLoss=feedback.kind==='grammar-loss'&&event.causeIds?.length&&feedback.delta<0;
      const token=event.phase==='CARD_BASE'&&current.sentenceSnapshot?.orderedTokens?.find(t=>t.cardInstanceId===event.sourceId);
      const short=token?.surface?token.surface+(event.polishBonus>0?` · 연마 +${event.polishBonus} 포함`:'')
        :feedback.kind==='defense'?label:creditLoss?'✎ '+scoreFeedbackLabel(event,label):detail;
      overlay.score(event,cue,short);
      runeEffects.amplify(event,cue);
      if(cue&&cue.cueKind!=='NEUTRAL'){
        const tone=event.sourceType==='RUNE'?{...cue,runeProfile:runeFxProfile(event.sourceId,event)}:cue;
        sound('playScoreCue',event,tone);
      }
      scoreEffects.score(event,combo,cue);
      if(feedback.kind==='grammar-loss'){
        for(const id of event.highlightCardIds??[]){const card=findCard(root,id);if(card){card.classList.remove('presentation-highlight');card.classList.add('grammar-error');}}
        if(event.sourceId==='PUNCTUATION.COMMA')root.querySelector('.comma-marker')?.classList.add('grammar-error');
        if(creditLoss){
          const tokens=current.sentenceSnapshot.orderedTokens;
          for(const gap of event.gaps??[]){
            const token=tokens[gap]??tokens[gap-1];
            const card=token&&findCard(root,token.cardInstanceId);
            if(!card)continue;
            const mark=root.ownerDocument.createElement('span');
            mark.className='credit-gap';mark.setAttribute('aria-hidden','true');
            mark.dataset.edge=gap===tokens.length?'end':'start';
            card.append(mark);
          }
        }else errorTimer=setTimeout(()=>root.querySelectorAll('.grammar-error').forEach(n=>n.classList.remove('grammar-error')),350);
      }
    },
    highlight(cardIds, roles = [], argumentsByNode=[]) {
      for (const id of cardIds) {
        const card = findCard(root, id); if (!card) continue;
        card.classList.add('presentation-highlight');
        animate(card, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.025)' }, { filter: 'brightness(1)' }], 180/(settings.speed??1));
      }
      for (const role of roles) {
        const card = findCard(root, role.cardInstanceId ?? role.cardId); if (!card) continue;
        const mark = root.ownerDocument.createElement('span'); mark.dataset.presentationRole = 'true';
        const key = role.role ?? role.functionRole;
        mark.textContent = role.labelKo ?? role.roleKo ?? ({ S: 'S · 주어', V: 'V · 동사', O: 'O · 목적어', C: 'C · 보어', SUBJECT: 'S · 주어', VERB: 'V · 동사', OBJECT: 'O · 목적어', COMPLEMENT: 'C · 보어',INDIRECT_OBJECT:'간접목적어 IO',DIRECT_OBJECT:'직접목적어 DO' })[key] ?? key ?? '';
        Object.assign(mark.style, { position: 'absolute', bottom: '-17px', left: '0', right: '0', fontSize: '11px', color: '#a9f4e0', whiteSpace: 'nowrap', textAlign: 'center', pointerEvents: 'none' });
        card.append(mark);
      }
      for(const node of argumentsByNode){
        node.cardIds.forEach((id,index)=>{
          const card=findCard(root,id);if(!card)return;
          card.dataset.argumentRole=node.grammaticalRole==='INDIRECT_OBJECT'?'IO':'DO';
          card.classList.toggle('argument-start',index===0);card.classList.toggle('argument-end',index===node.cardIds.length-1);
        });
      }
    },
    clearHighlights,
    pulseRune(sourceId,event,cue) {
      if(currentCue(cue)&&(!cue||cue.eventIndex>lastIndex))
        runeEffects.awaken(event??current?.scoreTimeline.find(e=>e.sourceType==='RUNE'&&e.sourceId===sourceId),cue);
    },
    flyRune(event,details){
      const cue=details?.cue;
      if(currentCue(cue)&&(!cue||cue.eventIndex>lastIndex))runeEffects.transfer(event,details);
    },
    turnEnd(receipt){showHp(receipt.hpAfterTurnEnd);syncBossStatus(find(root,'boss-status'),{turnEnd:receipt,...bossMotion()});const hp=find(root,'hp');if(hp&&receipt.actualHeal>0)hp.style.color='#a4e8a1';const label=receipt.suppressed?'명사절 · 가주어 적중 — 이번 턴 회복 저지':receipt.actualHeal?`${receipt.bossId==='FINALE_SURFACE'?'서피스 스트럭처':'꿈의 도서관장'} 회복 +${receipt.actualHeal}`:`${receipt.bossId==='FINALE_SURFACE'?'서피스 스트럭처':'꿈의 도서관장'} 회복 0 · 최대 체력`;text('label',label);text('library-turn-end',label);root.dataset.corePhase='TURN_END';},
    setPower(power) { overlay.restoreHeat();text('power', `${power} 위력`); text('score', power); },
    powerCue(cue) {
      if(!currentCue(cue)||!current?.finalPower)return;
      powerPlayed=true;
      overlay.power(cue);
      sound('playPowerCue',current.finalPower,cue);
    },
    charge({ duration, intensity, lowBudget=false }) {
      settings.lowBudget=lowBudget;
      root.dataset.corePhase='CHARGE';
      // A full break is a neutral number event (zero dwell). Read the
      // committed receipt during the existing charge, including static mode.
      const breach=current.scoreTimeline.find(e=>e.phase==='RESISTANCE'&&e.breakthrough);
      text('label', breach?.labelKo??'응축'); overlay.charge(duration);
      if(current.finalPower>0)sound('play','charge',{intensity,replaySessionId:settings.replaySessionId});
      if(breach)sound('playBreakthrough',breach.breakthrough,settings.replaySessionId,duration);
      combatImpact?.charge(duration,breach?.breakthrough);
      if(settings.effectsOff||settings.reducedMotion){animateCore(overlay.number??find(root,'score'),[{opacity:1},{opacity:.7},{opacity:1}],duration);return;}
      drawCharge(duration);
      if(!attackLayer)animateCore(overlay.number,[{opacity:1},{opacity:.65},{opacity:1}],duration);
    },
    lunge({ duration }) {
      root.dataset.corePhase='LUNGE';
      text('label', '발사');
      combatImpact?.lunge(duration);sound('playRelease',profile,settings.replaySessionId,duration);
      if(settings.effectsOff||settings.reducedMotion)return;
      if(sourceStyles.size)overlay.launched();
      drawLunge(duration);
    },
    impact({ silent=false, hpAfter, finalPower, actualHpLoss, killed, overkill, intensity,feel,zeroReason,feedbackKo }) {
      root.dataset.corePhase='IMPACT';showBossState(current?.bossStateAfter);if(current?.bossStateAfter?.id==='DUAL_RELATIVE_SEAL'){const enemy=find(root,'enemy');if(enemy)enemy.dataset.gateOpen=String(current.bossStateAfter.unlocked);}
      // Freeze the existing copies at contact. Burst/recoil starts only in RECOIL.
      lungeAnimation?.finish();for(const a of coreAnimations)a?.finish();
      attackBody?.querySelector('.attack-core')?.classList.remove('in-flight');
      const feedback=bossFeedback(current);
      if(actualHpLoss>0&&!feedback?.dedicated&&!monsterViewFor(find(root,'enemy')))animate(find(root,'enemy'),[{filter:'brightness(1.25)'},{filter:'brightness(1)'}],200);
      combatImpact?.impact({dedicated:feedback?.dedicated});
      for(const id of current?.consumedTemporaryCardIds??[]){const card=findCard(root,id);if(card){card.dataset.shattered='true';animateCore(card,[{filter:'brightness(1)'},{filter:'brightness(2)',opacity:.5},{filter:'brightness(1)',opacity:.25}],280);}}
      showHp(hpAfter); text('label', actualHpLoss === 0 ? (zeroReason==='INCOMPLETE_SENTENCE'?feedbackKo:zeroReason==='ACCURACY_ZERO'?'형태를 확인해 보세요 · 피해 0':'방어에 막힘 · 피해 0') : killed ? `격파! · ${actualHpLoss} 피해` : `${actualHpLoss} 피해!`, !actualHpLoss);
      if(feedback?.label)text('label',feedback.label);
      if(current?.bossStateAfter?.id==='TIME_GOLEM'){
        showBossState(current.bossStateAfter);const effect=current.bossEffects.find(e=>e.phaseId);
        if(effect)text('label',effect.labelKo+(actualHpLoss?` · 위력 ${finalPower} / 적용 피해 ${actualHpLoss}`:''));
        if(current.phaseBreak){const layer=root.querySelector(`[data-phase-id="${current.phaseId}"]`);animate(layer,[{filter:'brightness(2)',transform:'scale(1.03)'},{filter:'brightness(.6)',transform:'scale(1)'}],800);}
      }
      if(current?.foresightResult?.blocked)text('label',effectLabel(current.foresightResult.labelKo));
      if(killed&&overkill>0&&actualHpLoss>0){text('label',`격파! · ${actualHpLoss} 피해 · 초과 피해 +${overkill}`,false);find(root,'label')?.setAttribute('data-overkill-tier',feel.tier);}
      root.dataset.impactTier=feel.tier;
      overlay.damage(actualHpLoss,{killed,overkill,prevented:current.preventedDamage,mechanic:feedback?.progress});
      if(zeroReason==='INCOMPLETE_SENTENCE'){animate(attackBody,[{opacity:1},{opacity:.4},{opacity:1}],500);return;}
      const enemy=find(root,'enemy');monsterViewFor(enemy)?.impact({attackId:current.attackId,actualHpLoss,killed,bossStateAfter:current.bossStateAfter,phaseBreak:current.phaseBreak,staticMotion:settings.effectsOff||settings.reducedMotion,coordinated:true,profile});if(enemy)enemy.dataset.defeated=String(killed);
      if(current.phaseId==='PAST'&&actualHpLoss>0&&attackBody&&lungeAnimation){
        lungeAnimation.cancel();drawLunge(1);lungeAnimation?.finish();
      }
      bossViewFor(root)?.impact(current,feedback,bossMotion());
      if(!silent){
        sound('playImpact',profile,settings.replaySessionId);
        if(active)impactHaptics.hit(current,profile,settings);
      }
    },
    recoil({killed,feel,duration}){
      root.dataset.corePhase='RECOIL';
      lungeAnimation?.cancel();lungeAnimation=null;
      // The submitted originals must not flash back during the dissolve.
      // Finish/cancel restore their previous inline styles exactly once.
      clearCore(false);
      const enemy=find(root,'enemy');
      combatImpact?.recoil(duration);monsterViewFor(enemy)?.recoil({profile,duration});
      if(!profile.actualHpLoss||monsterViewFor(enemy)||settings.effectsOff||settings.reducedMotion)return;
      const press={transform:`translateX(${profile.recoil}px) scaleY(${1-profile.compression})`};
      animateCore(enemy,[{transform:'none'},press,killed?{opacity:0}:{transform:'none'}],duration);
    },
    cancel(){active=false;impactHaptics.cancel(settings.replaySessionId);syncArena(current);combatImpact?.cleanup();combatImpact=null;audio?.endAttack?.(settings.replaySessionId);visualSnapshot=null;overlay.clear();monsterViewFor(find(root,'enemy'))?.reset(current?.killed,current?.bossStateAfter);root.ownerDocument.removeEventListener('atlas:viewport',resizeEffects);root.ownerDocument.removeEventListener('fullscreenchange',resizeEffects);scoreEffects.clear();runeEffects.clear();for(const a of animations){try{a.cancel();}catch{}}animations=[];clearCore();effectNodes.forEach(n=>n.remove());effectNodes=[];clearHighlights();adapter.clearConnections();root.dataset.corePhase='CANCELLED';},
    finish(resolution) {
      pausedAnimations.clear();
      active=false;impactHaptics.cancel(settings.replaySessionId);combatImpact?.cleanup();combatImpact=null;audio?.endAttack?.(settings.replaySessionId);
      overlay.clear();visualSnapshot=null;root.ownerDocument.removeEventListener('atlas:viewport',resizeEffects);root.ownerDocument.removeEventListener('fullscreenchange',resizeEffects);
      scoreEffects.clear();runeEffects.clear();
      clearCore();root.dataset.corePhase='FINISHED';
      for (const animation of animations) { try { animation.cancel(); } catch { /* no-op */ } } animations = [];
      effectNodes.forEach(n=>n.remove());effectNodes=[];
      const score=find(root,'score');if(score){score.style.textShadow='';score.style.fontWeight='';}
      showHp(resolution.turnEndReceipt?.hpAfterTurnEnd??resolution.enemyHpAfter);showBossState(resolution.bossStateAfter);syncArena(resolution);
      const enemy = find(root, 'enemy');monsterViewFor(enemy)?.reset(resolution.killed,resolution.bossStateAfter); if (enemy) { enemy.style.opacity = resolution.killed ? '0' : '1'; enemy.dataset.defeated = String(Boolean(resolution.killed)); }
      clearHighlights(); adapter.clearConnections();
    },
    connect(fromCardId, toCardIds) { return connect(root, fromCardId, toCardIds); },
    clearConnections() {
    root.querySelectorAll('[data-relative-role],[data-relative-antecedent]').forEach(n=>{delete n.dataset.relativeRole;delete n.dataset.relativeAntecedent;});
    root.querySelectorAll('[data-relative-label]').forEach(n=>n.remove());
 root.querySelectorAll('[data-presentation="connector"]').forEach(node => node.remove()); },
  };
  return adapter;
}
