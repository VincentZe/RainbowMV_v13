// Standalone production hooks. The interactive animation and Cycles plates stay intact.
import {readFileSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
const shots=JSON.parse(readFileSync(new URL('./shots.json',import.meta.url),'utf8'));

export function sourceFrames(id){
  if(!Object.hasOwn(shots,id))throw Error('Unknown FX shot '+id);
  const {first,last}=shots[id];
  return Array.from({length:last-first+1},(_,i)=>first+i);
}
export function install(src,code){
  const sub=(pattern,next)=>{
    if(!code.includes(pattern))throw Error('Missing FX hook in '+src+' / '+pattern);
    code=code.replace(pattern,next);
  };
  if(src==='arena/pressure.ts'){
    sub('uniforms:{ink:{value:null','uniforms:{matteMode:{value:0},ink:{value:null');
    sub('uniform float phase,force,opacity,trail,lip,washMix;','uniform float phase,force,opacity,trail,lip,washMix,matteMode;');
    sub('gl_FragColor=vec4(color,a*opacity);','gl_FragColor=matteMode>.5?vec4(face.r,face.a,0.,1.):vec4(color,a*opacity);');
    sub('u.washMix.value=wash;',`u.washMix.value=wash;
      if(label==='FACTORY'&&!second&&window.rfCapture){
        window.rfCapture.glyph=mesh;
        if(window.rfCapture.hideGlyph)mesh.visible=false;
      }`);
  }
  if(src==='arena/beam.ts'){
    sub('flash(c,gl,frame);',`flash(c,gl,frame);
    window.rfCapture?.ink(gl,jet,eye,frame,type.cast);`);
  }
  if(src==='lithography/light.ts'){
    // The ray, scattering and landing flare are retained. A new displacement
    // is generated from the simulated wave instead of doubling the old disc.
    sub('if(age>0&&age<1){','if(!window.rfCapture?.cleanWave&&age>0&&age<1){');
  }
  return code;
}
export async function grab(page,id,f,folder){
  const data=await page.evaluate(async({id,f})=>{
    const fx=window.rfCapture;
    const render=async()=>window.__mv.frame(f/30,'image/png',1);
    fx.begin(id,f);
    const base=await render();
    const result=fx.read();
    result.original=base;
    if(id==='factory'||id==='lens'){
      fx.hideGlyph=id==='factory';
      fx.cleanWave=id==='lens';
      result.clean=await render();
    }
    window.layers.done();
    return result;
  },{id,f});
  const root=path.join(folder,'houdini','refs',id);
  const tag=String(f).padStart(5,'0');
  await mkdir(root,{recursive:true});
  for(const [key,value] of Object.entries(data)){
    if(!value)continue;
    if(key==='meta'){
      await writeFile(path.join(root,tag+'.json'),JSON.stringify(value));
    }else{
      if(!value.startsWith('data:image/png;base64,'))throw Error('Expected PNG for '+key);
      await writeFile(path.join(root,(key==='ink'?'ink':tag+'-'+key)+'.png'),Buffer.from(value.split(',')[1],'base64'));
    }
  }
  return Buffer.from(data.original.split(',')[1],'base64');
}
