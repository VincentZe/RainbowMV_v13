import { PerspectiveCamera, Vector3 } from 'three';
import type { Ctx } from '../draw';
import { cos, sin, tau, silk, mod, ramp, type Sound } from './design';
import { black, white, orange, cyan, rect } from './plant';

export type V = [number,number,number];
const steel='#738a93', dim='#364955', deep='#121f28', coal='#090f16';

// Project the structural drawing with a perspective camera. Clip each crossing
// at the near plane so the rails can go right past the lens without flipping.
export class Draft {
  camera:PerspectiveCamera;
  constructor(private c:Ctx,eye:V,focus:V,roll:number,fov=58){
    this.camera=new PerspectiveCamera(fov,16/9,.32,500);
    this.camera.position.set(...eye);this.camera.lookAt(...focus);
    this.camera.rotateZ(roll);this.camera.updateMatrixWorld();
    c.lineJoin='round';
  }
  draw(points:V[],color:string,width=1.5,fill=false){
    const camera=this.camera, near=-camera.near, c=this.c;
    const pts=points.map(v=>new Vector3(...v).applyMatrix4(camera.matrixWorldInverse));
    c.beginPath();let active=false;
    for(let i=0;i<pts.length;i++) {
      const a=pts[i],b=pts[i+1];
      if(a.z<near) {
        const v=a.clone().applyMatrix4(camera.projectionMatrix);
        const x=(1+v.x)*960,y=(1-v.y)*540;
        if(active||fill)c.lineTo(x,y);else c.moveTo(x,y);active=true;
      } else active=false;
      if(b && (a.z<near)!==(b.z<near)) {
        const v=a.clone().lerp(b,(near-a.z)/(b.z-a.z)).applyMatrix4(camera.projectionMatrix);
        const x=(1+v.x)*960,y=(1-v.y)*540;
        if(active||fill)c.lineTo(x,y);else c.moveTo(x,y);active=true;
      }
    }
    if(fill){c.fillStyle=color;c.fill();}
    else {c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  }
  line(a:V,b:V,color:string,w=1.5){this.draw([a,b],color,w);}
  plate(v:V[],color:string,edge:string,w=1.6){
    const loop=[...v,v[0]]; this.draw(loop,color,0,true);this.draw(loop,edge,w);
  }
}

// The camera is already dollying when the shutter opens. The pre-roll meets
// the production move with the same position and forward velocity at 39.514.
export function hallProgress(t:number) {
  const u=(t-39.514)/(41.91-39.514);
  return u<0 ? .48*u+.52*Math.expm1(u*3)/3 : Math.min(u,1);
}

export function hall(c:Ctx,s:Sound,p:number,mode:number) {
  const t=s.t, v=mode===1, rush=ramp(.61,.96,p);
  const burst=mode===0?ramp(.34,.45,p):0;
  const distance=15*p+6*burst+15*rush;
  const z=6-distance, sway=sin(p*tau), accent=v?cyan:orange;
  rect(c,0,0,1920,1080,coal);
  const d=new Draft(c,[sway*2.8,1.6*cos(p*tau),z],[-sway*.8,0,z-11],v?-.65+p*1.6:sway*.19,63+9*rush);
  for(let j=-10;j<=10;j++) {
    for(const side of [-1,1]){
      d.line([j*.72,side*4,z],[j*.72,side*4,z-106],j%4?dim:steel,j%4?1.25:2.3);
      d.line([side*7,j*.4,z],[side*7,j*.4,z-106],dim);
    }
  }
  for(let k=22;k>=-1;k--) {
    const depth=5*k+mod(-distance,5), a=z-depth;
    c.globalAlpha=Math.min(1,1.6-depth*.014);
    for(const side of [-1,1]) {
      const x=side*6.7;
      d.line([x,4,a],[-x,4,a],steel);d.line([x,-4,a],[-x,-4,a],steel);
      d.line([x,-4,a],[x,4,a-5],dim,2);
      d.line([x,4,a],[x,-4,a-5],dim,2);
      d.plate([[x,-4,a],[x,4,a],[x*.91,4,a],[x*.91,-4,a]],deep,steel);
      for(let j=-4;j<=4;j++) d.line([x*.93,j*.76,a],[x*.98,j*.76,a],white,1.5);
      for(const sign of [-1,1]){
        d.plate([[x*.91,sign*3.47,a],[x*.62,sign*3.47,a],[x*.91,sign*1.64,a]],deep,white);
        d.line([x*.91,sign*2.4,a],[x*.74,sign*3.47,a],accent,5);
        d.line([x*.44,sign*3.94,a],[x*.44,sign*3.94,a-3.9],accent,4);
      }
      const h=1.06+.92*sin(t*3.2+a*.28);
      d.plate([[side*5.89,h,a],[side*5.89,h+.32,a],[side*2.25,h+.32,a],[side*2.25,h,a]],black,steel);
      d.line([side*2.25,h+.35,a],[side*2.25,h-.63,a],accent,4);
      d.line([side*2.25,h-.57,a],[0,0,a],accent,1.4);
    }
  }
  c.globalAlpha=1;
  for(let j=0;j<silk.length;j++) {
    const cable:V[]=[];
    for(let i=0;i<167;i++) {
      const a=z-82+i*.5,u=t*.81+a*.23+j*.089;
      cable.push([1.48*cos(u)+(j-2.5)*.29,1.67*sin(u*.88)+(j-2.5)*.14,a]);
    }
    d.draw(cable,black,11);d.draw(cable,silk[j],5.5);
    c.save(); c.setLineDash([13,143]);c.lineDashOffset=-t*415+j*17;d.draw(cable,white,3);c.restore();
  }
  const vanishing=new Vector3(0,0,z-1000).project(d.camera);
  return {x:960*(1+vanishing.x),y:540*(1-vanishing.y)};
}

export function circle(r:number,y:number,a=0,span=tau,n=72):V[]{
  return Array.from({length:n+1},(_,i)=>[r*cos(a+span*i/n),y,r*sin(a+span*i/n)]);
}
