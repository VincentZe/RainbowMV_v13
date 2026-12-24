import type { Ctx } from '../draw';
import { bodyWave, chase, flightWing, profile, rearTailAngle, scout, sideTailAngle } from './pegasusArt';
import { hash2, lerp, smooth } from '../util';

const dyes=['#fa5065','#ff923c','#ffdf59','#55d39c','#4397f8','#9458d1'];
const spark=new Path2D('M0 -1Q.08 -.1 .75 0Q.09 .1 0 1Q-.07 .13 -.75 0Q-.09 -.1 0 -1Z');
const phase=(t:number)=>2*Math.PI*(t-31.1)/.769;
export const bankBeat=33.141;

// The tail stays opaque in front of the wake. Parameter u goes back in time.
type Edge=(u:number,v:number)=>[number,number];
function ribbon(c:Ctx,t:number,edge:Edge,vertical:boolean) {
  c.save();c.lineCap='round';c.lineJoin='round';
  const sprint=smooth((t-32.26)/.58);
  // Travel is integrated so there is no change of phase on acceleration.
  const elapsed=Math.max(0,t-32.26), run=Math.min(.58,elapsed);
  const flow=610*(t-30)+1780*run*(elapsed-run*.5)+Math.max(t-35.475,0)*810;
  function thread(v:number) {
    c.beginPath();for(let j=0;j<=80;j++)c.lineTo(...edge(j/80,v));c.stroke();
  }
  for(const [i,color] of dyes.entries()) {
    c.beginPath();
    for(let j=0;j<=80;j++)c.lineTo(...edge(j/80,i-3));
    for(let j=80;j>=0;j--)c.lineTo(...edge(j/80,i-1.95));
    c.fillStyle=color;c.fill();
    c.save();
    c.strokeStyle='#fffcd450';c.lineWidth=vertical ? 2 : 1;thread(i-2.88);
    c.setLineDash([51+i*5,39,10,166+i*13]);
    c.lineDashOffset=-flow*(.91+.035*i)+i*123;
    c.strokeStyle=vertical ? '#fffdf2eb' : '#fffbd699';c.lineWidth=vertical ? 4.5 : 2.2;
    thread(i-2.58);
    if(vertical){c.lineWidth=1.5;c.lineDashOffset+=22;thread(i-2.41);}
    c.restore();
  }
  if(sprint>0) {
    c.save();c.globalAlpha=.67*sprint;
    for(const sign of [-1,1])for(let i=0;i<3;i++) {
      c.strokeStyle=i===1?'#fffef2':dyes[sign<0?0:5];
      c.lineWidth=i===1?3:1.7;c.setLineDash([132,37,48,119+i*45]);
      c.lineDashOffset=-flow*(1+.09*i)+sign*103;
      c.beginPath();for(let j=0;j<=80;j++){
        const u=j/80, drift=.24+.35*i+.44*Math.sin(u*5-3*t+sign+i);
        c.lineTo(...edge(u,sign*(3+smooth(u*5)*drift)));
      }c.stroke();
    }
    c.restore();
  }
  c.fillStyle='#fffce8';
  for(let i=0;i<46;i++) {
    const u=(hash2(i,29)+flow*(vertical ? .00121 : .00083))%1;
    const [x,y]=edge(u,(hash2(i,71)-.5)*8);
    const r=(i%5?4:12)*Math.sin(Math.PI*u);
    c.save();c.translate(x,y);c.scale(r,r);c.fill(spark);c.restore();
  }
  c.restore();
}

// Separate arrivals, glide lengths and wing cycles keep the two groups apart.
const herd=[
  {start:29.71,speed:659,y:388,size:.79,pose:1,color:'#8b83c2',lift:28,hz:.85},
  {start:29.96,speed:614,y:410,size:1.01,pose:0,color:'#e38ca7',lift:57,hz:1.17},
  {start:30.61,speed:470,y:313,size:.68,pose:2,color:'#928ac6',lift:30,hz:1.38},
  {start:30.86,speed:686,y:393,size:1.34,pose:2,color:'#56b7b8',lift:85,hz:.94},
];
export function flock(c:Ctx,t:number) {
  for(let i=0;i<herd.length;i++) {
    const {start,speed,y,size,pose,color,lift,hz}=herd[i];
    const a=t-start,x=-98+a*speed;
    if(x< -140||x>2160)continue;
    const arc=2.14*a+1.9*i;
    const climb=i===0 ? smooth((x-1280)/370) : 0;
    c.save();c.translate(x,y+lift*Math.sin(arc)-11*a-134*climb);
    c.rotate(.075+lift*2.14*Math.cos(arc)/speed-.33*Math.sin(climb*Math.PI));c.scale(size,size);
    scout(c,phase(t)*hz+i,pose,color);c.restore();
  }
}

// A level crest, one dip into the near cloud bank and a pull-up on the snare.
function altitude(t:number) {
  return 762-207*smooth((t-30.09)/.76)+260*smooth((t-30.98)/.63)
    -236*smooth((t-31.61)/.63)+89*smooth((t-32.19)/.32)-254*smooth((t-32.51)/.72);
}

function sidePose(t:number) {
  const a=t-30.08, pass=smooth((t-32.34)/.96);
  const x=-360+1390*(1-Math.exp(-1.6*Math.max(a,0)))+122*a+pass*1090;
  const y=altitude(t)+11*Math.sin(phase(t));
  const roll=(altitude(t+.15)-altitude(t-.04))*.00183-.045-.113*pass;
  const s=.84+.5*smooth(a/.87)+.11*Math.sin(3.3*a)+1.07*pass;
  return {x,y,roll,s};
}

const sideScale=.391;
// The closest glints streak past horizontally before the wing takes the lens.
function crosswind(c:Ctx,t:number) {
  const a=t-32.32;
  if(a<=0)return;
  const rush=smooth(a/.29);
  c.save();c.translate(960,540);c.rotate(-.045-.12*rush);
  for(let i=0;i<32;i++) {
    const near=hash2(i,120),d=(.53+a)*a*(1570+1330*near);
    const x=1920-((hash2(i,121)*3350+d)%3350),y=hash2(i,122)*965-425;
    const w=(95+near*314)*rush,h=.8+near**3*5;
    c.globalAlpha=rush*(.23+.49*near);
    c.fillStyle=i%6===1?'#ffd29e':'#fff';
    c.beginPath();c.moveTo(x-w,y);c.lineTo(x,y-h);c.lineTo(x+w*.32,y);c.lineTo(x,y+h);c.fill();
  }
  c.restore();
}

export function sideFlight(c:Ctx,t:number) {
  const {x,y,roll,s}=sidePose(t);
  if(x< -372)return;
  crosswind(c,t);
  // The tail at x=485 spans about 149 drawing units. Keep the wake at 86%
  // of that width all the way back, including through the dive.
  const width=128*sideScale*s/6;
  const path=Array.from({length:81},(_,j)=>{
    const u=j/80, time=t-1.04*u, p=sidePose(time);
    const tail=p.roll+sideTailAngle(phase(time));
    const scale=sideScale*p.s;
    const back=35-bodyWave(918,phase(time));
    const dockX=p.x-scale*(282*Math.cos(p.roll)-back*Math.sin(p.roll));
    const dockY=p.y-scale*(282*Math.sin(p.roll)+back*Math.cos(p.roll));
    return { x:dockX-scale*(433*Math.cos(tail)+50*Math.sin(tail))-1960*u,
      y:dockY+scale*(-433*Math.sin(tail)+50*Math.cos(tail))+75*u*Math.sin(7*u-4*t) };
  });
  // Match the tail tangent at the join, then ease back into the past poses.
  const tangent=Math.tan(roll+sideTailAngle(phase(t))-.06);
  for(const p of path) {
    const dx=path[0].x-p.x;
    p.y=lerp(path[0].y-dx*tangent,p.y,smooth(dx/(620*sideScale*s)));
  }
  ribbon(c,t,(u,v)=>{
    const k=u*80, i=Math.min(79,Math.floor(k)), f=k-i;
    const a=path[i], b=path[i+1];
    return [lerp(a.x,b.x,f),lerp(a.y,b.y,f)-v*width];
  },false);
  c.save();c.translate(x,y);c.rotate(roll);c.scale(sideScale*s,sideScale*s);c.translate(-1200,-530);
  profile(c,phase(t),true);c.restore();
}

export function wingPass(c:Ctx,t:number) {
  const q=(t-bankBeat)/.197;
  if(Math.abs(q)>=1)return;
  const size=29-26*q*q;
  c.save();c.translate(960+q*8100,540-490*q);c.rotate(-.42-.34*q);
  c.scale(size,size);c.translate(-1106,-449);c.lineJoin=c.lineCap='round';
  flightWing(c,0);c.restore();
}

function bankPose(t:number) {
  const a=t-bankBeat, q=Math.max(0,(t-34.88)/.77), rise=smooth(q);
  const steer=Math.sin(a*3.49-.42);
  const x=lerp(948+207*steer,729,rise)+1320*q*q/(.34+q);
  const y=lerp(675+92*Math.cos(a*4.65),738,rise)-1120*q*q;
  const roll=lerp(.39*Math.cos(a*3.49),.81,smooth(q*1.55));
  const s=(.91+.15*Math.cos(a*4.65)+.43*(1-smooth(a/.43)))*(1-.46*rise);
  return {x,y,s,roll};
}

// A strip of past tail joints instead of a cone fixed to the screen. Once
// the flier banks over the cornice the wake follows it up, one span later.
export function wakePoint(t:number,u:number) {
  const climb=smooth((t-34.93)/.77), whip=smooth((t-35.58)/.77);
  // Keep the first span tangent to the hair before letting the bank pull it sideways.
  const drift=smooth(u/.43), time=t-u*(.48+.31*climb)*lerp(drift,1,climb);
  const {x,y,s,roll}=bankPose(time);
  const scale=.535*s, tail=roll+rearTailAngle(phase(time)-phase(33.57));
  // (723, 1412) in the rear drawing, measured from its (709, 890) pivot.
  const ox=x+scale*(8*Math.cos(roll)-118*Math.sin(roll)+14*Math.cos(tail)-522*Math.sin(tail));
  const oy=y+scale*(8*Math.sin(roll)+118*Math.cos(roll)+14*Math.sin(tail)+522*Math.cos(tail));
  const sweep=lerp(568*(.21-Math.sin(tail)),181*Math.sin(t*3.5-u*3.2)-roll*417,drift);
  return {
    x:ox+u*lerp(sweep,-735,climb)
      +climb*(212*Math.sin(Math.PI*u)-820*u**3),
    y:oy+u*((568+351*u)*(1-.71*climb)-1450*whip)+112*climb*Math.sin(Math.PI*u),
    width:(12.1*s+u*(97+44*u)*lerp(.32,1,drift)*(1-.74*climb))*(1-.9*whip),
  };
}

export function pursuit(c:Ctx,t:number) {
  if(t>36.35)return;
  const {x,y,s,roll}=bankPose(t);
  const scale=.535*s, q=phase(t)-phase(33.57);
  const path=Array.from({length:81},(_,j)=>wakePoint(t,j/80));
  ribbon(c,t,(u,v)=>{
    const k=u*80,i=Math.min(79,Math.floor(k)),f=k-i;
    const a=path[i],b=path[i+1],h=path[Math.max(0,i-1)];
    const angle=Math.atan2(h.x-b.x,b.y-h.y);
    const w=v*lerp(a.width,b.width,f);
    return [lerp(a.x,b.x,f)+w*Math.cos(angle),lerp(a.y,b.y,f)+w*Math.sin(angle)];
  },true);
  if(y< -480)return;
  c.save();c.translate(x,y);c.rotate(roll);c.scale(scale,scale);c.translate(-701,-772);
  chase(c,q);c.restore();
}
