import {shots} from '../match/ranges.js';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import path from 'node:path';
import {createWriteStream} from 'node:fs';
import {mkdir,rename} from 'node:fs/promises';
import {createGzip} from 'node:zlib';
import {pipeline} from 'node:stream/promises';
const root=path.resolve(import.meta.dirname,'../..'),out=path.resolve(root,process.env.RF_CAPTURE_DIR||'out/cycles/capture');
const args=process.argv.slice(2);
const cuts=args.length?args.map(id=>shots.find(s=>s.id===id)):shots;
if(cuts.some(s=>!s))throw Error('Unknown scene. Choose '+shots.map(s=>s.id));
await mkdir(out,{recursive:true});
const server=await createServer({root,cacheDir:'node_modules/.vite-cycles',logLevel:'error',
 plugins:[{name:'capture-source',enforce:'pre',transform(code,file){
    const name=file.replaceAll('\\','/').split('/src/')[1];
    if(!name?.endsWith('.ts')||!code.includes('.render('))return;
    return code.replace(/\b(?:renderer|gl)\.render\(([^,]+),/g,(s,obj)=>
      'window.recordPass('+JSON.stringify(name)+','+JSON.stringify(obj.trim())+','+obj+',');
 }}],server:{watch:null,host:'127.0.0.1',port:5271,hmr:false},optimizeDeps:{entries:['index.html','scripts/cycles/capture.js']}});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
  for(const cut of cuts){
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    page.on('pageerror',error=>console.error('App',error));
    try{
      await page.goto(server.resolvedUrls.local[0]+'?render=1',{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.__mv?.ready,null,{timeout:120000});
      console.log('CAPTURE',cut.id,cut.first,cut.count);
      const {size,summary}=await page.evaluate(async cut=>{
        window.exe=await import('/scripts/cycles/capture.js');
        return window.exe.sample(cut);
      },cut);
      console.log('SIZE',cut.id,size,summary);
      const file=path.join(out,cut.id+'.json.gz');
      async function* stream(){
        for(let offset=0;offset<size;offset+=3145728)
          yield Buffer.from(await page.evaluate(i=>window.exe.chunk(i),offset),'base64');
      }
      await pipeline(stream(),createGzip({level:3}),createWriteStream(file+'.tmp'));
      await rename(file+'.tmp',file);
      console.log('DONE',cut.id);
    }catch(e){console.error('FAIL',cut.id,e.message);process.exitCode=1}
    finally{await page.close()}
  }
}finally{await browser?.close();await server.close()}
