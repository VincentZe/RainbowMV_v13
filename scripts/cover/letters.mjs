// Isolate the actual opening lettering without changing the animation entry point.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
const root = path.resolve(import.meta.dirname,'../..');
const out = path.join(root,'out/cover');
await mkdir(out,{recursive:true});
const server = await createServer({root,cacheDir:'node_modules/.vite-cover',logLevel:'error',
  plugins:[{name:'letterpress', enforce:'pre', transform(code,file){
    if(file.endsWith('/src/arena/pressure.ts'))return code+'\nexport {T};';
    if(file.endsWith('/src/arena/abrasion.ts'))return code+'\nexport {spray};';
    if(file.endsWith('/src/overture.ts'))return code+'\nexport {rainbow as lettering};';
  }}],server:{host:'127.0.0.1',watch:null,port:5329,hmr:false}});
let browser;
try{
  await server.listen();
  browser = await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]+'?render=1');
  await page.waitForFunction(()=>window.__mv?.ready);
  const encoded = await page.evaluate(async()=>{
    const {lettering}=await import('/src/overture.ts');
    await document.fonts.ready;
    const c=document.createElement('canvas');
    c.width=5760;c.height=1800;
    const g=c.getContext('2d');
    g.scale(3,3);
    lettering(g,16.5);
    return c.toDataURL().split(',')[1];
  });
  await writeFile(path.join(out,'Overture.png'),Buffer.from(encoded,'base64'));
  if(process.argv.includes('--pair')){
    const plates=await page.evaluate(async()=>{
      const {T,pressure}=await import('/src/arena/pressure.ts');
      const {spray}=await import('/src/arena/abrasion.ts');
      const {railAt}=await import('/src/arena/ribbon.ts');
      const {beamMotion}=await import('/src/arena/beam.ts');
      const {rhythm}=await import('/src/rhythm.ts');
      const gl=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      const t=5474/30,beat=rhythm(t),{travel,focus,flare}=beamMotion(t);
      const eye=new T.PerspectiveCamera(72-1.64*beat.kick,16/9,.047,155);
      const frame=railAt(t,540*eye.projectionMatrix.elements[5],travel,focus,flare,beat.kick);
      const root=new T.Group();
      const type=pressure(root)(frame,beat);
      const ink=root.children.find(m=>m.material.uniforms.lip.value===1);
      if(!ink||type.contacts.filter(c=>c.lip===1).length!==1)throw Error('Check chorus timing');
      root.children.forEach(m=>m.visible=m===ink);
      // Leave off the camera roll so the lettering can follow the cover baseline.
      gl.setSize(3840,2160,false);
      gl.render(root,eye);
      const sprayLayer=document.createElement('canvas');
      sprayLayer.width=3840;sprayLayer.height=2160;
      const ctx=sprayLayer.getContext('2d');
      ctx.scale(2,2);
      spray(ctx,frame,type.contacts.find(c=>c.lip===1));
      return [gl.domElement.toDataURL().split(',')[1],sprayLayer.toDataURL().split(',')[1]];
    });
    for(const [i,file] of ['Pressure','Spray'].entries()){
      await writeFile(path.join(out,file+'.png'),Buffer.from(plates[i],'base64'));
    }
  }
}finally{await browser?.close();await server.close();}
