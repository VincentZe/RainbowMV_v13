// Sample the neighbouring shots in view space, before any rasterisation.
// This also keeps the endpoint bank in sync with the later WHERE animation.
import {build} from 'esbuild';
import fs from 'node:fs';
const js=await build({write:false,bundle:true,platform:'node',format:'cjs',
 stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three';
 import {rhythm} from './src/rhythm';
 import {railAt} from './src/arena/ribbon';
 import {place,phaseAt,returnAngle} from './src/arena/camera';
 import {loadData} from './src/data';
 import {beamMotion} from './src/arena/beam';
 globalThis.handles=async()=>{
   await loadData();
   const camera=new T.PerspectiveCamera(62,16/9,.047,146);
   const handles={};
   for(let f=5246;f<=5337;f++){
     if(f>=5275 && f<=5320)continue;
     const t=f/30,{kick}=rhythm(t),{travel,focus,flare}=beamMotion(t);
     place(camera,t,kick);
     const y=T.MathUtils.smoothstep(t,177.09,178.56);
     const fov=T.MathUtils.lerp(camera.fov,83-19*y-1.64*kick,focus);
     const focal=540/Math.tan(fov*Math.PI/360);
     const {ox,oy,roll,ca,sa,section}=railAt(t,focal,travel,focus,flare,kick);
     const profile=[];
     if(f>5320)for(let d=0;d<=3000;d+=3){
        const {x,y,h,bend}=section(ox+d);
        profile.push([x,y,h,bend]);
     }
     handles[f]={focal,ox,oy,roll,ca,sa,kick,travel,focus,profile,spin:phaseAt(t),
       torus:camera.matrixWorldInverse.toArray(),head:returnAngle(t)};
   }
   return handles;
 };`}});
globalThis.fetch=async url=>({json:()=>JSON.parse(fs.readFileSync('.'+url,'utf8'))});
new Function(js.outputFiles[0].text)();
const out=await globalThis.handles();
fs.mkdirSync('out/cycles/lightlines',{recursive:true});
fs.writeFileSync('out/cycles/lightlines/rail.json',JSON.stringify(out));
console.log('Sampled',Object.keys(out).length,'view transforms');
