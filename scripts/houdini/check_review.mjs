import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
const root='out/cycles/houdini/';
const {shots}=JSON.parse(readFileSync(root+'review/clips.json','utf8').replace(/^\uFEFF/,''));
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const problems=[];
page.on('pageerror',e=>problems.push(e.message));
page.on('response',r=>{if(r.status()>=400)problems.push(r.status()+' '+r.url())});
const ready=f=>page.waitForFunction(f=>document.querySelector('#status').hidden&&!document.querySelector('video').seeking
    &&Number(document.querySelector('#timeline').value)===f,f,{timeout:12000});
const pixels=()=>page.evaluate(()=>{
  const c=document.querySelector('canvas'),t=document.createElement('canvas');
  t.width=96;t.height=54;
  const ctx=t.getContext('2d');ctx.drawImage(c,0,0,96,54);
  const p=ctx.getImageData(0,0,96,54).data;
  let checksum=0;
  for(let i=0;i<p.length;i+=4)checksum+=p[i]*2+p[i+1]*3+p[i+2];
  return checksum;
});
try{
  await page.goto('http://127.0.0.1:5173/scripts/houdini/index.html',{waitUntil:'domcontentloaded'});
  for(const [id,shot] of Object.entries(shots)){
    if(id!=='vortex')await page.locator('[data-id='+id+']').click();
    await ready(shot.hero);
    await page.keyboard.press('b');
    const b=await pixels();
    await page.keyboard.press('a');
    const a=await pixels();
    assert(a>100000&&b>100000&&b!==a);
    await page.keyboard.press('c');
    const ab=await pixels();
    assert(ab!==b&&ab!==a);
    console.log('SHOT',id,a,b,ab);
    for(const key of ['ArrowRight','ArrowLeft']){
      await page.keyboard.press(key);
      await ready(shot.hero+Number(key==='ArrowRight'));
    }
    if(id==='vortex')await page.screenshot({path:root+'test/review.jpg',quality:90});
    await page.locator('#rate').selectOption('.5');
    await page.locator('#restart').click();
    await page.waitForFunction(lo=>Number(document.querySelector('#timeline').value)>lo+3&&Number(document.querySelector('#timeline').value)<lo+22&&!document.querySelector('video').paused,shot.lo);
    await page.keyboard.press('Space');
    assert(await page.locator('video').evaluate(v=>v.paused&&v.playbackRate===.5));
    const path=await page.locator('#file').getAttribute('href');
    assert((await page.request.head('http://127.0.0.1:5173'+path)).ok());
  }
  for(const [width,height] of [[1440,900],[1366,768],[1920,1080]]){
    await page.setViewportSize({width,height});
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+5));
  }
  await page.goto('http://127.0.0.1:5173/scripts/houdini/?t=137&mode=ab',{waitUntil:'domcontentloaded'});
  await ready(4110);
  assert.deepEqual(problems,[]);
  console.log('PASS direct time, seek, mode, rate, playback, viewport, download');
}catch(e){
  console.error(e,problems,await page.locator('body').innerText().catch(()=>''));process.exitCode=1;
}finally{await browser.close()}
