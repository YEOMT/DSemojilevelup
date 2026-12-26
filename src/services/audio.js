import { assetUrl } from './assets.js';
import { scoreFeedback } from '../engine/scoreFeedback.js';

const TYPES = Object.freeze({
  operation: { frequency: 780, duration: .18, wave: 'sine', gain: .075 },
  card: { frequency: 330, duration: .065, wave: 'triangle', gain: .09 },
  score: { frequency: 440, duration: .12, wave: 'sine', gain: .11 },
  rune: { frequency: 660, duration: .2, wave: 'triangle', gain: .12 },
  charge: { frequency: 125, duration: .18, wave: 'sawtooth', gain: .055 },
  impact: { frequency: 100, duration: .21, wave: 'triangle', gain: .2 },
  impactLow: { frequency: 64, duration: .24, wave: 'sine', gain: .10 },
  penalty: { frequency: 320, duration: .24, wave: 'triangle', gain: .085 },
  blocked: { frequency: 160, duration: .12, wave: 'square', gain: .05 },
});
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Display-only voicing. One bounded chord follows one committed rune cue. */
export function runeVoicePlan({rarity='COMMON',level=1,kind='multiply',sound='gem',step=0,motif,count=1,victory=false,speed=1}={}){
  const note=[0,2,4,7,9][Math.max(0,Math.floor(step))%5],pitch=Math.pow(2,note/12),l=clamp(Number(level)||1,1,3);
  if(kind==='resource'&&['hourglass','draw'].includes(motif)){
    const bell=motif==='hourglass';
    return (bell?(victory?[1,1.5,2]:[1,1.5]):[1,1.25,1.5].slice(0,count)).map((ratio,i)=>({
      frequency:(bell?880:530)*ratio*pitch,wave:'sine',duration:bell?.27:.13,
      delay:i*(bell?.055:.075)/speed,gain:.068/(1+i*.45),endRatio:1.02
    }));
  }
  const base=(kind==='release'?740:kind==='resource'?680:kind==='add'?560:sound==='deep'?220:sound==='metal'?480:620)*pitch;
  const ratios=rarity==='RARE'?[.5,1,2.5]:rarity==='UNCOMMON'?[1,1.5]:[1];
  return ratios.map((ratio,i)=>({frequency:base*ratio,wave:sound==='metal'?'triangle':'sine',duration:kind==='add'?.14:kind==='resource'?.16:kind==='release'?.32:.20+(i===0&&rarity==='RARE'?.08:0),delay:i*.012,gain:(.075+.006*(l-1))/ratios.length,endRatio:kind==='add'?1.02:kind==='release'?1.5:1.12}));
}

function polishVoiceOptions(level,kind) {
  const l=clamp(Number(level)||1,1,3);
  return {level:l,rarity:l===3?'RARE':l===2?'UNCOMMON':'COMMON',kind:kind==='success'?'release':'add',sound:'metal',step:l-1};
}

// Only the envelope uses speed. The timeline has already scaled the available window.
function fitCue(tones,{speed,actualDurationMs}) {
  const window=Number.isFinite(actualDurationMs)?(actualDurationMs-10)/1000:Infinity;
  const tail=Math.max(...tones.map(t=>t.delay+t.duration));
  const scale=Math.min(1/([1.5,2].includes(speed)?speed:1),window/tail);
  if(scale<=0)return [];
  return tones.map(t=>({...t,delay:t.delay*scale,duration:t.duration*scale}));
}

const leadFrequency=cue=>Number.isFinite(cue.leadHz)?clamp(cue.leadHz,440,880):TYPES.score.frequency;

/** One committed SCORE. The planner owns pitch and ordinal, including repeated rune sources. */
export function scoreVoicePlan(event,cue={}) {
  const kind=cue.cueKind,profile=cue.runeProfile;
  if(kind==='LOSS'&&event.after<event.before){
    const defense=scoreFeedback(event).kind==='defense';
    return fitCue([{...(defense?TYPES.blocked:TYPES.penalty),delay:0,endRatio:defense?.72:.55}],cue);
  }
  if(!(event.after>event.before)||profile?.resource)return [];
  if(kind==='CARD'){
    const polished=event.polishLevel>0&&event.polishBonus>0;
    return fitCue(polished?runeVoicePlan(polishVoiceOptions(event.polishLevel,'card')):[{...TYPES.card,delay:0,endRatio:1.12,attack:.003,gain:.097}],cue);
  }
  const frequency=leadFrequency(cue);
  if(kind==='REGION')return fitCue([{...TYPES.score,frequency,gain:.065,delay:0,endRatio:1.01}],cue);
  const multiply=kind==='MULTIPLY';
  if(!multiply&&kind!=='ADD')return [];

  // Keep the old one/two/three-voice rune budget. Deep and metallic colours
  // never transpose the common lead, even after a much brighter rune.
  const rune=event.sourceType==='RUNE',rarity=profile?.rarity??event.runeRarity;
  const layers=rune?(rarity==='RARE'?3:rarity==='UNCOMMON'?2:1):2;
  const metallic=profile?.sound==='metal'||profile?.motif==='fork';
  const wave=metallic?'triangle':'sine';
  const tones=[{frequency,wave,gain:rune?.095:.09,delay:0,duration:multiply?.22:.14,endRatio:metallic?1.05:1.01}];
  // Keep the planner's rising lead and the existing voice limit. Only the
  // decay and colour respond to the event's committed structural evidence.
  if(profile?.motif==='petals')Object.assign(tones[0],{attack:.002,endRatio:1.055,duration:.115});
  if(profile?.motif==='wind'&&profile.level===3&&event.runeCount&&event.runeOrdinal===event.runeCount)
    Object.assign(tones[0],{endRatio:1.14,duration:.19});
  if(multiply&&layers>1){
    const ratio=profile?.sound==='deep'||!rune?.5:profile?.sound==='glass'?2:metallic?1.62:1.5;
    tones.push({frequency:frequency*ratio,wave,gain:rune?.016:.028,delay:.012,duration:.18,endRatio:1.01});
    if(layers===3)tones.push({frequency:frequency*2.5,wave:'sine',gain:.008,delay:.018,duration:.13,endRatio:1});
    if(profile?.motif==='crescent')Object.assign(tones[1],{frequency:frequency*1.5,endRatio:.95,duration:.28});
    if(profile?.motif==='prism'&&layers===3){
      const tier=clamp((event.runeCount??2)-2,0,2);
      Object.assign(tones[2],{frequency:frequency*[2.5,3,4][tier],duration:.12+tier*.036});
    }
  }
  for(const tone of tones)tone.sustain=rune?.24:.13;
  return fitCue(tones,cue);
}

/** A quiet resolution on the last lead, before the existing charge and release. */
export function powerVoicePlan(finalPower,cue={}) {
  if(!Number.isFinite(finalPower)||!(finalPower>0))return [];
  const frequency=leadFrequency(cue);
  return fitCue([
    {frequency,wave:'sine',gain:.06,delay:0,duration:.23,endRatio:1},
    {frequency:frequency*.5,wave:'triangle',gain:.022,delay:.008,duration:.19,endRatio:1},
  ],cue);
}

/** Committed presentation data only: no score/RNG/state is changed by voicing. */
export function impactVoicePlan({power=0,tier=0,layers=1,kind='hit',actualHpLoss=0}={}) {
  if (kind==='grammar') return [];
  if (kind==='blocked' || (kind==='protected' && !(actualHpLoss>0))) {
    return [{frequency:kind==='protected'?280:190,endRatio:.7,wave:'triangle',duration:.12,delay:0,gain:.055}];
  }
  if (!Number.isFinite(power) || !(power>0) || !(actualHpLoss>0)) return [];
  const level=clamp(Number.isFinite(tier)?Math.floor(tier):0,0,6);
  const count=clamp(Number.isFinite(layers)?Math.floor(layers):1,1,4);
  // The first transient stays clear; energy comes from spectrum and duration,
  // not unbounded amplitude. The whole four-layer plan peaks at 0.22 pre-bus.
  return [
    {frequency:230-level*14,endRatio:.32,wave:'triangle',duration:.16+level*.014,attack:.003,delay:0,gain:.11,sustain:.27},
    {frequency:650+level*23,endRatio:.26,wave:'sawtooth',duration:.085,attack:.002,delay:0,gain:.045,sustain:.27},
    {frequency:110,endRatio:.44,wave:'sine',duration:.28,delay:0,gain:.05,sustain:.27},
    {frequency:780,endRatio:.68,wave:'sine',duration:.38,delay:.025,gain:.015},
  ].slice(0,count);
}

export function releaseVoicePlan({power=0,tier=0,kind='hit'}={}) {
  if (!Number.isFinite(power) || !(power>0) || kind==='grammar') return [];
  const level=clamp(Number.isFinite(tier)?Math.floor(tier):0,0,6);
  const tones=[{frequency:210+level*18,endRatio:2.4,wave:'triangle',duration:.10+level*.006,delay:0,gain:.055}];
  if(level>=4)tones.push({frequency:420,endRatio:1.8,wave:'sine',duration:.14,delay:.008,gain:.025});
  return tones;
}

/** One AudioContext / Master / SFX bus, bounded synthesis, and an independent persistent BGM bus. */
export class AudioManager {
  /** @param {{contextFactory?: Function, maxVoices?: number}} [options] */
  constructor({ contextFactory, maxVoices = 8, fetchAudio = (...args) => fetch(...args), fadeSeconds = 1.5 } = {}) {
    this.contextFactory = contextFactory ?? (() => {
      const Constructor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      return Constructor ? new Constructor() : null;
    });
    this.maxVoices = clamp(Number.isInteger(maxVoices) ? maxVoices : 8, 1, 12);
    this.context = null; this.master = null; this.sfx = null; this.bgm = null;
    this.voices = new Set(); this.muted = false; this.volume = .65;
    this.failed = false; this.initializing = null;
    this.bgmBus=null;this.bgmVolume=1;this.bgmSources=new Set();this.currentBgm=null;
    this.bgmEpoch=0;this.bgmLoad=null;this.bgmLoadingEpoch=null;this.fetchAudio=fetchAudio;this.fadeSeconds=fadeSeconds;
    this.bgmStatus='IDLE';this.bgmWarnings=new Set();this.listeners=new Set();this.resumeOffsets=new Map();
    this.attackSounds=new Set();this.impactDuck=null;this.attackSession=null;
  }

  /** Call from a real user gesture. Autoplay rejection is a silent, recoverable false result. */
  async unlock() {
    if(this.context?.state==='running'){this.failed=false;void this.loadBgm(this.bgmEpoch);return true;}
    if (this.initializing) return this.initializing;
    this.initializing = (async () => {
      try {
        if(this.context?.state==='closed')this.disposeClosedContext();
        if (!this.context) {
          const context = this.contextFactory();
          if (!context) return false;
          this.context = context;
          context.onstatechange=()=>{if(this.context===context){if(context.state==='closed'&&this.currentBgm)this.resumeOffsets.set(this.currentBgm.assetId,(context.currentTime-this.currentBgm.startedAt)%this.currentBgm.duration);this.notify();}};
          this.master = context.createGain(); this.sfx = context.createGain();
          this.master.gain.value = this.muted ? 0 : .7;
          this.sfx.gain.value = this.volume;
          // The two independently controllable buses share only an output limiter.
          this.limiter=context.createDynamicsCompressor?.();
          if(this.limiter){
            const l=this.limiter;
            l.threshold.value=-2;l.knee.value=1;l.ratio.value=20;l.attack.value=.001;l.release.value=.09;
            l.connect(context.destination);
          }
          this.sfx.connect(this.master); this.master.connect(this.limiter??context.destination);
          this.bgmBus=context.createGain();this.bgmBus.gain.value=this.muted?0:.8*this.bgmVolume;this.bgmBus.connect(this.limiter??context.destination);
        }
        if(['suspended','interrupted'].includes(this.context.state)){
          let timer;try{await Promise.race([this.context.resume(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Audio resume needs another tap')),1500);})]);}finally{clearTimeout(timer);}
        }
        this.failed = this.context.state!=='running';
        if(this.context.state==='running')void this.loadBgm(this.bgmEpoch);
        return this.context.state === 'running';
      } catch { this.failed = true; return false; }
    })();
    try { return await this.initializing; } finally { this.initializing = null;this.notify(); }
  }

  /** @param {{muted?: boolean, volume?: number}} settings */
  configure({ muted = this.muted, volume = this.volume, bgmVolume = this.bgmVolume } = {}) {
    const previous=[this.muted,this.volume,this.bgmVolume];
    this.muted = Boolean(muted);
    this.volume = Number.isFinite(volume) ? clamp(volume, 0, 1) : this.volume;
    this.bgmVolume=Number.isFinite(bgmVolume)?clamp(bgmVolume,0,1):this.bgmVolume;
    // Explicit user settings take precedence over temporary presentation gain.
    if(!this.impactDuck||previous[0]!==this.muted||previous[1]!==this.volume||previous[2]!==this.bgmVolume)this.resetImpactDuck();
    if (this.master) this.master.gain.value = this.muted ? 0 : .7;
    if (this.sfx) this.sfx.gain.value = this.volume;
    if (this.muted || this.volume===0) this.stopAll();
    this.notify();
  }

  /** Synchronous and best effort; no audio failure can hold up a presentation. */
  play(name, { step = 0, intensity = 1, replaySessionId } = {}) {
    const spec = TYPES[name];
    if (!spec || this.muted || this.volume === 0 || !this.context || this.context.state !== 'running' || !this.sfx) return false;
    try {
      const note = clamp(Number.isFinite(step) ? step : 0, 0, 12);
      const strength = clamp(Number.isFinite(intensity) ? intensity : 1, .5, 2);
      const frequency = spec.frequency * Math.pow(2, note / 24);
      if(name==='charge'&&replaySessionId!=null){
        return Boolean(this.playAttackTones([{...spec,frequency,gain:Math.min(.22,spec.gain*strength),delay:0,endRatio:2,attack:.009}],replaySessionId));
      }
      while (this.voices.size >= this.maxVoices) this.stopVoice(this.voices.values().next().value);
      const context = this.context, now = context.currentTime;
      const oscillator = context.createOscillator(), gain = context.createGain();
      oscillator.type = spec.wave;
      oscillator.frequency.setValueAtTime(frequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(name === 'impact' ? 35 : name === 'penalty'?frequency*.55:name === 'charge' ? frequency * 2 : frequency * 1.12, now + spec.duration);
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.min(.22, spec.gain * strength), now + .009);
      gain.gain.exponentialRampToValueAtTime(.0001, now + spec.duration);
      oscillator.connect(gain); gain.connect(this.sfx);
      const voice = { oscillator, gain };
      this.voices.add(voice);
      oscillator.onended = () => this.stopVoice(voice);
      oscillator.start(now); oscillator.stop(now + spec.duration + .01);
      return true;
    } catch { return false; }
  }

  /** Uses the existing SFX bus, mute/unlock and global voice budget. BGM is untouched. */
  playRune(options={}) {
    if(this.muted||this.volume===0||!this.context||this.context.state!=='running'||!this.sfx)return false;
    try {
      if(options.kind==='release'&&options.replaySessionId!=null){
        return Boolean(this.playAttackTones(runeVoicePlan(options).map(t=>({...t,attack:.008})),options.replaySessionId));
      }
      const context=this.context;
      for(const tone of runeVoicePlan(options)){
        while(this.voices.size>=this.maxVoices)this.stopVoice(this.voices.values().next().value);
        const oscillator=context.createOscillator(),gain=context.createGain(),now=context.currentTime+tone.delay;
        oscillator.type=tone.wave;oscillator.frequency.setValueAtTime(tone.frequency,now);
        oscillator.frequency.exponentialRampToValueAtTime(tone.frequency*tone.endRatio,now+tone.duration);
        gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(tone.gain,now+.008);gain.gain.exponentialRampToValueAtTime(.0001,now+tone.duration);
        oscillator.connect(gain);gain.connect(this.sfx);const voice={oscillator,gain};this.voices.add(voice);
        oscillator.onended=()=>this.stopVoice(voice);oscillator.start(now);oscillator.stop(now+tone.duration+.01);
      }
      return true;
    } catch {return false;}
  }

  /** Presentation cue after an actual polish commit or positive card contribution. */
  playPolish({level=1,kind='success'}={}) {
    return this.playRune(polishVoiceOptions(level,kind));
  }

  /** Same-session viewport changes may stop voices, but must not consume a cue twice. */
  beginAttack(replaySessionId) {
    if(this.attackSession?.id===replaySessionId)return;
    if(this.attackSession)this.endAttack(this.attackSession.id);
    this.attackSession={id:replaySessionId,seen:new Set()};
  }

  endAttack(replaySessionId) {
    if(this.attackSession?.id!==replaySessionId)return;
    this.resetImpact(replaySessionId);
    this.attackSession=null;
  }

  playScoreCue(event,cue={}) {
    const key=cue.displayEventKey??event.eventId;
    const played=this.playCue(cue.replaySessionId,'SCORE:'+key,scoreVoicePlan(event,cue));
    if(played&&event.sourceType==='RUNE'&&event.after>event.before)this.duckImpact({kind:'rune'},cue.replaySessionId);
    return played;
  }

  playPowerCue(finalPower,cue={}) {
    return this.playCue(cue.replaySessionId,'POWER',powerVoicePlan(finalPower,cue));
  }

  playBreakthrough(kind,replaySessionId,duration) {
    if(!['BREAK','PIERCE'].includes(kind))return false;
    const frequency=kind==='BREAK'?1580:1260;
    return this.playCue(replaySessionId,'BREAKTHROUGH',fitCue([
      {frequency,wave:'triangle',attack:.001,gain:.043,delay:0,duration:.065,endRatio:.72},
      {frequency:frequency*1.5,wave:'sine',attack:.002,gain:.029,delay:.012,duration:.146,endRatio:1.04},
    ],{actualDurationMs:duration}));
  }

  playCue(replaySessionId,key,tones) {
    if(replaySessionId!=null){
      const session=this.attackSession;
      if(session?.id!==replaySessionId||session.seen.has(key))return false;
      // Locked/muted cues are consumed now. Unlock must never play a backlog.
      session.seen.add(key);
    }
    // Reserve the lead first. Drop harmonies before displacing other sounds.
    const room=Math.max(1,this.maxVoices-this.voices.size);
    return Boolean(this.playAttackTones(tones.slice(0,room),replaySessionId));
  }

  /** Called once at LUNGE. Returned cancellation never touches other SFX/BGM. */
  playRelease(profile={},replaySessionId,duration=255) {
    const plan=releaseVoicePlan(profile);
    // Vacate the last 50ms before contact at each actual playback speed.
    const tail=Math.max(.001,...plan.map(t=>t.duration+t.delay));
    const scale=Math.max(.1,(duration-50)/1000/tail);
    return this.playAttackTones(plan.map(t=>({...t,delay:t.delay*scale,duration:t.duration*scale})),replaySessionId)??(()=>{});
  }

  /** Called once at IMPACT; all layers share the existing voice budget/SFX bus. */
  playImpact(profile={},replaySessionId) {
    if(replaySessionId!=null&&this.attackSession?.id!==replaySessionId)return ()=>{};
    const cancelSound=this.playAttackTones(impactVoicePlan(profile),replaySessionId);
    const duck=cancelSound&&this.duckImpact(profile,replaySessionId);
    return ()=>{cancelSound?.();this.resetImpactDuck(duck);};
  }

  playAttackTones(tones,replaySessionId) {
    if(replaySessionId!=null&&this.attackSession?.id!==replaySessionId)return null;
    if(!tones.length||this.muted||this.volume===0||!this.context||this.context.state!=='running'||!this.sfx)return null;
    const voices=new Set(),group={voices,replaySessionId};
    const cleanup=()=>{for(const voice of [...voices])this.stopVoice(voice,true);};
    try {
      const context=this.context,start=context.currentTime;
      for(const tone of tones.slice(0,this.maxVoices)){
        while(this.voices.size>=this.maxVoices)this.stopVoice(this.voices.values().next().value);
        const oscillator=context.createOscillator(),gain=context.createGain(),now=start+tone.delay;
        const voice={oscillator,gain,attackGroup:group,start:now};voices.add(voice);this.voices.add(voice);this.attackSounds.add(group);
        oscillator.type=tone.wave;oscillator.frequency.setValueAtTime(tone.frequency,now);
        oscillator.frequency.exponentialRampToValueAtTime(tone.frequency*tone.endRatio,now+tone.duration);
        gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(tone.gain,now+Math.min(tone.attack??.006,tone.duration/2));
        if(tone.sustain&&tone.duration*tone.sustain>(tone.attack??.006))
          gain.gain.exponentialRampToValueAtTime(tone.gain*.53,now+tone.duration*tone.sustain);
        gain.gain.exponentialRampToValueAtTime(.0001,now+tone.duration);
        oscillator.connect(gain);gain.connect(this.sfx);oscillator.onended=()=>this.stopVoice(voice);
        oscillator.start(now);oscillator.stop(now+tone.duration+.01);
      }
    } catch {cleanup();return null;}
    return cleanup;
  }

  /** A short envelope on the existing bus, independent of per-track fades. */
  duckImpact({power=0,actualHpLoss=0,kind='hit',duckGain,damageRatio=0,killed=false}={},replaySessionId) {
    const rune=kind==='rune';
    if((!rune&&(!(actualHpLoss>0)||kind==='grammar'||kind==='blocked'))||this.muted||this.volume===0||!this.bgmBus||this.context?.state!=='running')return null;
    const now=this.context.currentTime,previous=this.impactDuck;
    let ratio=rune?10**(-3/20):Number.isFinite(duckGain)?clamp(duckGain,.51,1):killed||damageRatio>=.5||power>=1000?.53:1;
    if(ratio>=1)return null;
    let from=1;
    if(previous&&now<previous.end){
      from=now<previous.bottom?previous.from+(previous.ratio-previous.from)*clamp((now-previous.start)/.018,0,1):previous.ratio+(1-previous.ratio)*clamp((now-previous.bottom)/(previous.end-previous.bottom),0,1);
      ratio=Math.min(ratio,previous.ratio);
    }
    const duck={start:now,bottom:now+.018,end:now+(rune?.238:.338),from,ratio,replaySessionId};
    try {
      const gain=this.bgmBus.gain,base=.8*this.bgmVolume;
      gain.cancelScheduledValues(now);gain.setValueAtTime(base*from,now);
      gain.linearRampToValueAtTime(base*ratio,duck.bottom);gain.linearRampToValueAtTime(base,duck.end);
      this.impactDuck=duck;return duck;
    } catch {this.resetImpactDuck();return null;}
  }

  resetImpactDuck(expected) {
    if(arguments.length&&(!expected||this.impactDuck!==expected))return;
    this.impactDuck=null;
    if(!this.bgmBus)return;
    try {this.bgmBus.gain.cancelScheduledValues?.(this.context?.currentTime??0);this.bgmBus.gain.value=this.muted?0:.8*this.bgmVolume;}catch{/* Audio is best effort. */}
  }

  /** Attack completion/cancel/visibility cleanup; persistent BGM keeps playing. */
  resetImpact(replaySessionId) {
    for(const group of [...this.attackSounds]){
      if(replaySessionId!=null&&group.replaySessionId!==replaySessionId)continue;
      for(const voice of [...group.voices])this.stopVoice(voice,true);
    }
    if(replaySessionId==null||this.impactDuck?.replaySessionId===replaySessionId)this.resetImpactDuck();
  }

  stopVoice(voice,fade=false) {
    if (!voice || !this.voices.has(voice)) return;
    this.voices.delete(voice);
    const group=voice.attackGroup;
    if(group){group.voices.delete(voice);if(!group.voices.size)this.attackSounds.delete(group);}
    const disconnect=()=>{
      voice.oscillator.onended=null;
      try { voice.oscillator.disconnect();voice.gain.disconnect(); } catch { /* detached */ }
    };
    const now=this.context?.currentTime;
    if(fade&&!this.muted&&this.volume>0&&this.context?.state==='running'&&now>voice.start){
      // Ease a sounding note to zero. Pending notes and suspended contexts stop immediately.
      try {
        const param=voice.gain.gain;
        if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now);
        else {const value=param.value;param.cancelScheduledValues(now);param.setValueAtTime(value,now);}
        param.linearRampToValueAtTime(0,now+.004);
        voice.oscillator.onended=disconnect;
        voice.oscillator.stop(now+.004);
        return;
      } catch { /* unsupported automation, use immediate stop */ }
    }
    voice.oscillator.onended=null;
    try { voice.oscillator.stop(); } catch { /* already ended */ }
    disconnect();
  }

  stopAll() { this.resetImpact();for (const voice of [...this.voices]) this.stopVoice(voice); }

  /** Idempotent scene request; resolves immediately and never gates a game transition. */
  setBgmAsset(assetId, manifest = {},{sequential=false}={}) {
    const url=assetId?assetUrl(assetId,manifest):null;
    if((this.bgm?.url??null)===url&&(!url||this.bgm?.assetId===assetId))return this.bgm;
    this.bgm=url?{assetId,url}:null;this.bgmEpoch++;this.bgmLoad?.abort();this.bgmLoad=null;
    this.bgmStatus=url?'REQUESTED':'SILENT';
    if(sequential&&this.bgmTransition){
      // Retarget a fast scene change without shortening its fade or silent gap.
      this.bgmTransition.epoch=this.bgmEpoch;this.bgmStatus=this.bgmTransition.phase;
    }else{
      this.cancelBgmTransition();
      if(sequential&&this.currentBgm)this.beginBgmTransition(this.bgmEpoch);
      else for(const voice of [...this.bgmSources])this.releaseBgm(voice);
    }
    if(url&&this.context?.state==='running')void this.loadBgm(this.bgmEpoch);
    this.notify();return this.bgm;
  }

  async loadBgm(epoch){
    const requested=this.bgm;
    if(!requested||epoch!==this.bgmEpoch||this.bgmLoadingEpoch===epoch||this.bgmStatus==='ERROR')return;
    // A voice already fading out has a scheduled stop, even if we just returned to its scene.
    if(this.currentBgm?.url===requested.url&&!this.bgmTransition)return;
    this.bgmLoadingEpoch=epoch;const abort=new AbortController();this.bgmLoad=abort;
    const timeout=setTimeout(()=>abort.abort(),15000);if(!this.bgmTransition)this.bgmStatus='LOADING';this.notify();
    try{
      const response=await this.fetchAudio(requested.url,{signal:abort.signal});if(!response.ok)throw Error('HTTP '+response.status);
      const bytes=await response.arrayBuffer();if(epoch!==this.bgmEpoch)return;
      const buffer=await this.context.decodeAudioData(bytes);if(epoch!==this.bgmEpoch)return;clearTimeout(timeout);
      const gate=this.bgmTransition;
      if(gate&&(!(await gate.ready)||epoch!==this.bgmEpoch))return;
      const source=this.context.createBufferSource(),gain=this.context.createGain();
      source.buffer=buffer;source.loop=true;source.connect(gain);gain.connect(this.bgmBus);gain.gain.value=0;
      const voice={...requested,source,gain,startedAt:this.context.currentTime-(this.resumeOffsets.get(requested.assetId)??0),duration:buffer.duration};
      source.onended=()=>this.releaseBgm(voice);source.start(0,(this.resumeOffsets.get(requested.assetId)??0)%buffer.duration);this.resumeOffsets.delete(requested.assetId);this.fadeBgm(voice);this.bgmStatus='FADING_IN';
      const settled=()=>{if(this.currentBgm!==voice||epoch!==this.bgmEpoch)return;if(this.context.currentTime>=voice.ramp.start+voice.ramp.duration){this.bgmStatus='PLAYING';this.notify();}else{voice.fadeTimer=setTimeout(settled,50);voice.fadeTimer.unref?.();}};settled();
    }catch(error){if(epoch===this.bgmEpoch){this.cancelBgmTransition();this.bgmStatus='ERROR';this.fadeBgm(null);if(!this.bgmWarnings.has(requested.url)){this.bgmWarnings.add(requested.url);console.warn('BGM unavailable:',requested.url,error.message);}}}
    finally{clearTimeout(timeout);if(this.bgmLoadingEpoch===epoch)this.bgmLoadingEpoch=null;if(this.bgmLoad===abort)this.bgmLoad=null;this.notify();}
  }

  holdCurrentBgm(){
    this.bgmEpoch++;this.bgmLoad?.abort();this.bgmLoad=null;
    this.bgm=this.currentBgm?{assetId:this.currentBgm.assetId,url:this.currentBgm.url}:null;
    this.bgmStatus=this.currentBgm?'PLAYING':'IDLE';this.notify();
  }

  cancelBgmTransition(){
    const t=this.bgmTransition;if(!t)return;this.bgmTransition=null;clearTimeout(t.timer);t.resolve(false);
  }

  beginBgmTransition(epoch){
    const voice=this.currentBgm,now=this.context.currentTime;
    let resolve;const ready=new Promise(r=>{resolve=r;});
    const t={epoch,voice,phase:'FADING_OUT',remaining:1,last:now,ready,resolve,timer:null};this.bgmTransition=t;this.bgmStatus=t.phase;
    const ramp=voice.ramp,value=ramp?clamp((now-ramp.start)/ramp.duration,0,1):1;
    voice.gain.gain.cancelScheduledValues(now);voice.gain.gain.setValueAtTime(value,now);voice.gain.gain.linearRampToValueAtTime(0,now+this.fadeSeconds);
    // onended is the boundary: no replacement is audible while this source exists.
    voice.source.onended=()=>{this.releaseBgm(voice);if(this.bgmTransition!==t)return;t.phase='SILENT_GAP';t.last=this.context.currentTime;this.bgmStatus=t.phase;this.notify();pump();};
    voice.source.stop(now+this.fadeSeconds);
    const pump=()=>{
      if(this.bgmTransition!==t||t.epoch!==this.bgmEpoch)return;
      const time=this.context.currentTime,delta=Math.max(0,time-t.last);t.last=time;
      if(this.context.state==='running'&&!this.muted)t.remaining-=delta;
      if(t.remaining<=0){this.bgmTransition=null;t.resolve(true);this.bgmStatus=this.bgm?'LOADING':'SILENT';this.notify();return;}
      t.timer=setTimeout(pump,25);t.timer.unref?.();
    };
    this.notify();
  }

  releaseBgm(voice){
    if(!this.bgmSources.delete(voice))return;
    clearTimeout(voice.fadeTimer);
    voice.source.onended=null;try{voice.source.stop();}catch{}voice.source.disconnect();voice.gain.disconnect();voice.source.buffer=null;
    if(this.currentBgm===voice)this.currentBgm=null;
  }

  fadeBgm(next){
    if(!this.context)return;
    const now=this.context.currentTime,seconds=this.fadeSeconds;
    for(const voice of [...this.bgmSources])this.releaseBgm(voice);
    this.currentBgm=next;
    if(next){this.bgmSources.add(next);next.ramp={start:now,duration:seconds};next.gain.gain.setValueAtTime(0,now);next.gain.gain.linearRampToValueAtTime(1,now+seconds);}
  }

  subscribe(listener){this.listeners.add(listener);return()=>this.listeners.delete(listener);}
  notify(){for(const listener of this.listeners)listener();}
  disposeClosedContext(){
    this.cancelBgmTransition();
    this.bgmEpoch++;this.bgmLoad?.abort();this.bgmLoad=null;this.bgmLoadingEpoch=null;this.stopAll();
    for(const voice of [...this.bgmSources])this.releaseBgm(voice);
    for(const node of [this.master,this.sfx,this.bgmBus,this.limiter])try{node?.disconnect();}catch{}
    this.limiter=null;
    if(this.context)this.context.onstatechange=null;this.context=null;this.master=null;this.sfx=null;this.bgmBus=null;
    this.bgmStatus=this.bgm?'REQUESTED':'IDLE';
  }
  async retryBgm(){
    if(this.bgmStatus==='ERROR'){this.bgmEpoch++;this.bgmStatus='REQUESTED';}
    const ok=await this.unlock();if(ok)void this.loadBgm(this.bgmEpoch);return ok;
  }
  /** Install once. Real gestures start/resume directly; visibility recovery is one best-effort attempt. */
  installLifecycle(doc=globalThis.document,win=globalThis.window){
    const gesture=e=>{if(e.isTrusted&&!(e.type==='pointerdown'&&e.pointerType!=='mouse')&&!(e.type==='pointerup'&&e.pointerType==='mouse')&&!e.repeat)void this.unlock();};
    const recover=()=>{if(!doc.hidden&&!this.muted&&this.context&&['suspended','interrupted'].includes(this.context.state))void this.unlock();};
    for(const type of ['pointerdown','pointerup','touchend','keydown'])doc.addEventListener(type,gesture,{capture:true,passive:true});
    doc.addEventListener('visibilitychange',recover);win.addEventListener('pageshow',recover);
    return()=>{for(const type of ['pointerdown','pointerup','touchend','keydown'])doc.removeEventListener(type,gesture,true);doc.removeEventListener('visibilitychange',recover);win.removeEventListener('pageshow',recover);};
  }

  bgmSnapshot(){return {requested:this.bgm?.assetId??null,status:this.bgmStatus,context:this.context?.state??'locked',gain:this.bgmBus?.gain.value??(this.muted?0:.8*this.bgmVolume),sources:[...this.bgmSources].map(v=>({assetId:v.assetId,url:v.url,startedAt:v.startedAt,position:(this.context.currentTime-v.startedAt)%v.duration,duration:v.duration,loop:v.source.loop}))};}

}

export const audio = new AudioManager();
