import { PerspectiveCamera, Vector3 } from 'three';
import type { Ctx } from '../draw';
import { ease } from '../util';
import { cos, sin, tau, silk, mod, ramp, type Sound } from './design';
import { black, white, orange, cyan, rect } from './plant';
import { rhythm } from './percussion';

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
  for(let j=0;j<7;j++) {
    const cable:V[]=[];
    for(let i=0;i<167;i++) {
      const a=z-82+i*.5,u=t*.81+a*.23+j*.089;
      cable.push([1.48*cos(u)+(j-3)*.29,1.67*sin(u*.88)+(j-3)*.14,a]);
    }
    d.draw(cable,black,11);d.draw(cable,silk[j],5.5);
    c.save(); c.setLineDash([13,143]);c.lineDashOffset=-t*415+j*17;d.draw(cable,white,3);c.restore();
  }
}

export function circle(r:number,y:number,a=0,span=tau,n=72):V[]{
  return Array.from({length:n+1},(_,i)=>[r*cos(a+span*i/n),y,r*sin(a+span*i/n)]);
}

export function transport(c:Ctx,s:Sound,p:number,mode:number) {
  const timed=mode===2, r=rhythm(s.t);
  const t=s.t, step=timed?.41:ramp(.36,.74,p),a=mode?1.37-step:.22+step*.86;
  const d=new Draft(c,[10*sin(a),4+step*5,10*cos(a)],[0,0,-3],-.17+.35*p,54);
  rect(c,0,0,1920,1080,coal);
  const pos=(i:number,z:number):V=>{
    const q=ramp(-13,4,z);
    const wave=timed?1.26*r.banks[i%3]+.38*r.backbeat:.51*sin(z*.55+i*.38-t*2);
    return [(i-3)*(.43+1.33*q),wave+(i-3)*.56*(1-q),z];
  };
  for(let k=-24;k<=24;k++){
    d.line([-24,-3,k],[24,-3,k],dim,1.2);d.line([k,-3,-24],[k,-3,24],dim,1.2);
  }
  for(let k=-16;k<13;k+=4) {
    for(const x of [-7,7]) {
      d.line([x,-3,k],[x,4,k],steel,2);
      d.line([x,-3,k],[x,4,k-4],dim,2);
      d.line([x,4,k],[x,4,k-4],white,3);
      d.line([x,3.65,k],[x,3.65,k-4],orange,2);
    }
    d.line([-7,4,k],[7,4,k],steel);
  }
  for(let i=0;i<7;i++) {
    const track=Array.from({length:113},(_,j)=>pos(i,j*.3-20));
    for(const offset of [-.2,0,.2]) {
      d.draw(track.map(([x,y,z])=>[x+offset,y,z]),offset?steel:silk[i],offset?1.7:5);
    }
    for(let n=0;n<13;n++) {
      const z=mod(n*2.5+(timed?r.turn*1.65+t*.94:t*5.2)+i*.42,32.5)-20, [x,y]=pos(i,z);
      const unit=(y:number):V[]=>[[x-.22,y,z-.42],[x+.22,y,z-.42],[x+.22,y,z+.42],[x-.22,y,z+.42]];
      const top=y+.19+.16*s.body;
      d.plate(unit(y),deep,steel);
      for(const dx of [-.22,.22])for(const dz of [-.42,.42])d.line([x+dx,y,z+dz],[x+dx,top,z+dz],white);
      d.plate(unit(top),timed&&r.hat>.45&&n%3===1?white:silk[i],white);
      if(n%3===0)d.line([x,-3,z],[x,y,z],steel,1.3);
    }
  }
}

export function separator(c:Ctx,s:Sound,p:number,mode:number){
  const timed=mode===2,rhythmNow=rhythm(s.t);
  const t=s.t,a=timed?.72:p*2.86+mode, light=mode===1, accent=light?orange:cyan;
  const fg=light?black:white, bg=light?'#e3e8e5':coal, guide=light?'#9cacab':dim;
  const lift=ease.outBack(ramp(.04,.53,p))-ramp(.73,1,p),h=timed?1.02-.67*rhythmNow.drive:.27+lift*.86;
  const r=12.3+3.3*lift-3.8*p**3;
  const d=timed?new Draft(c,[8,5.4,10],[0,0,0],0,48):new Draft(c,[r*cos(a),4.8+8.6*sin(p*3.14),r*sin(a)],[0,0,0],.21-.44*p,47);
  rect(c,0,0,1920,1080,bg);
  for(let j=-20;j<=20;j++) {
    d.line([j,-5,-22],[j,-5,22],guide,1);d.line([-22,-5,j],[22,-5,j],guide,1);
  }
  for(let j=0;j<16;j++) {
    const u=tau*j/16,x=5.16*cos(u),z=5.16*sin(u);
    d.line([x,-8,z],[x,8,z],guide,1.4);
    d.draw(circle(5.18,0,u,.24,12),guide,2);
  }
  for(let j=-3;j<=3;j++) {
    const y=j*h, u=(timed?rhythmNow.turn*.68:t*.68)*(j%2?1:-1)+j;
    const radius=3.72-.23*Math.abs(j)+.15*s.body;
    d.draw(circle(radius,y-.16),fg,3);
    d.draw(circle(radius,y),silk[j+3],9);
    d.draw(circle(radius-.29,y),fg,1.6);
    for(let i=0;i<12;i++) {
      const b=u+i*tau/12;
      d.plate([...circle(radius-.41,y,b,.38,5),...circle(radius-1.08,y,b+.38,-.38,5)],i%3?bg:fg,fg);
      if(i%3===0)d.line([1.1*cos(b),y,1.1*sin(b)],[(radius-.7)*cos(b),y,(radius-.7)*sin(b)],accent,3);
    }
    d.draw(circle(1.1,y),fg,2.4);
  }
  for(const k of [-1,1]) {
    const y=k*(3*h+.57);
    d.draw(circle(4.64,y),fg,2.5);d.draw(circle(4.32,y),fg);
    for(let j=0;j<90;j++) {
      const u=tau*j/90+t*.24,r=j%5?4.46:4.92;
      d.line([4.31*cos(u),y,4.31*sin(u)],[r*cos(u),y,r*sin(u)],j%5?fg:accent,j%5?1.3:4);
    }
  }
}
