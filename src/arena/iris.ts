import * as T from 'three';
import { vocal } from './vocal';
import type { Ctx } from '../draw';
import type { rhythm } from '../rhythm';
import { ink, paper, six, type } from '../spectrum';
import { ramp } from '../sugar/design';
import { lerp, W, H } from '../util';
import { place, project, returnAngle } from './camera';
import { axis } from './path';
import { polar } from './geometry';
import { headHeight } from './register';

type Beat=ReturnType<typeof rhythm>;
type Point=[number,number];
const mix=([x,y]:Point,[u,v]:Point,p:number):Point=>[lerp(x,u,p),lerp(y,v,p)];
// Tangent signs set into the two sides of the return flight. Specify their
// inner/outer edges at rest in screen units, then build boxes at different
// depths. One off-axis lens follows the next bend of the real winding.
function sign(label:string,light:boolean,side:number){
  const sheet=document.createElement('canvas');
  const w=sheet.width=label.length*206+100,h=sheet.height=353;
  const c=sheet.getContext('2d')!,face=light?paper:ink,letter=light?ink:paper;
  c.fillStyle=face;c.fillRect(0,0,w,h);
  c.strokeStyle=letter;c.lineWidth=7;c.strokeRect(5,5,w-10,h-10);
  type(c,label,w/2,h/2,w-106,h-68,letter);
  c.fillStyle=letter;
  for(const x of [25,w-32]){
    c.fillRect(x,29,7,211);
    for(let j=0;j<4;j++)c.fillRect(x,259+17*j,7,10);
  }
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const edge=new T.MeshBasicMaterial({color:side<0?six[0]:six[2]});
  const trim=new T.MeshBasicMaterial({color:'#3e4050'});
  const faceMat=new T.MeshBasicMaterial({map});
  const box=new T.BoxGeometry(1,1,1);box.translate(0,0,-.5);
  return new T.Mesh(box,[edge,edge,trim,trim,faceMat,trim]);
}

export function iris(){
  const scene=new T.Scene(),wall=new T.Group(),eye=new T.PerspectiveCamera(90,W/H,1,3000);
  scene.add(wall);
  const notes=vocal[1];
  // Side, distance to inside edge and outside edge, elevation, height and
  // far/near depth ratio. The small words travel on the upper rail.
  function plate(i:number,label:string,light:boolean,side:number,inner:number,outer:number,
    y:number,h:number,depth:number){
    const panel=sign(label,light,side);wall.add(panel);
    const off=i<4?notes[4]:i<9?notes[9]:174.52;
    return (t:number,r:Beat)=>{
      const age=t-notes[i],come=ramp(-.009,.132,age),pass=ramp(off-.148,off+.048,t);
      panel.visible=come>0&&pass<1;
      if(!panel.visible)return;
      const strike=Math.exp(-8*Math.max(0,age))*Math.sin(16*Math.max(0,age));
      const flow=.95+.061*ramp(0,off-notes[i],age)+.03*r.kick+.16*strike;
      const inset=i===0?1-ramp(notes[1]-.045,notes[1]+.09,t):0;
      const far=inner-284*inset,ratio=depth+.23*(1-come)+.06*strike;
      const dx=outer-far*ratio,dz=H/2*(ratio-1);
      const scale=flow*(.21+.79*come)*(1+1.46*pass**2);
      panel.rotation.y=-side*Math.atan2(dz,dx);
      panel.scale.set(Math.hypot(dx,dz)*scale,(h+94*inset)*scale*come,37*scale);
      panel.position.set(side*((outer+far*ratio)*scale/2+968*pass**3),
        -(y+107*inset)*scale,-H/4*(ratio+1));
    };
  }
  const signs=[
    plate(0,'IN',true,-1,571,789,-285,156,1.18),
    plate(1,'THE',false,-1,243,549,-285,156,1.24),
    plate(2,'RAINBOW',true,-1,145,813,-35,284,1.81),
    plate(3,'FACTORY',false,1,152,812,112,304,1.89),
    plate(4,'WHERE',false,-1,204,765,-182,217,1.61),
    plate(5,'NOT',true,1,202,518,-182,217,1.44),
    plate(6,'A',false,1,551,715,-182,217,1.1),
    plate(7,'SINGLE',true,-1,164,815,109,316,1.92),
    plate(8,'SOUL',false,1,191,803,109,316,1.89),
    plate(9,'GETS',false,-1,196,790,-106,346,1.85),
    plate(10,'THROUGH',true,1,132,823,114,305,1.9),
  ];
  return (gl:T.WebGLRenderer,t:number,r:Beat,cam:T.PerspectiveCamera)=>{
    const a=returnAngle(t),[px,py]=project(axis(a+.36,0,.22),cam);
    const x=72*Math.tanh((px-W/2)/241),y=91*Math.tanh((py-H/2)/197);
    eye.setViewOffset(W,H,-x,-y,W,H);
    wall.rotation.z=-.135*Math.cos(5*a+.4);
    signs.forEach(update=>update(t,r));
    const clear=gl.autoClear;gl.autoClear=false;gl.clearDepth();
    gl.render(scene,eye);gl.autoClear=clear;
  };
}

// Reproject after the monochrome grade. The string is anchored to the top
// face, then wraps into the groove between the rolls.
const view=new T.PerspectiveCamera(62,16/9,.047,146);
export function guide(t:number,r:Beat){
  place(view,t,r.kick);
  const bearing=t<161.46?0:Math.atan2(view.position.x,view.position.z),height=headHeight(t)-.11*r.kick;
  const attach=ramp(160.43,161.32,t),wrap=ramp(164.32,164.86,t),feed=ramp(168.31,168.712,t);
  const groove=height-2.095-1.79*(ramp(166.93,167.16,t)-ramp(167.61,167.84,t));
  const z=2.36-1.9*ramp(163.21,163.51,t)+2.35*ramp(164.02,164.34,t);
  return (q:number,free:Point):Point=>{
    const u=2*q-1,wiggle=Math.sin(q*22-7*t-r.drive)*(.016+.024*r.snare);
    let point=free;
    if(feed<1){
      if(wrap<1){
        const top=polar(bearing,z+wiggle,height+.022).add(polar(bearing+Math.PI/2,22*u,0));
        point=mix(free,project(top,view),attach);
      }
      if(wrap>0){
        const a=Math.min(1.12,Math.max(-1.12,u*2.65));
        const p=polar(bearing+a,4.68,groove+wiggle).add(polar(bearing+Math.PI/2,5.9*(u*2.65-a),0));
        point=mix(point,project(p,view),wrap);
      }
    }
    // Draw the red end into the inspection slit as the first lamp reignites.
    return mix(point,[960+u*(1-feed)*840,640+376*feed],feed);
  };
}
