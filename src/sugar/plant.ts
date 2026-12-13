import type { Ctx } from '../draw';
import { hash2 } from '../util';
import { dot, mod, path, pose, ramp, ray, ring, sin, cos, silk, tau, PI, type Sound } from './design';
import { spiral } from './candy';
import { pluck, chord } from '../data';
import { ease } from '../util';

export const black='#101416', white='#e5eae6', orange='#ff4d19', cyan='#39eed7', metal='#394348';
export function rect(c:Ctx,x:number,y:number,w:number,h:number,col:string){c.fillStyle=col;c.fillRect(x,y,w,h);}
export function label(c:Ctx,x:number,y:number,text:string,size:number,col:string) {
  c.font=`bold ${size}px Consolas, monospace`; c.textAlign='left';c.textBaseline='middle'; c.fillStyle=col;c.fillText(text,x,y);
}
export function bed(c:Ctx,s:Sound,light=false) {
  const fg=light?black:white;
  rect(c,0,0,1920,1080,light?white:black);
  const grid=light?'#15262b26':'#bccdda21';
  for(let x=0;x<1920;x+=80) ray(c,x,0,x,1080,grid,1);
  for(let y=20;y<1080;y+=80) ray(c,0,y,1920,y,grid,1);
  for(let i=0;i<49;i++) {
    const x=40*i; ray(c,x,26,x,i%4?42:63,fg,i%4?2:4);
    ray(c,x,1054,x,i%4?1038:1017,fg,i%4?2:4);
  }
  rect(c,43,84,21,21,orange); label(c,77,96,'RF / '+String(Math.floor(s.beat)).padStart(3,'0'),27,fg);
  for(let j=0;j<26;j++) rect(c,1598+10*j,81,3+hash2(j,3)*5,31,j/26<s.body?orange:fg);
}

function rotor(c:Ctx,r:number,a:number,col:string) {
  pose(c,0,0,r/500,a);
  dot(c,0,0,500,black); ring(c,0,0,498,white,3); ring(c,0,0,424,metal,56);
  for(let i=0;i<120;i++) {
    c.rotate(tau/120); ray(c,0,459,0,i%5?470:490,white,i%5?2:5);
    if(i%10===0){dot(c,0,425,15,black);ray(c,-7,425,7,425,white,3);}
  }
  for(let i=0;i<16;i++) {
    c.rotate(tau/16); path(c,'M-23 -380 H89 L180 -192 L93 -173Z',i%4?metal:col);
    path(c,'M-19 -372 L94 -177 M-10 -365 L38 -286 H68 L110 -213 M13 -351 H57 L130 -219',white,2);
    dot(c,62,-350,10,black);ring(c,62,-350,6,white,2);
    for(let k=0;k<5;k++)ray(c,45+5*k,-262+k*8,62+5*k,-262+k*8,black,3);
  }
  c.rotate(-a*1.74);
  for(let i=0;i<12;i++) {
    c.rotate(tau/12);
    path(c,'M-44 -246 L-33 -266 H87 L74 -236 H-25Z',black);
    path(c,'M-44 -246 L-33 -266 H87 L74 -236 H-25Z',white,2);
    ray(c,-18,-251,49,-251,i%3?metal:col,8);
    dot(c,61,-251,4,white);
  }
  ring(c,0,0,189,col,9); ring(c,0,0,159,white,2); c.restore();
}

function circuit(c:Ctx,s:Sound,side:number,light:boolean) {
  c.save();c.scale(side,1);
  const fg=light?black:white,bg=light?white:black;
  for(let j=-3;j<=3;j++) {
    const i=j+3,y=j*104, via=756+Math.abs(j)*46, h=j*41, elbow=474+(3-Math.abs(j))*49;
    const hit=s.t<22?pluck(s.t,i):0;
    const trace=new Path2D(`M335 ${h} H${elbow} L${elbow+Math.abs(y-h)} ${y} Q1010 ${y+hit*122} 1710 ${y}`);
    path(c,trace,fg,19);path(c,trace,silk[i],12);
    const dir=j<0?-1:1;
    for(let k=0;k<3;k++) {
      const xx=via+k*19, yy=y+dir*(81-k*17);
      path(c,`M${xx} ${y} L${xx+35} ${yy} H${xx+141} l35 ${dir*35} h600`,fg,1.9);
      dot(c,xx+35,yy,5,fg);dot(c,xx+35,yy,2,bg);
    }
    for(let k=0;k<5;k++) {
      const x=via+k*122;
      dot(c,x,y,14,fg);dot(c,x,y,10,silk[i]);dot(c,x,y,6,bg);
      if(k%2) {
        rect(c,x+17,y-16,66,32,fg);rect(c,x+25,y-12,50,24,bg);
        for(let n=0;n<6;n++)rect(c,x+29+n*8,y-8,4,16,silk[i]);
      }
    }
    c.save();c.setLineDash([24,280]);c.lineDashOffset=s.t*416+i*61;
    path(c,trace,light?black:white,6);c.restore();
  }
  c.restore();
}

export function turbine(c:Ctx,s:Sound,p:number,mode:number) {
  const t=s.t, light=mode===0, col=light?orange:cyan;
  const pull=ease.outExpo(p*4.6), seat=ease.outBack((p-.099)/.205);
  const z=light?.86+8.48*(1-pull)+.68*(1-seat)+.31*ramp(.8,.96,p):.87+.38*sin(p*PI);
  bed(c,s,light);
  pose(c,960+220*sin(p*tau)*seat,540,z,.17*sin(p*tau));
  const notes=chord(t);
  for(const side of [-1,1])circuit(c,s,side,light);
  rotor(c,458,t*.56+1.24*seat,col);
  for(let i=0;i<24;i++) {
    pose(c,0,0,1,tau*i/24-.24*t);
    path(c,'M-53 -465 V-492 L-39 -506 H48 V-465Z',black);
    ray(c,-39,-486,31,-486,i%3?metal:col,9);
    if(t<22){
      const r=517+notes[i%12]*188;
      ray(c,0,-517,0,-r,black,20);ray(c,0,-517,0,-r,silk[i%7],12);
    }
    for(let j=0;j<5;j++)ray(c,10*j-39,-470,10*j-39,-479,white,2);
    c.restore();
  }
  rotor(c,183,-t*1.08-seat,white);
  if(light)spiral(c,122,t);else dot(c,0,0,47+s.glint*11,col);
  c.restore();
}

export function press(c:Ctx,s:Sound,p:number,mode:number) {
  const t=s.t, col=mode%2?cyan:orange;
  bed(c,s,mode%2===0);
  pose(c,960,540,1.12+.29*p,mode===2?PI/2:.19*sin(p*tau));
  for(let j=0;j<11;j++) {
    const x=mod(j*324-t*421,3564)-1782;
    for(const sign of [-1,1]) {
      const d=193+120*cos(s.beat*PI+j*.92)-29*s.body;
      pose(c,x,sign*d,1,sign<0?0:PI);
      rect(c,-103,-1700,206,1640,black); rect(c,-87,-1700,128,1600,metal);
      rect(c,-82,-1700,7,1650,white); rect(c,54,-1700,33,1650,col);
      path(c,'M-143 0 V-85 L-112 -109 H112 L143 -85 V0Z',black);
      rect(c,-143,-29,286,21,col); label(c,-112,-64,'P / 0'+j,27,white);
      for(let i=0;i<5;i++) rect(c,45+i*15,-71,8,24,i/5<s.body?col:metal);
      c.restore();
    }
    const dy=162+120*cos(s.beat*PI+j*.92)-29*s.body;
    for(let i=0;i<7;i++) rect(c,x-128+i*37,-dy,33,2*dy,silk[i]);
  }
  c.restore();
}

export function tunnel(c:Ctx,s:Sound,p:number,mode:number) {
  bed(c,s); const dir=mode%2?-1:1;
  pose(c,960+301*sin(tau*p),540+117*cos(tau*p),1,dir*(p**2*1.6-.6));
  for(let i=0;i<32;i++) {c.rotate(tau/32);ray(c,0,0,0,2400,metal,2);}
  const speed=dir*(p*4+p**4*3);
  for(let i=0;i<11;i++) {
    const k=i+Math.floor(speed),z=.045*2**((k-speed)*.75);
    const col=mode===2?silk[mod(k,7)]:k%3===0?orange:mode===1?cyan:white;
    pose(c,0,0,z,k*.16);
    const frame='M-401 -310 H401 L521 -190 V190 L401 310 H-401 L-521 190 V-190Z';
    path(c,frame,black,82);path(c,frame,col,11);path(c,frame,black,4);
    for(const sign of [-1,1]) {
      rect(c,-146,sign*310-14,292,28,col);
      for(let j=-3;j<=3;j++) rect(c,sign*521-22,j*36,44,11,col);
    }
    c.restore();
  }
  c.restore();
}

export function lattice(c:Ctx,s:Sound,p:number,mode:number) {
  bed(c,s,mode===1);
  const t=s.t, size=mode===1?69:51;
  pose(c,960,569,1+.47*sin(p*PI),.14*sin(p*tau));
  c.transform(.91,.38,-.91,.38,0,0);
  for(let i=-13;i<=13;i++) for(let j=-13;j<=13;j++) {
    const d=Math.hypot(i,j),a=(mode===1?i*.78+j*.31:d*.88)-t*4.8;
    const h=12+(1+sin(a))**2*(1.12+s.body)*size;
    const hue=mode===2?silk[mod(i+j,7)]:sin(a)>.74?orange:mode===1?black:white;
    pose(c,i*size,j*size);
    const b=size-6;
    path(c,`M0 ${b} l${-h} ${-h} h${b} l${h} ${h}Z`,'#3e4c50');
    path(c,`M${b} 0 l${-h} ${-h} v${b} l${h} ${h}Z`,'#1f2a30');
    rect(c,-h,-h,b,b,hue);c.restore();
  }
  c.restore();
}

export function osc(c:Ctx,s:Sound,p:number,mode:number) {
  bed(c,s);
  pose(c,960,540,1+.15*cos(p*tau),mode===0?-.19:PI*p);
  for(let i=0;i<7;i++) {
    c.beginPath();
    for(let j=0;j<=420;j++) {
      const u=j/420,a=tau*u+s.t*.65,r=342+73*sin(a*5+s.t*3)+i*23+43*s.body;
      if(mode===0) c.lineTo(3000*u-1500,(i-3)*41+sin(u*18+s.t*3+i*.25)*(122+122*s.body));
      else if(mode===1) c.lineTo((594+i*25)*cos(a),(255+i*21)*sin(2*a));
      else c.lineTo(cos(a)*r,sin(a)*r);
    }
    c.strokeStyle=silk[i];c.lineWidth=mode===0?29:16;c.stroke();
  }
  c.restore();
}
