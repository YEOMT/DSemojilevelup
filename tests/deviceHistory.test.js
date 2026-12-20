import test from 'node:test';
import assert from 'node:assert/strict';
import {APP_VERSION} from '../src/appVersion.js';
import {HallOfFameService} from '../src/services/hallOfFame.js';
import {deviceClearBoard,MemoryLeaderboardRepository} from '../src/services/clearLeaderboard.js';
import {clear,defeat} from './helpers/device0242.js';
const profile={playerId:'one',displayName:'여행자'};
test('device history keeps weaker results, preserves unknown versions, ignores repeats, QA and other players',async()=>{
  const hall=new HallOfFameService();
  await hall.setParticipation('one',false);
  await hall.capture(defeat('past',11,'0.12.1'),profile,{restored:true});
  await hall.capture(defeat('new',9),profile);
  await hall.capture(defeat('new',9),profile,{restored:true});
  await hall.capture(defeat('again',9),profile);
  await hall.capture(defeat('other',20),{...profile,playerId:'two'});
  await hall.capture({...defeat('excluded',12),config:{practice:true}},profile);
  const records=await hall.listDeviceRuns('one');
  assert.equal(records.length,3);
  assert.equal(records.at(-1).runId,'past');
  assert.equal(records.at(-1).appVersion,null);
  assert.equal((await hall.getDeviceBest('one')).runId,'past');
  assert.equal(records.find(x=>x.runId==='new').appVersion,APP_VERSION);
  assert.equal(Object.keys(hall.memory.pending).length,0);
  assert.ok(Object.values(hall.memory.best).every(r=>!('appVersion' in r)));
});
test('all rulesets share a single top 20, with version of the selected result and personal best outside top 20',async()=>{
  const repo=new MemoryLeaderboardRepository();
  await repo.upsertClear(clear('old','one',100,'0.12.1'),{restored:true});
  await repo.upsertClear(clear('tie','one',100));
  await repo.upsertClear(clear('new','two',120));
  const board=await repo.deviceBoard('one');
  assert.equal(board.entries.length,2);
  assert.equal(board.entries[0].appVersion,APP_VERSION);
  assert.equal(board.own.record.runId,'old');
  assert.equal(board.own.appVersion,null);
  assert.equal(deviceClearBoard([],null).own,null);
  for(let i=0;i<25;i++)await repo.upsertClear(clear('run'+i,'player'+i,250+i));
  const full=await repo.deviceBoard('one');
  assert.equal(full.entries.length,20);
  assert.equal(full.own.record.runId,'old');
});

test('excluded modes do not enter personal history or the public queue',async()=>{
  const service=new HallOfFameService();
  for(const mode of ['debug','test','practice','qaFixture','sandbox']){
    await service.capture({...defeat(mode,12),config:{[mode]:true}},profile);
  }
  await service.capture({...defeat('lesson',5),tutorialSession:{active:true}},profile);
  assert.deepEqual(await service.listDeviceRuns('one'),[]);
  assert.deepEqual(service.memory.pending,{});
});
test('failed storage keeps one session copy and retries with original metadata only',async()=>{
  let state={schemaVersion:1,best:{},statuses:{},pending:{}},row;
  const service=new HallOfFameService({store:{available:true,getHallState:async()=>state,
    async updateHallState(reduce,{deviceRun}){if(!row){row=deviceRun;throw Error('quota');}
      assert.deepEqual(deviceRun,row);state=reduce(state);return state;}}});
  const run=defeat('quota',17);
  await assert.rejects(service.capture(run,profile),/quota/);
  assert.equal((await service.getDeviceBest('one')).appVersion,APP_VERSION);
  await service.capture(run,profile,{restored:true});
  assert.equal(service.deviceRuns.size,0);
  assert.equal(row.appVersion,APP_VERSION);
  assert.deepEqual(state.pending,{});
});
