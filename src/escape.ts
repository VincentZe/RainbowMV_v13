import { land, rhythm, strike } from './rhythm';
import { Ctx, hazard, vGradient } from './draw';
import { H, W, hash2, rgba, smooth } from './util';
import { six, type } from './spectrum';
import { pool, print, reel } from './celluloid';

const dark = '#07111c', ice = '#7fedf8', amber = '#ffba61', alarm = '#ff4429';

// Both the sprockets and the gantries are projected from the same travelling strip.
export function race(c: Ctx, t: number) {
  const a = t - 124.65, {kick:k,snare,drive,hat,bass}=rhythm(t);
  const bank = Math.sin(a*1.06), close = smooth((a-2.58)/0.95)-smooth((a-5.3)/1.26);
  const turn = smooth((a-6.04)/1.51)-smooth((a-8.95)/1.12), sprint = smooth((a-10.21)/1.98);
  const advance = a*1.64 + 0.77*(drive-strike('kick',124.51).travel) + 6*sprint;
  const crossOver=land(t-128.308,1.67)-land(t-130.807,1.75);
  const slip=land(t-133.882,1.24);
  const horizon = 244+129*turn-81*close+48*Math.cos(a*1.62);
  const vx = 960+263*bank-218*turn;
  const path = (d: number) => {
    const s = 2.65 / Math.max(0.52,d+0.54);
    const x = vx+(173*Math.sin(a*1.51+d*0.63)-325*bank+267*turn)*s;
    return {x, y:horizon+498*s, s};
  };
  c.fillStyle=vGradient(c,[[0,'#06111c'],[0.56,'#24425c'],[1,'#081520']]); c.fillRect(0,0,W,H);
  c.save(); c.translate(960,540); c.rotate(-0.15*bank+0.19*turn+0.18*sprint+0.058*snare); c.translate(-960,-540);
  pool(c,vx,horizon,794,turn>0.5?alarm:ice,0.37+k*0.23);
  for(let i=-10;i<=10;i++) {
    const x = vx+i*178-70*Math.sin(a*0.7), h=hash2(i,143)*390;
    c.fillStyle='#0c1b2b'; c.fillRect(x,horizon+76-h,151,1550);
    c.fillStyle='#204257'; c.fillRect(x+18,horizon+24-h,24,1520);
    c.fillStyle=ice; c.fillRect(x+26,horizon+13-h,7,19);
    for (let j=0;j<11;j++) {c.fillStyle=j%4?amber:alarm; c.fillRect(x+57,horizon+101-h+j*39,34+58*hash2(i,j),5);}
  }
  for (let i=0;i<66;i++) {
    const distance = ((hash2(i,14)+advance*0.055)%1)**2, dir = i*2.4;
    const l=28+distance*(995+630*hash2(i,17));
    c.strokeStyle=rgba(i%4?ice:amber,distance*(0.33+0.66*hat)); c.lineWidth=1+5*distance;
    c.beginPath(); c.moveTo(vx+l*Math.cos(dir),horizon+l*Math.sin(dir));
    c.lineTo(vx+l*(1.12+sprint+0.41*k)*Math.cos(dir),horizon+l*(1.12+sprint+0.41*k)*Math.sin(dir)); c.stroke();
  }
  const band = (near: number, far: number, left: number, right: number, tint: string) => {
    const p=path(near), q=path(far);
    c.fillStyle=tint; c.beginPath(); c.moveTo(p.x+p.s*left,p.y); c.lineTo(q.x+q.s*left,q.y);
    c.lineTo(q.x+q.s*right,q.y); c.lineTo(p.x+p.s*right,p.y); c.closePath(); c.fill();
  };
  const travel = Math.floor(advance);
  for (let i=travel+42;i>=travel;i--) {
    const d=i-advance;
    if(d+1<0.33) continue;
    for(let j=0;j<6;j++) {
      const n=d+j/6;
      band(n,n+0.17,-655,655,dark);
      band(n,n+0.17,-531,531,i%3===0?'#23526b':'#16394d');
      for(const side of [-1,1]) {
        band(n,n+0.17,642*side,655*side,i%4?ice:alarm);
        band(n+0.028,n+0.14,564*side,620*side,'#ffe7ae');
      }
    }
    band(d,d+0.056,-549,549,'#020813');
    band(d+0.07,d+0.085,-524,524,ice);
    const p=path(d+0.5);
    c.save(); c.translate(p.x,p.y); c.scale(p.s,p.s*Math.min(0.77,p.s*0.7));
    print(c,String(i+13).padStart(3,'0'),0,0,132,'#508197',450,true); c.restore();
  }
  function gantry(i: number,d: number) {
    const p=path(d), accent=alarm;
    c.save(); c.translate(p.x,p.y); c.scale(p.s,p.s);
    for (const side of [-1,1]) {
      c.fillStyle=dark; c.fillRect(side*753-92,-999,184,1780);
      c.fillStyle=accent; c.fillRect(side*696-10,-928,20,1630);
      reel(c,side*850,-250,210,side*advance*0.48,accent);
    }
    c.fillStyle=dark; c.fillRect(-846,-998,1692,316);
    hazard(c,-840,-723,1680,37,0,accent,dark);
    const sign=t>133.882?'04 / 06':i%2?'05 / 06':'MISSING';
    type(c,sign,0,-854,1000,183,accent);
    for(const side of [-1,1]) print(c,'13',side*714,-852,117,'#ffebc6',170,true);
    c.restore();
  }
  const gate = Math.floor(advance/5.56);
  for(let i=gate+4;i>=gate+1;i--) {
    const d=i*5.56-advance;
    if(d>2.23) gantry(i,d);
  }
  // A second empty splice propagates towards the lens. Neither tape re-seats.
  const pitch=61+18*bass+17*k;
  const curve=(z:number)=>Math.sin(a*2.1+z*0.55)*(88+67*turn);
  function rail(i:number,d:number) {
    const p=path(d), lane=(i-2.5)*pitch+curve(d);
    const free=i===5?1:i===4?smooth((slip-.62*(1-d/13.6))/.38):0;
    const wave=d*.79+a*2.44+(i===4?2.2:0);
    const swing=(i===4?-1:1)*(318-667*crossOver+157*Math.sin(wave))*free;
    const lift=free*(135+121*Math.cos(wave*0.89)+147*crossOver+76*k);
    return {x:p.x+p.s*(lane+swing),y:p.y-lift*p.s,w:(27+free*(25+12*Math.sin(wave)))*p.s};
  }
  for(let j=0;j<68;j++) {
    const d=j/5, x=2.5*pitch+curve(d);
    if((j+Math.floor(advance*5))%4<2) {
      band(d,d+0.2,x-22,x+22,'#a2b1ba');
      if(slip>0)band(d,d+.2,x-pitch-22,x-pitch+22,'#a2b1ba');
    }
  }
  for(let i=0;i<6;i++) {
    const points=Array.from({length:137},(_,j)=>rail(i,j/10));
    function web(left:number,right:number,tint:string) {
      c.fillStyle=tint; c.beginPath();
      for (const p of points) c.lineTo(p.x+p.w*left,p.y);
      for (let j=points.length-1;j>=0;j--) {
        const p=points[j]; c.lineTo(p.x+p.w*right,p.y);
      }
      c.closePath();c.fill();
    }
    web(-1,1,six[i]); web(-0.82,-0.75,'#ffffffaa'); web(0.7,1,'#20124949');
  }
  const nearest=(gate+1)*5.56-advance;
  if(nearest<=2.23) gantry(gate+1,nearest);
  c.restore();
}
