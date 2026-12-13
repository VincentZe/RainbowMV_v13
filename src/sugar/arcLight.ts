import * as T from 'three';
import type { Ctx } from '../draw';
import { clamp, H, hash2, lerp, W } from '../util';
import { cos, dot, ramp, ray, sin, tau } from './design';

type Point={x:number,y:number};
const ice='#54eaff',white='#f7ffff';

// All contact points come from the live 3D rig. The branching, halation and
// hot particles are inked at output resolution after the lit metal pass.
export function arcLight(c:Ctx,cam:T.PerspectiveCamera,t:number){
  const vp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  function project(p:T.Vector3){
    const q=new T.Vector4(p.x,p.y,p.z,1).applyMatrix4(vp);
    return {x:W*.5*(1+q.x/q.w),y:H*.5*(1-q.y/q.w),scale:H*.5*cam.projectionMatrix.elements[5]/q.w};
  }
  function bloom(p:Point,r:number,color:string,a:number){
    if(a<=0||r<=0)return;
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    g.addColorStop(0,color);g.addColorStop(.18,color+'91');g.addColorStop(.55,color+'25');g.addColorStop(1,color+'00');
    c.globalAlpha=clamp(a);dot(c,p.x,p.y,r,g);
  }
  function flash(pos:T.Vector3,color:string,amount:number,size=1){
    const p=project(pos);
    if(amount<=0||p.scale<=0)return;
    const r=clamp(p.scale*size,18,201);
    bloom(p,r*1.77,color,amount*.74);bloom(p,r*.44,white,amount);
    c.globalAlpha=clamp(amount);
    for(let i=0;i<8;i++){
      const a=i*tau/8+.11, h=r*(i%2?.31:i%4?.55:1.28),d=r*.056;
      c.fillStyle=i%2?color:white;
      c.beginPath();c.moveTo(p.x-sin(a)*d,p.y+cos(a)*d);
      c.lineTo(p.x+h*cos(a),p.y+h*sin(a));c.lineTo(p.x+sin(a)*d,p.y-cos(a)*d);c.fill();
    }
  }
  function sparks(pos:T.Vector3,age:number,seed:number,color:string,n=34){
    if(age<0||age>.48)return;
    const p=project(pos);
    if(p.scale<=0)return;
    for(let j=0;j<n;j++){
      const a=hash2(j,seed)*tau,life=.13+.35*hash2(seed+5,j),f=age/life;
      if(f>=1)continue;
      const speed=(.21+hash2(j,seed+8))*clamp(p.scale,41,212),d=speed*(.16+3.1*f-1.25*f*f);
      const x=p.x+cos(a)*d*1.41,y=p.y+sin(a)*d+d*f*.48;
      const w=(1-f)*speed*.31;
      c.globalAlpha=1-f*f;
      ray(c,x,y,x-cos(a)*w*1.41,y-(sin(a)+f*.67)*w,j%3?color:white,1+hash2(j,seed+1)*4);
    }
  }
  function bolt(from:T.Vector3,to:T.Vector3,seed:number,color:string,amount:number,width=1){
    if(amount<=.01)return;
    const a=project(from),b=project(to);
    if(a.scale<=0||b.scale<=0)return;
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    if(len<2||len>7000)return;
    const flicker=seed*977+Math.floor(t*17),nx=-dy/len,ny=dx/len;
    const path=new Path2D(),twigs=new Path2D();path.moveTo(a.x,a.y);
    const spread=Math.min(len*.085,115);
    let bend=0;
    for(let k=0;k<10;k++){
      const next=k===9?0:(hash2(flicker,k)-.5)*spread*2;
      for(let j=1;j<=4;j++){
        const u=(k+j*.25)*.1;
        const offset=lerp(bend,next,j*.25)+(j%4?(hash2(flicker+1,k*4+j)-.5)*spread*.47:0);
        const x=a.x+dx*u+offset*nx,y=a.y+dy*u+offset*ny;
        path.lineTo(x,y);
        if(j===4&&k%2===0){
          twigs.moveTo(x,y);
          const side=hash2(k,seed)>.5?1:-1;
          for(let h=1;h<=6;h++){
            const v=spread*side*(h*.246+hash2(h+k,flicker)*.46);
            twigs.lineTo(x+nx*v+dx*h*.022,y+ny*v+dy*h*.022);
          }
        }
      }
      bend=next;
    }
    const g=c.createLinearGradient(a.x,a.y,b.x,b.y);
    g.addColorStop(0,ice);g.addColorStop(.53,'#81adff');g.addColorStop(.88,color);
    c.lineJoin='round';c.lineCap='round';
    const w=width*(.74+.26*amount);
    for(const [thickness,alpha] of [[69,.074],[31,.19],[15,.56],[6.3,1]]){
      c.globalAlpha=clamp(amount*alpha);c.strokeStyle=thickness<10?white:g;
      c.lineWidth=w*thickness;c.stroke(path);
      if(thickness<40){c.lineWidth=w*thickness*.31;c.stroke(twigs);}
    }
  }
  return {project,flash,bloom,bolt,sparks};
}
