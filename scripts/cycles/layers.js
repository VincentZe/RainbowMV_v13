// These hooks are installed only by composite.mjs's private Vite server.
// The ordinary interactive edit remains unchanged.
import * as T from 'three';
import {shots} from '../match/ranges.js';

const current=new Map(), loaded=new Map(), drawn=new Set();
// Same small fluctuation and travel delay as spectrum_lights.ripple.
const stations=[0,0,4.22,10.77,17.73,24.72,31.87,42.71];
export function pulse(t,span){
  const x=t-186.44-stations[span]/76;
  return 1+.049*Math.sin(13.41*x+.36*Math.sin(8.13*x))+.032*Math.sin(32.81*x)+.021*Math.sin(49.05*x+.93);
}
let gframe;
export async function prepare(f,inputs){
  current.clear();
  drawn.clear();
  gframe=f;
  for(const {id,url} of inputs){
    const shot=shots.find(x=>x.id===id);
    const img=new Image();img.src=url;img.decoding='async';
    await img.decode();
    if(!loaded.has(id)){
      const tex=new T.Texture();
      tex.colorSpace=T.SRGBColorSpace;
      tex.generateMipmaps=false;
      tex.minFilter=tex.magFilter=T.LinearFilter;
      loaded.set(id,tex);
    }
    const tex=loaded.get(id);
    tex.image=img;tex.needsUpdate=true;
    current.set(shot.source,{id,img,tex});
  }
}
export function done(){
  for(const plate of current.values())if(!drawn.has(plate.id))throw Error('Unused Cycles plate '+plate.id+' #'+gframe);
}
function keep(id,obj,mat){
  const u=mat.uniforms;
  if(id==='optics')return !!(u?.charge||u?.circuit);
  if(id==='inspection')return mat.transparent||!!u?.sweep;
  // Opaque cables, engraved rays and the sky already exist in the Cycles
  // set. The additive moving sparks are a different, timing-dependent pass.
  if(id==='arena')return (obj.isLine&&mat.transparent)||!!mat.map||!!u?.power||!!(mat.transparent&&u?.inks);
  if(id==='reactor'||id==='hall')return obj.isPoints||!!u?.tint||!!(u?.time&&u?.level)||mat.transparent&&mat.blending===T.AdditiveBlending;
  if(id==='compute')return obj.isLine||!!u?.circuit;
  if(id==='city')return obj.isLine;
  return false;
}
export function film(file,gl,world,camera){
  const entry=current.get(file);
  if(!entry)return gl.render(world,camera);
  const {id,tex}=entry;
  drawn.add(id);
  world.updateMatrixWorld();camera.updateMatrixWorld();
  window.rfCapture?.surface(id,gl,world,camera);
  if(direct(file))return;
  // Put Cycles in the colour buffer, then re-use the original geometry for
  // depth. The web effects retain their own depth tests, order and blend mode.
  const bg=world.background,shadows=gl.shadowMap.enabled;
  const state=new Map();
  try{
    world.background=(id==='inspection'||id==='city')?null:tex;
    gl.shadowMap.enabled=false;
    world.traverseVisible(obj=>{
      if(!obj.material)return;
      for(const mat of [].concat(obj.material)){
        if(state.has(mat))continue;
        state.set(mat,mat.colorWrite);
        if(!keep(id,obj,mat))mat.colorWrite=false;
      }
    });
    gl.render(world,camera);
  }finally{
    world.background=bg;gl.shadowMap.enabled=shadows;
    for(const [mat,flag] of state)mat.colorWrite=flag;
  }
}
export function direct(file){
  const id=current.get(file)?.id;
  return id==='title'||id==='forge'||id==='feed';
}
export function draw(file,ctx,canvas){
  const p=current.get(file);
  if(p&&(direct(file)||p.id==='inspection'||p.id==='city'))ctx.drawImage(p.img,0,0,1920,1080);
  if(!p||!direct(file))ctx.drawImage(canvas,0,0);
}
export function active(file){return current.has(file)}
