// Sample the edit, not the framebuffer. Retain the four animated type surfaces.
import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
const dest=path.resolve('out/cycles/houdini/test/line');
fs.mkdirSync(dest,{recursive:true});
const js=await build({write:false,bundle:true,platform:'node',format:'cjs',
 stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three';
 import {rhythm} from './src/rhythm';
 import {pressure} from './src/arena/pressure';
 import {railAt} from './src/arena/ribbon';
 import {place} from './src/arena/camera';
 import {loadData} from './src/data';
 import {beamMotion} from './src/arena/beam';
 globalThis.sample=async()=>{
   await loadData();
   const camera=new T.PerspectiveCamera(80,16/9,.047,155),words=pressure(new T.Group());
   const records=[];
   for(let f=5246;f<=5337;f++){
     const t=f/30,r=rhythm(t);
     const {travel,focus,flare}=beamMotion(t);
     place(camera,t,r.kick);
     const y=T.MathUtils.smoothstep(t,177.09,178.56);
     const fov=T.MathUtils.lerp(camera.fov,83-19*y-1.64*r.kick,focus);
     const focal=540/Math.tan(fov*Math.PI/360),frame=railAt(t,focal,travel,focus,flare,r.kick);
     globalThis.slots={};
     words(frame,r);
     const {ox,oy,roll,spread,wash,flow,turn}=frame;
     records.push({f,focal,ox,oy,roll,spread,wash,flow,turn,focus,kick:r.kick,snare:r.snare,hat:r.hat,slots:globalThis.slots});
   }
   return records;
 };`},
 plugins:[{name:'coordinates',setup(b){
  b.onLoad({filter:/pressure\.ts$/},({path:file})=>{
    const data=fs.readFileSync(file,'utf8')
      .replace(/function impression\(label:string\)\{[\s\S]*?\n\}/,'function impression(label:string){return {image:{width:label.length*216+40,height:354}}}')
      .replace('p.needsUpdate=true;',`p.needsUpdate=true;
        if(i<4)globalThis.slots[label]={alpha,age,lag:lagStart,exit,trail:u.trail.value,grid:Array.from(p.array)};`);
    return {contents:data,loader:'ts'};
  })
 }}]});
globalThis.fetch=async url=>({json:()=>JSON.parse(fs.readFileSync('.'+url,'utf8'))});
new Function(js.outputFiles[0].text)();
const seq=await globalThis.sample();
for(const item of seq)if([5253,5259,5267,5279,5301,5333].includes(item.f))
  console.log(item.f,item.focal,Object.keys(item.slots));
for(const rec of seq.filter(d=>d.f>=5281&&d.f<=5323)){
  const ref=JSON.parse(fs.readFileSync(dest+'/../../refs/factory/'+String(rec.f).padStart(5,'0')+'.json'));
  const delta=Math.max(...rec.slots.FACTORY.grid.map((x,i)=>Math.abs(x-ref.grid[i])));
  if(delta>1.e-4)throw Error('Motion mismatch '+rec.f+' / '+delta);
}
fs.writeFileSync(dest+'/motion.json',JSON.stringify(seq));
