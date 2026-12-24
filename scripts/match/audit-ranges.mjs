// Instrument only this local Vite instance. Skip GPU rasterization, but run
// the original edit and transitions. Sub-frame shutter passes count once.
import path from 'node:path';
import {mkdir, writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fps, end, frames, shots, tests, plans, csv, summarize} from './ranges.js';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';

const root=path.resolve(import.meta.dirname,'../..'),dir=path.join(root,'out/match/ranges');
await mkdir(dir,{recursive:true});
const server=await createServer({root,cacheDir:'node_modules/.vite-ranges',logLevel:'error',
  plugins:[{name:'scene-call-audit',enforce:'pre',transform(code,file){
    const name=file.replaceAll('\\','/').split('/src/')[1];
    if(!name || !name.endsWith('.ts') || !code.includes('.render('))return;
    const patch=code.replace(/\b(?:renderer|gl)\.render\(/g, 'window.recordPass('+JSON.stringify(name)+',');
    return patch;
  }}],server:{host:'127.0.0.1',port:5268,hmr:false}, optimizeDeps:{entries:['index.html']}});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  page.on('pageerror',e=>console.error('MV',e));
  await page.goto(server.resolvedUrls.local[0]+'?render=1');
  await page.waitForFunction(()=>window.__mv?.ready,null,{timeout:60000});
  const meta=await page.evaluate(()=>{
    const fps=30,frames=Math.round(window.__mv.end*fps);
    const c=document.getElementById('c');
    c.width=16;c.height=9;
    window.recordPass=(name,world,camera)=>{
      camera.updateMatrixWorld();
      window.passes.add(name);
    };
    return {fps,frames,duration:window.__mv.end,scenes:window.__mv.scenes};
  });
  const ranges={};
  for(let from=0;from<meta.frames;from+=300){
    const chunk=await page.evaluate(({from,frames,fps})=>{
      const output=[];
      for(let f=from;f<Math.min(from+300,frames);f++){
        window.passes=new Set();
        try{window.__mv.draw(f/fps);}catch(e){throw Error(f+' '+e.stack);}
        output.push([...window.passes]);
      }
      return output;
    },{from,...meta});
    chunk.forEach((passes,i)=>passes.forEach(name=>{
      const list=ranges[name]??=[],frame=from+i;
      if(list.at(-1)?.[1]===frame)list.at(-1)[1]++;else list.push([frame,frame+1]);
    }));
    if(from%1500===0) console.log('Checked',Math.min(meta.frames,from+300),'/',meta.frames);
  }
  assert.equal(meta.duration,end);
  assert.equal(meta.fps,fps);
  assert.equal(meta.frames,frames);
  for(const source of new Set(shots.map(s=>s.source))){
    const expected=shots.filter(s=>s.source===source).map(s=>[s.first,s.last+1]);
    assert.deepEqual(ranges[source],expected,'Review cut points in ranges.js for '+source);
  }
  const totals=Object.fromEntries(Object.entries(plans).map(([name,list])=>[name,summarize(list)]));
  console.table(totals,['unique','seconds','plates','extra']);
  const report={fps,end,frames,frameBase:0,lastInclusive:true,totals,shots,tests,webGLCallsEndExclusive:ranges};
  await writeFile(path.join(dir,'ranges.json'),JSON.stringify(report,null,2));
  await writeFile(path.join(dir,'cycles.csv'),csv(shots));
  if(process.argv.includes('--thumbs')){
    // Reload the unmodified app in a separate server, with real WebGL drawing.
    await page.close();
    const live=await createServer({root,cacheDir:'node_modules/.vite-range-stills',logLevel:'error',
      server:{host:'127.0.0.1',port:5269,hmr:false},optimizeDeps:{entries:['index.html']}});
    try{
      await live.listen();
      const view=await browser.newPage({viewport:{width:1920,height:1080}});
      await view.goto(live.resolvedUrls.local[0]+'?render=1');
      await view.waitForFunction(()=>window.__mv?.ready,null,{timeout:60000});
      for(const shot of shots){
        const data=await view.evaluate(t=>{
          window.__mv.draw(t);
          const small=document.createElement('canvas');small.width=288;small.height=162;
          const c=small.getContext('2d'); c.imageSmoothingQuality='high';
          c.drawImage(document.getElementById('c'),0,0,small.width,small.height);
          return small.toDataURL('image/jpeg',.91).split(',')[1];
        },shot.still);
        await writeFile(path.join(dir,shot.id+'.jpg'),Buffer.from(data,'base64'));
        console.log('Web thumbnail',shot.id);
      }
    }finally{await live.close();}
  }
}finally{await browser?.close();await server.close();}
