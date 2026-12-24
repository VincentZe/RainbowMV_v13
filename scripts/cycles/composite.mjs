/** Offline, frame-accurate composite. Run from the repo root with Node. */
import {shots,frames,fps} from '../match/ranges.js';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import path from 'node:path';
import {mkdir,rename,writeFile,readFile} from 'node:fs/promises';
import {existsSync,createReadStream,readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {parseArgs} from 'node:util';
import {randomUUID} from 'node:crypto';

const {values:a}=parseArgs({options:{
  times:{type:'string'},first:{type:'string'},last:{type:'string'},name:{type:'string'},
  proof:{type:'boolean'},revision:{type:'boolean'},web:{type:'boolean'},cpu:{type:'boolean'},city:{type:'boolean'},
  png:{type:'boolean'},sport:{type:'string'},replace:{type:'boolean'},list:{type:'string'},
  crf:{type:'string'},fxSource:{type:'string'},delivery:{type:'boolean'},lightlines:{type:'boolean'},storm:{type:'boolean'},
  negative:{type:'boolean'},workers:{type:'string'},breakthrough:{type:'boolean'},clean:{type:'boolean'}
}});
const root=path.resolve(import.meta.dirname,'../..'),out=path.join(root,'out/cycles');
const name=a.name??(a.web?'web':a.proof?'proof':'film');
if(a.breakthrough&&!(a.storm&&a.negative))throw Error('Use --breakthrough with --storm --negative');
if(a.clean&&!(a.storm&&a.negative))throw Error('Use --clean with --storm --negative');
if(a.lightlines&&(!a.png||name!=='lightlines_clean'))throw Error('Lightlines handles require --png --name lightlines_clean');
const capture=a.fxSource?await import('../houdini/capture.mjs'):null;
if(a.storm&&(a.web||a.proof||a.revision||a.delivery||a.fxSource))throw Error('Choose only one plate edition');
const pageDir=path.join(out,'composite',name),movieDir=path.join(out,a.storm?'storm/reels':a.delivery?'delivery/reels':'reels');
// Scope replacements by shot as well as by frame: the paper matte and the
// recycling line are two different plates on the same 23 song frames.
const updates=new Map();
if(a.storm){
  for(const key of ['title','tower','forge','inspection','reactor','arena','optics','compute','storm','discharge',...(a.breakthrough?['ignition']:[])]){
    const dir=path.join(out,'storm/frames',key);
    const {first,last,frames}=JSON.parse(readFileSync(path.join(dir,'job.json'),'utf8'));
    const id=['discharge','storm','ignition'].includes(key)?'reactor':key;
    const shot=shots.find(s=>s.id===id);
    if(first<shot.first||last>shot.last||last-first+1!==frames)throw Error('Bad range for '+key);
    // Last assignment wins: never fall back to the old six feeds on a missing arc frame.
    for(let f=first;f<=last;f++)updates.set(id+'/'+f,dir);
  }
}
const discharge=path.join(out,'storm/frames/discharge');
const useArcs=a.delivery&&existsSync(path.join(out,'storm/logs/discharge-check.json'));
function platePath(t,id,f){
  const replacement=t==='plates'&&updates.get(id+'/'+f);
  if(replacement)return path.join(replacement,digits(f)+'.png');
  if(a.delivery&&t==='plates'&&id==='reactor'){
    // Missing pickups must fail the normal plate check, never mix in old feeds.
    if(useArcs&&f>=3938&&f<=4049)return path.join(discharge,digits(f)+'.png');
    if(f>=4050&&f<=4268)return path.join(out,'delivery/reactor',digits(f)+'.png');
    if(f>=3946&&f<=4004)return path.join(out,'revised/reactor_siphon',digits(f)+'.png');
  }
  return path.join(out,t,id,digits(f)+'.png');
}
const prefix='/rf-cycles/';
const upload='/rf-negative/'+randomUUID()+'/';
const negative=path.join(out,a.clean?'finish/clean/negative':a.breakthrough?'finish/breakthrough/negative':'finish/negative');
const pending=new Set();
function insertAt(f){
  if(!a.storm)return null;
  if(a.breakthrough&&f>=5267&&f<=5334)return 'lightlines/impact/cut';
  return f>=5246&&f<=5337?'lightlines/prism/cut':f>=5635&&f<=5658?'houdini/frames':null;
}
const sets=a.web?[]:shots.filter(x=>x.id!=='city'||a.city);
const digits=f=>String(f).padStart(5,'0');
const key=(id,f)=>id+'/'+digits(f)+'.png';
const file=platePath;
const mkFrame=t=>Math.round(Number(t)*fps);
const framesForFx=capture?.sourceFrames(a.fxSource);
const stills=a.times?.split(',').map(mkFrame)??framesForFx;
if(capture&&stills.some(f=>!framesForFx.includes(f)))throw Error('Time outside chosen FX shot');
if(a.negative){
  if(!a.storm||a.times||a.png)throw Error('Use --negative with --storm and frame ranges');
  await mkdir(negative,{recursive:true});
}
if((a.proof||a.city||a.revision)&&!stills)throw Error('Use --times for non-production tests.');
if(stills?.some(f=>!Number.isInteger(f)||f<0||f>=frames))throw Error('Invalid still time');
const chunks=stills?[[0,0]]:a.list?a.list.split(',').map(pair=>pair.split('-').map(Number)):[[Number(a.first??0),Number(a.last??frames-1)]];
for(const [f,l] of chunks)if(!Number.isInteger(f)||!Number.isInteger(l)||f<0||f>l||l>=frames)throw Error('Invalid frame range');
await mkdir(pageDir,{recursive:true});await mkdir(movieDir,{recursive:true});
const server=await createServer({root,cacheDir:'node_modules/.vite-cycles-grade',logLevel:'error',
  plugins:[{name:'cycles-offline-composite',enforce:'pre',
    configureServer(server){
      if(a.negative)server.middlewares.use(upload,async(req,res)=>{
        const f=Number(req.url.slice(1));
        if(req.method!=='POST'||!pending.has(f)){res.writeHead(400);res.end();return}
        try{
          const chunks=[];
          for await(const block of req)chunks.push(block);
          await storeNegative(f,Buffer.concat(chunks));
          res.writeHead(204);res.end();
        }catch(e){res.writeHead(500);res.end(String(e))}
      });
      server.middlewares.use(prefix,(req,res)=>{
        const url=req.url.slice(1);
        if(!/^(plates|proof|stills|revision-previews)\/[a-z]+\/\d{5}\.png$/.test(url)){res.writeHead(400);res.end();return}
        res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store'});
        const [type,id,leaf]=url.split('/');
        const bytes=createReadStream(platePath(type,id,Number(leaf.slice(0,5))));
        bytes.on('error',()=>res.destroy());bytes.pipe(res);
      })
    },
    transform(code,file){
      const src=file.replaceAll('\\','/').split('/src/')[1];
      if(!src?.endsWith('.ts'))return;
      if(capture)code=capture.install(src,code);
      // Colour loss is editorial. Grain and lens falloff belong to the
      // finishing pass and must not be baked into the reusable negative.
      if(a.negative&&src==='frame.ts'){
        const mark='gradePrint(ctx,t);';
        if(!code.includes(mark))throw Error('Missing film finish boundary');
        code=code.replace(mark,mark+'ctx.restore();return scene.id;');
      }
      // The new 3D titles replace just the first four words. Preserve WHERE.
      if(a.lightlines&&src==='arena/pressure.ts'){
        const guard='if(!enter||exit===1)return;';
        if(!code.includes(guard))throw Error('Missing pressure type guard');
        code=code.replace(guard,'if(!second&&i<4)return;'+guard);
      }
      // The new plates carry their own lasers, VDB and depth-tested strands.
      if((a.delivery||a.storm) && src==='reactor/index.ts' && !a.web){
        const energy='energy(gl,t,r,()=>gl.render(world,cam));';
        if(!code.includes(energy))throw Error('Missing reactor energy hook');
        code=code.replace(energy,'gl.render(world,cam);');
      }
      // Avoid a second blur over plates with an integrated shutter.
      if(['reactor/index.ts','forge/index.ts','sugar/printTower.ts','arena/index.ts','understage.ts'].includes(src)){
        const target=src==='sugar/printTower.ts'?'sugar/towerLens.ts':src;
        code=code.replace(/offlineExposure\s*(?=[?&])/g,'(offlineExposure&&!window.layers?.active('+JSON.stringify(target)+'))');
      }
      if(src==='forge/index.ts'){
        // Actual hot fragments and the two vapour plumes are already present
        // at the final die strike. Keep a small amount of the graphic spray.
        code=code.replace('if(final||k===3||k===6)','if(final&&!window.layers?.active("forge/index.ts")||k===3||k===6)')
          .replace('c.globalAlpha=Math.exp(-11*a)','c.globalAlpha=Math.exp(-11*a)*(final&&window.layers?.active("forge/index.ts")?.26:1)')
          .replace('final?238:74','final&&window.layers?.active("forge/index.ts")?68:final?238:74');
      }
      if(src==='lithography/light.ts'&&!a.web){
        // The captured colours have already gone through AgX. Preserve more
        // of the reflected detail than in the flat-lit WebGL hardware pass.
        code=code.replace('vec3(.28,.235,.38),grade','vec3(.715,.71,.748),grade')
          .replace('rgb*rgb*4.+rgb*.38','rgb*rgb*2.47+rgb*.675')
          .replace('mix(haze,violet,.79)','mix(haze,violet,.29)')
          .replace('12.+aisle*11.','10.+aisle*6.')
          .replace('u.power.value=alive*','u.power.value=alive*window.layers.pulse(t,i)*')
          .replace('u.power.value=level*','u.power.value=level*window.layers.pulse(t,i-1)*');
      }
      if(src==='lithography/stage.ts'&&!a.web){
        code=code.replace('u.power.value=(.76+.31*power)','u.power.value=window.layers.pulse(t,7)*(.76+.31*power)');
      }
      if(shots.some(s=>s.source===src)){
        code=code.replace(/\b(renderer|gl)\.render\((world|t>=transfer\?check\.root:world),/g,
          (_,gl,o)=>'window.layers.film('+JSON.stringify(src)+','+gl+','+o+',');
      }
      const mod=src==='overture.ts'?'machineType.ts':src;
      if(['machineType.ts','forge/index.ts','pressLine.ts','understage.ts'].includes(mod)){
        code=code.replace(/c\.drawImage\(((?:machine\.)?gl|line\.renderer)\.domElement,\s*0,\s*0\)/g,
          (_,gl)=>'window.layers.draw('+JSON.stringify(mod)+',c,'+gl+'.domElement)');
      }
      return code;
    }
  }],server:{host:'127.0.0.1',port:Number(a.sport??5273),hmr:false,watch:null},optimizeDeps:{entries:['index.html','scripts/cycles/layers.js']}});
let browser;
const issues=[];
async function open(){
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  page.on('pageerror',error=>{console.error('App',error);issues.push(error.message)});
  page.on('console',m=>{if(m.type()==='error'){console.log('Console',m.text().slice(0,320));issues.push(m.text())}});
  await page.goto(server.resolvedUrls.local[0]+'?render=1',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__mv?.ready,null,{timeout:120000});
  const api=await page.evaluate(async()=>{
    window.layers=await import('/scripts/cycles/layers.js');
    const gl=document.createElement('canvas').getContext('webgl2');
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL2';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {driver,end:window.__mv.end};
  });
  console.log('Ready',api);
  if(capture)await page.evaluate(async()=>{window.rfCapture=(await import('/scripts/houdini/inputs.js')).capture});
  return page;
}
async function frame(page,f){
  // These are finished full-frame inserts, including both handles of the
  // softer Cycles prism edit. Don't print the web type over them again.
  const insert=insertAt(f);
  if(insert)return readFile(path.join(out,insert,digits(f)+'.png'));
  const inputs=[];
  for(const cut of sets){
    if(f<cut.first||f>cut.last)continue;
    const id=cut.id;
    const type=(a.revision?['revision-previews']:a.proof?['plates','stills','proof']:['plates']).find(t=>existsSync(file(t,id,f)));
    if(!type)throw Error('Missing Cycles frame '+key(id,f));
    inputs.push({id,url:prefix+type+'/'+key(id,f)});
  }
  if(capture){
    await page.evaluate(async({f,inputs})=>window.layers.prepare(f,inputs),{f,inputs});
    const buf=await capture.grab(page,a.fxSource,f,out);
    if(issues.length)throw Error(issues.join('; '));
    return buf;
  }
  if(a.negative){
    pending.add(f);
    try{
      await page.evaluate(async({f,inputs,upload})=>{
        await window.layers.prepare(f,inputs);
        await window.__mv.draw(f/30);
        window.layers.done();
        const body=await new Promise(r=>document.getElementById('c').toBlob(r,'image/png'));
        if(!body)throw Error('Canvas failed at '+f);
        const r=await fetch(upload+f,{method:'POST',body});
        if(!r.ok)throw Error(await r.text());
      },{f,inputs,upload});
      if(issues.length)throw Error(issues.join('; '));
    }finally{pending.delete(f)}
    return;
  }
  const uri=await page.evaluate(async({f,inputs,fmt})=>{
    await window.layers.prepare(f,inputs);
    const url=await window.__mv.frame(f/30,fmt,.985);
    window.layers.done();
    if(!url.startsWith('data:image/'))throw Error('Canvas failed at '+f);
    return url.slice(url.indexOf(',')+1);
  },{f,inputs,fmt:a.png||a.storm||!stills?'image/png':'image/jpeg'});
  if(issues.length)throw Error(issues.join('; '));
  return Buffer.from(uri,'base64');
}
const negPath=f=>path.join(negative,digits(f)+'.png');
async function storeNegative(f,buf){
  if(buf.toString('ascii',1,4)!=='PNG'||buf.readUInt32BE(16)!==1920||buf.readUInt32BE(20)!==1080||
     buf.toString('ascii',buf.length-8,buf.length-4)!=='IEND')throw Error('Bad composite '+f);
  const file=negPath(f);
  await writeFile(file+'.part',buf);
  await rename(file+'.part',file);
}
async function negatives(){
  const jobs=[];
  for(const [start,last] of chunks){
    for(let i=start;i<=last;i+=300)jobs.push([i,Math.min(i+299,last)]);
  }
  async function work(){
    while(jobs.length){
      const [start,last]=jobs.shift();
      let page;
      try{
        for(let f=start;f<=last;f++){
          if(!a.replace&&existsSync(negPath(f)))continue;
          if(!insertAt(f))page??=await open();
          const buf=await frame(page,f);
          if(buf)await storeNegative(f,buf);
          if(f%50===0||f===last)console.log('NEGATIVE',start,last,f);
        }
      }finally{await page?.close()}
    }
  }
  await Promise.all(Array.from({length:Math.min(4,Math.max(1,Number(a.workers??2)))},work));
}
async function reel(page,first,last){
  const dest=path.join(movieDir,digits(first)+'-'+digits(last)+(a.web?'-web':'')+'.mp4');
  if(!a.replace&&existsSync(dest)){console.log('Reusing',dest);return}
  const tmp=dest+'.part.mp4';
  const ff=spawn('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y','-f','image2pipe',
    '-framerate',String(fps),'-vcodec','png','-i','pipe:0','-an',
    '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p',
    '-c:v','libx264','-preset','medium','-threads','8','-crf',a.crf??'14','-pix_fmt','yuv420p',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',
    '-x264-params','keyint=60:min-keyint=15:scenecut=35','-movflags','+faststart',tmp],
    {windowsHide:true,stdio:['pipe','ignore','inherit']});
  const status=once(ff,'close');
  let at=Date.now();
  try{
    for(let f=first;f<=last;f++){
      const buf=await frame(page,f);
      if(!ff.stdin.write(buf))await once(ff.stdin,'drain');
      if((f-first)%30===0||f===last){
        console.log('COMPOSITE',first,last,f,'elapsed',((Date.now()-at)/1000).toFixed(1));
      }
    }
    ff.stdin.end();
    const [code]=await status;
    if(code!==0)throw Error('Encoder failed '+code);
    await rename(tmp,dest);
    console.log('WROTE',dest);
  }catch(error){ff.stdin.destroy();ff.kill();throw error}
}
try{
  await server.listen();
  browser=await chromium.launch({channel:'msedge',headless:true,args:[
    '--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding',
    ...(a.cpu?['--use-angle=swiftshader','--disable-gpu-compositing']:['--enable-gpu','--ignore-gpu-blocklist'])]});
  if(a.negative){
    await negatives();
  }else if(stills){
    const page=await open();
    for(const f of stills){
      const data=await frame(page,f);
      if(!capture)await writeFile(path.join(pageDir,digits(f)+(a.png||a.storm?'.png':'.jpg')),data);
      console.log('PROOF',f,(f/fps).toFixed(3),data.length);
    }
    await page.close();
  }else{
    for(const [f,l] of chunks){
      const page=await open();
      try{await reel(page,f,l)}finally{await page.close()}
    }
  }
}finally{await browser?.close();await server.close()}
