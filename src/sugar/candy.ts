import * as T from 'three';
import type { Ctx } from '../draw';
import { node } from '../machining';
import { paperCity } from '../paperCity';
import { H, W } from '../util';
import { cos, PI, ramp, sin, tau } from './design';

const pastel=['#ff619e','#ff9d77','#ffe577','#79e3ac','#5bd5e5','#9392ff','#e99df6'];

// A fluted, tapered insert instead of a flat image. The cream seams and
// highlights follow the helix into the throat as the eye travels down it.
export const throatDepth=2.35;
const mouth=1.872;
const twist=(u:number)=>1.97*(1-u)**1.27;
const depth=(u:number,s:number)=>-throatDepth+.994*u+.101*u*sin(PI*s);
export function sugar(parent:T.Group){
  const shell=node(parent),geom=new T.BufferGeometry();
  const positions:number[]=[],colours:number[]=[],index:number[]=[];
  const steps=68,across=16,cream=new T.Color('#fffce5');
  for(let lane=0;lane<pastel.length;lane++){
    const start=positions.length/3,rgb=new T.Color(pastel[lane]);
    for(let j=0;j<=steps;j++){
      const t=j/steps,radius=mouth*t;
      for(let k=0;k<=across;k++){
        const s=k/across,a=(lane+s)*tau/pastel.length+twist(t);
        const fillet=sin(PI*s),shine=Math.exp(-(((s-.24)*16)**2));
        positions.push(radius*cos(a),radius*sin(a),depth(t,s));
        const color=k<=1||k===across?cream:rgb.clone().lerp(cream,.31*shine).multiplyScalar(.73+.32*fillet);
        colours.push(color.r,color.g,color.b);
        if(j>0&&k>0){
          const p=start+j*(across+1)+k;
          index.push(p-across-2,p-1,p,p-across-2,p,p-across-1);
        }
      }
    }
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(colours,3));geom.setIndex(index);
  shell.add(new T.Mesh(geom,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})));
  return shell;
}

// Once the lens is axial, follow the same seven flutes to cut the first
// sheet of paper. Its scalloped lip rolls with the spinning sugar insert.
export const paperClear=64.38;
export function openPaper(c:Ctx,cam:T.PerspectiveCamera,shell:T.Group,t:number){
  if(t<=63.93)return;
  const u=.908*ramp(63.93,64.35,t),lip=new Path2D();
  const theta=shell.rotation.z-cam.rotation.z+twist(u);
  const scale=H*.5*cam.projectionMatrix.elements[5];
  const distance=cam.position.z-shell.getWorldPosition(new T.Vector3()).z;
  for(let j=0;j<pastel.length;j++){
    for(let i=0;i<36;i++){
      const v=i/36,a=theta+(j+v)*tau/pastel.length;
      const radius=scale*mouth*u*(1+.042*sin(v*tau))/(distance-depth(u,v));
      lip.lineTo(W/2+radius*cos(a),H/2-radius*sin(a));
    }
  }
  lip.closePath();
  c.save();c.clip(lip);paperCity(c,t);c.restore();
  c.save();c.strokeStyle='#673055';c.lineWidth=11*u;c.stroke(lip);
  c.strokeStyle='#fffbe7';c.lineWidth=7*u;c.stroke(lip);c.restore();
}
