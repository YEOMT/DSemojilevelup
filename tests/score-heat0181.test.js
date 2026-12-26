import test from 'node:test';
import assert from 'node:assert/strict';
import {createScoreHeat,scoreHeatVisual,SCORE_HEAT_THRESHOLDS,SCORE_HEAT_SCALES} from '../src/engine/scoreHeat.js';
import {AudioManager} from '../src/services/audio.js';
import {polishPresentationEvent} from '../src/engine/presentation.js';

test('0.18.1 legacy polish feedback reads committed contribution without rewriting the receipt',()=>{
 const event={phase:'CARD_BASE',sourceType:'CARD',sourceId:'actual',operand:25,before:0,after:25},resolution={cardScoringSnapshot:[{instanceId:'actual',baseScore:10,polishLevel:3}]};
 const before=JSON.stringify({event,resolution}),visual=polishPresentationEvent(event,resolution);
 assert.equal(visual.polishBonus,15);assert.equal(visual.polishLevel,3);assert.equal(visual.after,25);assert.equal(JSON.stringify({event,resolution}),before);
 assert.equal(polishPresentationEvent(event,{cardScoringSnapshot:[]}),event);
 const loss={...event,phase:'ACCURACY',operand:-25};assert.equal(polishPresentationEvent(loss,resolution),loss);
});

test('0.18.1 heat preserves thresholds/scale while committed values paint persistent readable tiers',()=>{
 assert.deepEqual(SCORE_HEAT_THRESHOLDS,[100,300,600,1000,1500,2000,3000,4000,5000,6000,10000]);
 for(const [i,value]of SCORE_HEAT_THRESHOLDS.entries()){const p=scoreHeatVisual(value);assert.equal(p.tier,i+1);assert.equal(p.scale,SCORE_HEAT_SCALES[i+1]);assert.match(p.color,/^#[0-9a-f]{6}$/);}
 assert.equal(scoreHeatVisual(0).color,'#fff3db');assert.equal(scoreHeatVisual(1500).heat,'fire');assert.equal(scoreHeatVisual(2000).heat,'blaze');
 assert.equal(scoreHeatVisual(299).flame,false);assert.equal(scoreHeatVisual(300).flame,true);
 assert.equal(scoreHeatVisual(8000).color,'#ff4140');assert.equal(scoreHeatVisual(9999).whiteHot,false);assert.equal(scoreHeatVisual(12000).whiteHot,true);assert.equal(scoreHeatVisual(12000).color,'#fff8ec');
});
test('0.18.1 heat leaps once, reduces with actual after, and never flashes a recrossed tier or duplicate event',()=>{
 const h=createScoreHeat();h.begin('attack');
 assert.equal(h.apply({eventId:'a',before:0,after:800}).burst,true);
 const leap=h.apply({eventId:'b',before:800,after:5000});assert.deepEqual(leap.crossed,[1000,1500,2000,3000,4000,5000]);assert.equal(leap.burst,true);
 assert.equal(h.apply({eventId:'c',before:5000,after:800}).tier,3);
 assert.equal(h.apply({eventId:'d',before:800,after:5000}).burst,false);
 assert.equal(h.apply({eventId:'d',before:800,after:5000}).duplicate,true);
 assert.equal(h.begin('attack'),false);h.begin('another');assert.equal(h.apply({eventId:'a',before:0,after:800}).burst,true);
});
test('0.18.1 polish sound delegates to the existing bounded voice bus without changing BGM or requiring another context',()=>{
 const audio=new AudioManager(),calls=[];audio.playRune=o=>{calls.push(o);return true;};const before=audio.bgmSnapshot();
 for(const kind of ['success','card'])for(const level of [1,2,3])assert.equal(audio.playPolish({kind,level}),true);
 assert.deepEqual(calls.map(c=>c.rarity),['COMMON','UNCOMMON','RARE','COMMON','UNCOMMON','RARE']);assert.ok(calls.slice(0,3).every(c=>c.kind==='release'));assert.ok(calls.slice(3).every(c=>c.kind==='add'));assert.ok(calls.every(c=>c.sound==='metal'));assert.equal(audio.context,null);assert.deepEqual(audio.bgmSnapshot(),before);
});
