import { assetUrl } from './assets.js';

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
export function runeVoicePlan({rarity='COMMON',level=1,kind='multiply',sound='gem',step=0}={}){
  const note=[0,2,4,7,9][Math.max(0,Math.floor(step))%5],pitch=Math.pow(2,note/12),l=clamp(Number(level)||1,1,3);
  const base=(kind==='release'?740:kind==='resource'?680:kind==='add'?560:sound==='deep'?220:sound==='metal'?480:620)*pitch;
  const ratios=rarity==='RARE'?[.5,1,2.5]:rarity==='UNCOMMON'?[1,1.5]:[1];
  return ratios.map((ratio,i)=>({frequency:base*ratio,wave:sound==='metal'?'triangle':'sine',duration:kind==='add'?.14:kind==='resource'?.16:kind==='release'?.32:.20+(i===0&&rarity==='RARE'?.08:0),delay:i*.012,gain:(.075+.006*(l-1))/ratios.length,endRatio:kind==='add'?1.02:kind==='release'?1.5:1.12}));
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
    {frequency:260+level*12,endRatio:.35,wave:'triangle',duration:.11+level*.01,delay:0,gain:.115},
    {frequency:520+level*20,endRatio:.35,wave:'triangle',duration:.22,delay:.008,gain:.05},
    {frequency:145,endRatio:.5,wave:'triangle',duration:.24,delay:0,gain:.037},
    {frequency:780,endRatio:.68,wave:'sine',duration:.38,delay:.025,gain:.018},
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
    this.attackSounds=new Set();this.impactDuck=null;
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
          this.sfx.connect(this.master); this.master.connect(context.destination);
          this.bgmBus=context.createGain();this.bgmBus.gain.value=this.muted?0:.8*this.bgmVolume;this.bgmBus.connect(context.destination);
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
    if (this.muted) this.stopAll();
    this.notify();
  }

  /** Synchronous and best effort; no audio failure can hold up a presentation. */
  play(name, { step = 0, intensity = 1 } = {}) {
    const spec = TYPES[name];
    if (!spec || this.muted || this.volume === 0 || !this.context || this.context.state !== 'running' || !this.sfx) return false;
    try {
      while (this.voices.size >= this.maxVoices) this.stopVoice(this.voices.values().next().value);
      const context = this.context, now = context.currentTime;
      const oscillator = context.createOscillator(), gain = context.createGain();
      const note = clamp(Number.isFinite(step) ? step : 0, 0, 12);
      const strength = clamp(Number.isFinite(intensity) ? intensity : 1, .5, 2);
      const frequency = spec.frequency * Math.pow(2, note / 24);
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
    const l=clamp(Number(level)||1,1,3);
    return this.playRune({level:l,rarity:l===3?'RARE':l===2?'UNCOMMON':'COMMON',kind:kind==='success'?'release':'add',sound:'metal',step:l-1});
  }

  /** Called once at LUNGE. Returned cancellation never touches other SFX/BGM. */
  playRelease(profile={}) { return this.playAttackTones(releaseVoicePlan(profile)); }

  /** Called once at IMPACT; all layers share the existing voice budget/SFX bus. */
  playImpact(profile={}) {
    const cancelSound=this.playAttackTones(impactVoicePlan(profile));
    const duck=this.duckImpact(profile);
    return ()=>{cancelSound();this.resetImpactDuck(duck);};
  }

  playAttackTones(tones) {
    const voices=new Set(),group={voices};
    const cleanup=()=>{for(const voice of [...voices])this.stopVoice(voice);this.attackSounds.delete(group);};
    if(!tones.length||this.muted||this.volume===0||!this.context||this.context.state!=='running'||!this.sfx)return cleanup;
    this.attackSounds.add(group);
    try {
      const context=this.context;
      for(const tone of tones){
        while(this.voices.size>=this.maxVoices)this.stopVoice(this.voices.values().next().value);
        const oscillator=context.createOscillator(),gain=context.createGain(),now=context.currentTime+tone.delay;
        const voice={oscillator,gain,attackGroup:group};voices.add(voice);this.voices.add(voice);this.attackSounds.add(group);
        oscillator.type=tone.wave;oscillator.frequency.setValueAtTime(tone.frequency,now);
        oscillator.frequency.exponentialRampToValueAtTime(tone.frequency*tone.endRatio,now+tone.duration);
        gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(tone.gain,now+.006);
        gain.gain.exponentialRampToValueAtTime(.0001,now+tone.duration);
        oscillator.connect(gain);gain.connect(this.sfx);oscillator.onended=()=>this.stopVoice(voice);
        oscillator.start(now);oscillator.stop(now+tone.duration+.01);
      }
    } catch {cleanup();}
    return cleanup;
  }

  /** A short envelope on the existing bus, independent of per-track fades. */
  duckImpact({power=0,actualHpLoss=0,kind='hit',duckGain}={}) {
    if(!Number.isFinite(power)||!(power>=1000)||!(actualHpLoss>0)||kind==='grammar'||kind==='blocked'||this.muted||this.volume===0||!this.bgmBus||this.context?.state!=='running')return null;
    const now=this.context.currentTime,previous=this.impactDuck;
    const ratio=Number.isFinite(duckGain)?clamp(duckGain,.55,1):power>=5000?.6:power>=2000?.7:.8;
    if(ratio>=1)return null;
    let from=1;
    if(previous&&now<previous.end){
      from=now<previous.bottom?previous.from+(previous.ratio-previous.from)*clamp((now-previous.start)/.018,0,1):previous.ratio+(1-previous.ratio)*clamp((now-previous.bottom)/.32,0,1);
    }
    const duck={start:now,bottom:now+.018,end:now+.338,from,ratio};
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
  resetImpact() {
    for(const group of [...this.attackSounds]){
      for(const voice of [...group.voices])this.stopVoice(voice);
      this.attackSounds.delete(group);
    }
    this.resetImpactDuck();
  }

  stopVoice(voice) {
    if (!voice || !this.voices.has(voice)) return;
    this.voices.delete(voice);
    const group=voice.attackGroup;
    if(group){group.voices.delete(voice);if(!group.voices.size)this.attackSounds.delete(group);}
    voice.oscillator.onended = null;
    try { voice.oscillator.stop(); } catch { /* already ended */ }
    try { voice.oscillator.disconnect();voice.gain.disconnect(); } catch { /* detached */ }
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
    for(const node of [this.master,this.sfx,this.bgmBus])try{node?.disconnect();}catch{}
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
