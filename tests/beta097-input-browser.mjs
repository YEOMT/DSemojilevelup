// Assigned UI scenes. Gestures use real Playwright inputs unless explicitly
// tagged as simulated interruption events. No production connection or profile.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {boot,settle,base} from './helpers/battle024.js';
import {mountInputScene,checkInput} from './helpers/input097.js';

const out=process.env.BETA097_INPUT_DIR??'.local-validation/tap097';
await mkdir(out,{recursive:true});
const dimensions=[[320,568],[360,800],[390,844],[667,375],[844,390],[768,1024],[1024,768],[1366,768],[1920,1080]];
assert(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));

for(const engine of [chromium,webkit]){
 if(process.env.BETA097_ENGINE&&process.env.BETA097_ENGINE!==engine.name())continue;
 const browser=await engine.launch();
 const rows=[],errors=[];
 const file=out+'/input-'+engine.name()+'.json';
 try{
  for(const touch of [true,false]){
   const viewports=dimensions.filter(([w])=>touch===(w<1366)&&(!process.env.BETA097_WIDTHS||process.env.BETA097_WIDTHS.split(',').includes(String(w))));
   if(!viewports.length)continue;
   const p=await browser.newPage({hasTouch:touch,isMobile:touch,viewport:{width:viewports[0][0],height:viewports[0][1]},serviceWorkers:'block'});
   p.setDefaultNavigationTimeout(180000);
   await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
   await p.routeWebSocket('**/*',()=>{});
   p.on('pageerror',e=>errors.push(e.message));
   await boot(p);
   await p.evaluate(mountInputScene);
   for(const [width,height] of viewports){
    try{
     await p.setViewportSize({width,height});
     await settle(p);
     const row=await checkInput(p,touch,width);
     rows.push(row);
     assert.deepEqual(errors,[]);
     console.log(engine.name(),width,'PASS');
    }catch(e){
     console.error(engine.name(),width,errors,await p.evaluate(()=>q.read()));
     await p.screenshot({path:out+'/input-'+engine.name()+'-'+width+'-failure.png'});
     throw e;
    }
   }
   await p.close();
  }
 }finally{
  await writeFile(file,JSON.stringify({browser:browser.version(),rows,errors},null,2));
  await browser.close();
 }
}
