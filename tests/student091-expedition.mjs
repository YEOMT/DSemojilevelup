// node tests/student091-expedition.mjs [--browser] (Vite at SB_BASE_URL for Chromium)
// A line contains the choices leading up to one win. x = exchange, p = prepare,
// @ = use, + = place without submitting, =power/hpLoss = receipt, never an input.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {playRoute} from './helpers/student091-route.js';

const inputs=[
 ['classroom-first','you sees a young student =166/77; 0; i make dogs very young =100/100; they small =32/32'],
 ['school-wednesday',readFileSync(new URL('./fixtures/classroom091-route.txt',import.meta.url),'utf8')]
];
// Preserve the exact #80 regression without requiring a second checkout.
// This anonymous save was made by 604eaa0 immediately after SKIP_TUTORIAL.
const opening=JSON.parse(readFileSync(new URL('./fixtures/opening091.json',import.meta.url),'utf8'));
async function replay(){
 // The recorded actions require the old reward stream. Load with --resume-091
 // to start via archived #80 and make every attack under today's grading.
 const resume=process.argv.includes('--resume-091');
 if(!process.argv.includes('--browser')){
  const origin=resume?(await import('../.local-validation/beta092/base80/src/game/runController.js')).RunController:undefined;
  return inputs.map((args,i)=>playRoute(...args,{origin,opening:!resume&&i===1?opening:null}));
 }
 const {chromium}=await import('@playwright/test');
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage();
  await page.goto(process.env.SB_BASE_URL??'http://127.0.0.1:5187/');
  return await page.evaluate(async ({paths,resume,opening})=>{
   const {playRoute}=await import('/tests/helpers/student091-route.js');
   const origin=resume?(await import('/.local-validation/beta092/base80/src/game/runController.js')).RunController:undefined;
   return paths.map((args,i)=>playRoute(...args,{origin,opening:!resume&&i===1?opening:null}));
  },{paths:inputs,resume,opening});
 }finally{await browser.close();}
}

// The beta 092 boss offers a rune in slot three. Take it and polish
// the existing base card in the shop, then enter the harbour.
const fresh=playRoute(inputs[1][0],inputs[1][1].split(/\r?\n/).slice(0,3).join('\n')+
 '; 3; POLISH be; REMOVE a; 0; p');
assert.equal(fresh.settlements,3);
assert.equal(fresh.commands.ENTER_STAGE,1);
assert.equal(fresh.commands.SHOP_SERVICE,2);
assert.equal(fresh.commands.PREPARE,1);
const [partial,full]=await replay();
assert.deepEqual(partial.attacks.map(a=>[a.grade,a.issues.length,a.losses]),
 [['MINOR',1,1],['FULL',0,0],['LOCAL',1,1]]);
const {commands,attacks,status,settlements}=full;
assert.equal(status,'CONTENT_COMPLETE');
assert.equal(settlements,50);
assert.equal(commands.NEW_RUN,1);
assert.equal(commands.SUBMIT,81);
assert.equal(commands.SUBMIT,commands.FINISH_PRESENTATION);
assert.equal(commands.USE_OPERATION,commands.FINISH_OPERATION);
assert.equal(commands.LEAVE_SHOP,6);
assert.deepEqual(attacks.filter(a=>a.killed).map(a=>a.n),Array.from({length:50},(_,i)=>i+1));
for(const a of attacks){
 assert.equal(a.grade,'FULL');
 assert.deepEqual(a.issues,a.events.includes('PUNCTUATION.COMMA')?['COMMA_MISSING']:[]);
 assert.equal(a.losses,a.issues.length);
 assert.equal(a.killed,a.hp===a.damage);
 assert.ok(a.damage<=a.hp&&a.damage<=a.power);
 const expected=a.runes.filter(id=>id==='rune.perfectSentence'||
  (id==='rune.past'&&a.events.includes('TIME.PAST'))||
  (['rune.svc','rune.svo'].includes(id)&&a.events.includes('FRAME.'+id.slice(5).toUpperCase())));
 assert.deepEqual(a.combo,expected,'Battle '+a.n);
}
const battle=n=>attacks.filter(a=>a.n===n);
assert.deepEqual(battle(7)[0].effects,['boss.svooVeil.release']);
assert.deepEqual(battle(12).map(a=>a.damage),[260,260,260]);
assert.deepEqual(battle(17)[0].effects,['boss.skyShield.release']);
assert.equal(battle(22)[1].sealed,1);
assert.deepEqual(battle(27).map(a=>a.damage),[1599,1]);
assert.deepEqual(battle(32)[0].effects,['boss.emberScale.release']);
assert.deepEqual(battle(37)[0].effects,['boss.dualRelativeSeal']);
assert.equal(battle(42)[0].damage,3000);
assert.deepEqual(battle(43)[0].issues,['COMMA_MISSING']);
assert.ok(battle(47)[0].events.includes('CLAUSE.PARTICIPIAL.ACTIVE'));
assert.ok(battle(47)[1].events.includes('CORRIDOR.UNREAL_PRESENT'));
assert.deepEqual(battle(47).map(a=>a.damage),[1608,3362,30]);
const [first,second]=battle(48);
assert.deepEqual(battle(48).map(a=>a.effects),[['boss.surface'],['boss.surface']]);
assert.equal(first.hp,5000);
assert.equal(first.turns-second.turns,4);
assert.equal(second.hp,first.hp-first.damage+4*400);
assert.deepEqual(battle(49)[0].effects,['boss.deep.release']);
assert.ok(battle(49)[0].combo.includes('rune.svc'));
assert.deepEqual(battle(50).map(a=>a.damage),[9301,699]);
console.log({status,settlements,commands,triggers:attacks.flatMap(a=>a.combo).length});
