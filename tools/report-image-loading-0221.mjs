// Summarize local traces without URLs, user identifiers or save data.
import fs from 'node:fs';
import {chromium} from 'playwright';
const dir=process.env.SB_TRACE_DIR||'.local-validation/v0221';
const out=process.env.SB_REPORT_DIR||'docs/review/v0.22.1';
fs.mkdirSync(out,{recursive:true});
const read=file=>fs.readFileSync(dir+'/'+file,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const rows=read('pairs.ndjson').sort((a,b)=>a.id.localeCompare(b.id));
const groups=['1280','1366','390','320','844','slow'];
const measures={
 lobby:r=>r.lobby,entry:r=>r.entry-r['start-run'],battle:r=>r.idle-r['start-battle'],
 controls:r=>r.control-r['start-battle'],attack:r=>r.hit-r['attack-submit'],impact:r=>r.hit-r.impact,
 reward:r=>r.next-r.choose,region:r=>r.region-r.advance,surface:r=>r.boss48-r.start48,
 deepPreview:r=>r.ready49-r.preview49,deep:r=>r.boss49-r.start49,
 universalPreview:r=>r.ready50-r.preview50,universal:r=>r.boss50-r.start50,
 bytes:r=>r.images.reduce((s,img)=>s+img[4],0),
 duplicate:r=>{const paths=r.images.filter(a=>a[4]>300).map(a=>a[0]);return paths.length-new Set(paths).size;},
 early:r=>r.images.filter(([file,at])=>file.startsWith('stages/')&&(
  (at<r['start-run']-1&&!file.endsWith('stage-01/entry.png'))||
  (at<r.reward-1&&file.includes('/02_'))||
  (at<r.preview49-1&&file.includes('/49_'))||
  (at<r.preview50-1&&file.includes('/50_'))||
  /stage-0[4-9]|stage-10/.test(file))).length,
};
const data=['sample,'+Object.keys(measures).join(',')];
for(const r of rows){
 for(const [name,calc] of Object.entries(measures)){
  const value=calc(r);
  if(!Number.isFinite(value))throw Error(r.id+' '+name);
 }
 data.push([r.id,...Object.values(measures).map(calc=>calc(r))].join(','));
}
const save=(name,s)=>fs.writeFileSync(out+'/'+name,s.trimEnd()+'\n');
save('samples.csv',data.join('\n'));
save('observations.ndjson',rows.map(r=>JSON.stringify(r)).join('\n'));
const table=['sample,measure,count,p50,p95,max,variance'];
const summary=[];
for(const screen of groups)for(const visit of [0,1]){
 const label=screen+'-'+(visit?'warm':'cold'),sets=[];
 for(const build of [0,1]){
  const subset=rows.filter(r=>r.id.startsWith(screen+'-')&&r.build===build&&r.visit===visit);
  if(!subset.length)continue;
  const stats={};sets.push(stats);
  for(const [name,calc] of Object.entries(measures)){
   const values=subset.map(calc).sort((a,b)=>a-b),n=values.length;
   const mean=values.reduce((s,v)=>s+v,0)/n;
   const p50=(values[Math.floor(n/2)]+values[Math.floor((n-1)/2)])/2;
   stats[name]=p50;
   table.push([label+'-'+build,name,n,p50,values[Math.ceil(.95*n)-1],values.at(-1),
     (values.reduce((s,v)=>s+(v-mean)**2,0)/n).toFixed(2)].join(','));
  }
 }
 if(sets.length===2){
  const [a,b]=sets;
  const pair=k=>a[k]+'→'+b[k];
  summary.push('| '+label+' | '+['lobby','entry','battle','controls','attack','impact','reward','region','deep','universal'].map(pair).join(' | ')+' |');
 }
}
save('statistics.csv',table.join('\n'));
save('README.md',`# 이미지 전환 측정 자료

각 행은 v0.22.0 → v0.22.1 중앙값(ms)이다. slow는 390×690에서 PNG 응답 시작에 420ms를 추가했다. cold는 새 브라우저 컨텍스트의 첫 탭, warm은 같은 컨텍스트의 두 번째 탭이다.

| 폭·방문 | 로비 | 입장 | 전투 | 공격 버튼 DOM | 공격→피격 | 타격→그림 | 보상 | 지역 | 49전 | 50전 |
|---|---|---|---|---|---|---|---|---|---|---|
${summary.join('\n')}

- [모든 표본](samples.csv) · [p50, p95, 최댓값과 분산](statistics.csv) · [리소스와 표시 시점](observations.ndjson)
- 표본 ID는 화면 폭 또는 slow, 실행 순서(0~4), 버전(0은 기준판, 1은 변경판), 방문(0은 첫 방문, 1은 재방문)이다. 통계 행은 폭·방문·버전으로 묶었다. p95는 올림 순위, 분산은 표본 묶음 안의 평균 제곱 편차다. 5회에서 p95는 관찰 최댓값과 같다.
- 원자료의 images 배열은 파일, 시작, 요청 시작, 응답 끝, transferSize, encodedBodySize 순이다. decodes 배열은 파일, decode 시작, 대기 시간 순이다. 시간 원점은 해당 탭의 탐색 시작이고 단위는 ms다. 하나의 파일을 두 요소가 동시에 디코딩할 수 있어 대기 시간을 합산하지 않는다.
- lobby는 탐색 시작부터 로비 배경 준비, entry는 원정 시작부터 입장 배경, battle과 controls는 첫 전투 시작부터 배경과 기본 자세가 모두 보인 프레임 및 공격 버튼이 생긴 프레임까지다. 버튼 DOM은 활성화나 탭 성공을 뜻하지 않는다.
- attack은 실제 첫 공격 클릭에서 피격 이미지가 보인 프레임까지다. impact는 피격 자세가 지정된 프레임부터 해당 이미지가 보인 프레임까지다. 화면에 픽셀이 출력되는 물리 시점은 측정하지 않았다.
- reward는 지정 보상을 건너뛴 뒤 두 번째 몬스터가 파노라마에 보일 때까지, region은 2지역 완료 화면의 진행 버튼에서 3지역 입장 그림까지다. surface는 48전 최초 표시다. deepPreview와 universalPreview는 49·50전 파노라마 진입, deep과 universal은 그 다음 실제 전투 렌더 시작부터 배경과 기본 자세가 보일 때까지다.
- bytes는 로비부터 50전 기본 자세 표시까지 수집된 PNG의 전송 바이트 합이다. duplicate는 같은 탭에서 본문을 다시 받은 횟수다. 캐시 재검증(300B)과 로컬 캐시(0B)를 구별했다. early는 로비에서 첫 입장 이외의 지역 그림, 보상 전 두 번째 몬스터, 각 최종전 준비 전 해당 페이즈, 경로 밖 지역 그림의 요청 수다.
`);
console.log(rows.length,summary.join('\n'),['duplicate','early'].map(k=>[k,rows.reduce((s,r)=>s+measures[k](r),0)]));

// Render a request waterfall from real Resource Timing entries, to the same time scale.
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1280,height:740}});
 const sample=rows.filter(r=>r.width===1280&&r.i===0&&!r.visit);
 if(sample.length!==2)throw Error('Need a pair of cold PC traces');
 const max=Math.max(...sample.map(r=>r.idle))+500;
 const pct=time=>(100*time/max).toFixed(2)+'%';
 const chart=r=>{
  const bars=r.images.slice(0,5).map(([file,start,request,end,bytes])=>{
   const name=file.split('/').at(-1);
   const decode=r.decodes.find(d=>d[0]===file);
   return '<div class="track"><span>'+name+'</span><div class="axis"><i style="left:'+pct(start)+';width:'+pct(end-start)+'"></i>'+
    (decode?'<b style="left:'+pct(decode[1])+';width:'+pct(decode[2])+'"></b>':'')+
    '<u style="left:'+pct(r['start-run'])+'"></u><u style="left:'+pct(r['start-battle'])+'"></u></div><small>'+Math.round(bytes/1024)+' KiB</small></div>';
  });
  return '<h2>0.22.'+r.build+' <em>Entry click '+r['start-run']+' ms · Battle click '+r['start-battle']+' ms · Both visible '+r.idle+' ms</em></h2>'+bars.join('');
 };
 await page.setContent('<style>body{padding:18px 36px;background:#f6f9fb;color:#19364a;font:18px Arial}h1{font-size:27px}h2{border-top:1px solid #b4c7d8;padding-top:15px;font-size:21px}em{font-weight:400;color:#416377;font-size:17px;margin-left:20px}.track{display:grid;grid-template-columns:180px auto 112px;height:39px;align-items:center}.axis{background:#e0ebf1;position:relative;height:27px}small{text-align:right}i,b,u{position:absolute;top:3px;height:10px;background:#117996;min-width:2px}b{background:#d38622;top:15px;height:7px}u{height:39px;width:1px;background:#a33e53;top:-6px}</style><h1>First five images · 1280 × 720 · cold visit 1 · 0–'+max+' ms</h1><p>Teal = resource time &nbsp; / &nbsp; Ochre = decode wait &nbsp; / &nbsp; Red = click &nbsp; / &nbsp; Chromium, local Vite</p>'+sample.map(chart).join(''));
 await page.screenshot({path:out+'/waterfall.png'});
}finally{await browser.close();}
