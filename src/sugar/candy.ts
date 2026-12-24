import * as T from 'three';
import type { Ctx } from '../draw';
import { node } from '../studio/machining';
import { paperCity } from '../paperCity';
import { H, W, hash2 } from '../util';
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

// The seven flutes peel into a feathered matte. Build it at quarter scale
// so the paper and its type only need to be drawn once at full resolution.
export const paperClear=64.38;
function layer(scale:number){
  const card=document.createElement('canvas');card.width=W*scale;card.height=H*scale;
  return card.getContext('2d')!;
}
let page:Ctx|undefined,mask:Ctx|undefined;
export function openPaper(c:Ctx,cam:T.PerspectiveCamera,shell:T.Group,t:number){
  if(t<=63.93)return;
  const u=.908*ramp(63.93,64.35,t),spin=shell.rotation.z-cam.rotation.z;
  const scale=H*.5*cam.projectionMatrix.elements[5];
  const distance=cam.position.z-shell.getWorldPosition(new T.Vector3()).z;
  const size=scale*mouth*u/(distance-depth(u,.5));
  if(size>1730){paperCity(c,t);return;}
  const sheet=page??=layer(1),m=mask??=layer(.25);
  const theta=spin+twist(u),fade=ramp(0,65,size)*(1-ramp(1110,1620,size));
  function rim(a:number){
    return 1+.128*sin(a*7)+.09*cos(3*a+spin*.6)+.039*sin(a*14-.6);
  }
  m.clearRect(0,0,W/4,H/4);m.save();m.translate(W/8,H/8);m.scale(.25,-.25);
  m.fillStyle='#fff';m.globalCompositeOperation='lighter';
  const steps=26;
  for(let k=0;k<steps;k++){
    const q=(k+.5)/steps-.5;
    m.globalAlpha=2*cos(q*PI)**2/steps;m.beginPath();
    for(let i=0;i<175;i++){
      const a=i*tau/175,rr=size*(rim(a+q*.33)+q*.62);
      m.lineTo(rr*cos(theta+a),rr*sin(theta+a));
    }
    m.closePath();m.fill();
  }
  m.restore();
  paperCity(sheet,t);
  sheet.save();sheet.globalCompositeOperation='destination-in';sheet.drawImage(m.canvas,0,0,W,H);sheet.restore();
  c.drawImage(sheet.canvas,0,0);
  // Sugar dust and curved slivers are released along the same rotating lip.
  c.save();c.translate(W/2,H/2);c.scale(1,-1);c.lineCap='round';
  for(let i=0;i<260;i++){
    const k=hash2(i,26),f=hash2(i,17),z=hash2(i,4),a=tau*f;
    const drift=(k-.5)*.64,ang=theta+a-drift*.71;
    const rad=size*(rim(a)+drift)+z*36;
    const x=cos(ang)*rad,y=sin(ang)*rad;
    const radius=(.88+6.4*z**3)*(1+u*.63);
    c.globalAlpha=fade*(.31+.69*z)*sin(PI*k)**.45;
    const tint=i%4===0?pastel[Math.floor(f*7)]:'#fffcec';
    c.fillStyle=c.strokeStyle=tint;
    if(i%6===0){
      c.lineWidth=radius*.46;c.beginPath();c.moveTo(x,y);
      const end=ang+.048+.135*z;
      c.quadraticCurveTo(x-.096*rad*sin(ang),y+.096*rad*cos(ang),.88*rad*cos(end),.88*rad*sin(end));c.stroke();
    }else if(i%5===0){
      c.beginPath();
      for(let j=0;j<8;j++){
        const h=ang+j*PI/4,d=radius*(j%2?.53:2.49);
        c.lineTo(x+d*cos(h),y+d*sin(h));
      }
      c.closePath();c.fill();
    }else{c.beginPath();c.arc(x,y,radius,0,tau);c.fill();}
  }
  c.restore();
}
