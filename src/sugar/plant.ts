import type { Ctx } from '../draw';
import { hash2 } from '../util';
import { dot, mod, path, pose, ramp, ray, ring, sin, silk, tau, PI, type Sound, sound } from './design';
import { spiral } from './candy';
import { pluck, chord } from '../data';
import { ease, invLerp } from '../util';
import { rhythm, strike } from '../rhythm';
import { paperCity } from '../paperCity';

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
  for(let i=0;i<silk.length;i++) {
    const j=i-2.5,y=j*117, via=756+Math.abs(j)*46, h=j*41, elbow=474+(3-Math.abs(j))*49;
    const hit=pluck(s.t,i);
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

export function turbine(c:Ctx,s:Sound) {
  const t=s.t, p=invLerp(59.299,64.5,t),col=orange;
  const pull=ease.outExpo(invLerp(59.58,61.31,t)), seat=ease.outBack((p-.12)/.2);
  const {drive,kick,snare}=rhythm(t), crank=drive-strike('kick',59.2).travel;
  const zoom=ramp(62.96,64.53,t)**3;
  const z=.84+7.2*(1-pull)+.58*(1-seat)+.087*kick+10.1*zoom;
  const x=960+216*sin(p*tau)*seat*(1-zoom);
  bed(c,s,true);
  pose(c,x,540,z,.17*sin(p*tau));
  const notes=chord(t);
  for(const side of [-1,1])circuit(c,s,side,true);
  rotor(c,458,t*.56+1.24*seat+.26*crank,col);
  for(let i=0;i<24;i++) {
    pose(c,0,0,1,tau*i/24-.24*t);
    path(c,'M-53 -465 V-492 L-39 -506 H48 V-465Z',black);
    ray(c,-39,-486,31,-486,i%3?metal:col,9);
    const r=517+notes[i%12]*188+47*snare;
    ray(c,0,-517,0,-r,black,20);ray(c,0,-517,0,-r,silk[i%6],12);
    for(let j=0;j<5;j++)ray(c,10*j-39,-470,10*j-39,-479,white,2);
    c.restore();
  }
  rotor(c,183,-t*1.08-seat-.41*crank,white);
  spiral(c,122,t+.082*crank);
  c.restore();
  if(t>63.93){
    c.save();c.beginPath();c.arc(x,540,1170*ramp(63.93,64.65,t),0,tau);c.clip();
    paperCity(c,t);c.restore();
  }
}

export function lattice(c:Ctx,t:number) {
  const s=sound(t),p=invLerp(155.407,158.482,t),size=51;
  bed(c,s);
  const {kick,drive,hat}=rhythm(t),step=drive-strike('kick',155.02).travel;
  pose(c,960,569,1+.47*sin(p*PI),.14*sin(p*tau));
  c.transform(.91,.38,-.91,.38,0,0);
  for(let i=-13;i<=13;i++) for(let j=-13;j<=13;j++) {
    const d=Math.hypot(i,j),a=d*.88-t*4.1-step*.32;
    const h=12+(1+sin(a))**2*(1.12+s.body+.27*kick)*size;
    const hue=hat>.41&&sin(a)>.965?white:silk[mod(i+j,6)];
    pose(c,i*size,j*size);
    const b=size-6;
    path(c,`M0 ${b} l${-h} ${-h} h${b} l${h} ${h}Z`,'#3e4c50');
    path(c,`M${b} 0 l${-h} ${-h} v${b} l${h} ${h}Z`,'#1f2a30');
    rect(c,-h,-h,b,b,hue);c.restore();
  }
  c.restore();
}
