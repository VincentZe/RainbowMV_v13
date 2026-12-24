import type { Ctx } from '../draw';
import { chord } from '../data';
import { invLerp, lerp } from '../util';
import { cos, dot, path, PI, pose, ramp, ray, ring, silk, sin, sound, tau, type Sound } from './design';
import { hammer, rhythm, type Rhythm } from './percussion';
import { cyan, label, metal, orange, rect, white } from './plant';
import { hall, hallProgress } from './space';
import { printTower } from './printTower';

const coal='#090f16', steel='#799099', dim='#30414b';

function bearing(c:Ctx,radius:number,angle:number,n:number) {
  ring(c,0,0,radius,coal,55);
  ring(c,0,0,radius+26,steel,2);
  ring(c,0,0,radius-24,white,3);
  pose(c,0,0,1,angle);
  for(let j=0;j<n;j++) {
    c.rotate(tau/n);
    ray(c,radius-16,0,radius+(j%5?-5:19),0,j%10?white:orange,j%5?1.8:5);
    if(j%5===2)ring(c,radius+10,0,5,steel,2);
  }
  c.restore();
}

// The feed comes in tangent to the drum. One path per dye keeps highlights
// moving continuously from the straight part of the run into the arc.
function feed(c:Ctx,s:Sound,r:Rhythm,notes:number[]) {
  const t=s.t, spread=ramp(43.16,44.692,t);
  const head=-2220+1091*invLerp(40.66,41.623,t)**1.6+1129*invLerp(41.623,42.581,t);
  const pressure=(k:number)=>Math.max(r.banks[k],Math.exp(-Math.abs(t-[41.623,42.581,43.914][k])*18));
  const wrap=ramp(42.581,43.908,t);
  c.save();c.beginPath();c.rect(-2220,-700,t<42.581?head+2220:2900,1900);c.clip();
  for(let i=0;i<silk.length;i++) {
    const j=i-2.5, radius=356-j*(18+16*spread), y=356-radius;
    const track=new Path2D();
    track.moveTo(-2220,0);
    track.bezierCurveTo(-2130,0,-2060,j*17,-1930,j*17);
    for(let k=0;k<3;k++){
      const x=-1480+k*351;
      const h=j*(18-15.6*pressure(k));
      track.bezierCurveTo(x-174,j*17,x-157,h,x-117,h);
      track.lineTo(x+117,h);track.quadraticCurveTo(x+145,h,x+176,j*17);
    }
    track.bezierCurveTo(-386,j*17,-348,y,0,y);
    if(wrap>0)track.arc(0,356,radius,-PI/2,PI*(-.5+1.97*wrap));
    path(c,track,coal,18+spread*9);
    path(c,track,silk[i],9+notes[i]*8+spread*6);
    for(const [k,hit] of [41.623,42.581,43.914,45.654].entries()){
      const age=t-hit;
      if(age<0||age>.42)continue;
      const pos=[740,1091,1442,2250][k]+3350*age;
      c.save();c.globalAlpha=1-ramp(.13,.42,age);
      c.setLineDash([96+78*age,8200]);c.lineDashOffset=-pos+i*7;
      path(c,track,white,10);c.restore();
    }
    c.save();c.setLineDash([29+63*r.hat,425+31*i-63*r.hat]);
    c.lineDashOffset=-t*342-r.turn*124-i*14;path(c,track,white,6+6*spread);c.restore();
  }
  c.restore();
  if(t>40.66&&wrap<1){
    const size=(69+48*spread)*ramp(40.66,41.15,t)*(1-ramp(.8,1,wrap));
    const a=wrap*1.97*PI;
    pose(c,head+356*sin(a),356*(1-cos(a)),1,a);
    ray(c,0,-size,0,size,white,13);ring(c,0,0,size*1.2,white,2);c.restore();
  }
  for(let k=0;k<3;k++) {
    const x=-1480+k*351, hit=pressure(k);
    const gap=14+(1-hit)*(100+notes[k]*129+41*(2-k));
    for(const side of [1,-1]) {
      hammer(c,x,-side*gap,301,side,silk[1+2*k],hit);
      pose(c,x,-side*(gap+171));
      rect(c,-117,-27,234,54,coal);path(c,'M-117 -27H117V27H-117Z',steel,2);
      label(c,-100,1,`P / 0${k+1}`,26,white);
      for(let i=0;i<8;i++)rect(c,17+i*11,-11,6,22,i<8*hit?orange:metal);
      c.restore();
    }
    if(hit>.12)for(let j=0;j<14;j++) {
      const a=tau*j/14, l=61+260*(1-hit);
      ray(c,cos(a)*l+x,sin(a)*l*.52,cos(a)*(l+131*hit)+x,sin(a)*(l+131*hit)*.52,j%2?white:orange,5*hit);
    }
  }
}

function drum(c:Ctx,s:Sound,r:Rhythm,notes:number[]) {
  pose(c,0,356);
  dot(c,0,0,503,coal);
  const tooth=[42.581,43.914,45.654].reduce((v,at)=>v+ramp(at-.047,at+.078,s.t),0);
  const spin=r.turn*PI/16+s.t*.14+tooth*PI/8;
  bearing(c,499,spin,150);
  for(let i=0;i<12;i++) {
    pose(c,0,0,1,i*tau/12+spin*.5);
    const end=545+notes[i]*180+r.backbeat*93;
    path(c,`M527 -22 H${end} l21 22 -21 22 H527Z`,dim);
    ray(c,532,0,end,0,i%3?silk[i%silk.length]:white,8);
    ray(c,end+9,-13,end+9,13,white,3);c.restore();
  }
  c.restore();
  feed(c,s,r,notes);
  pose(c,0,356);
  for(let j=0;j<16;j++) {
    pose(c,0,0,1,j*tau/16+spin);
    path(c,'M210 -24 L248 -17 L269 15 L222 31 Z',j%4?steel:orange);
    ray(c,266,0,464,0,coal,8);ray(c,269,0,465,0,white,1.6);
    rect(c,464,-16,11,32,j%4?white:orange);c.restore();
  }
  bearing(c,179,-spin,80);
  for(let j=0;j<8;j++) {
    pose(c,0,0,1,j*PI/4-spin*.5);
    const aperture=1-ramp(46.231,46.983,s.t);
    const x=143-(103-29*r.drive)*aperture;
    const blade=`M${x} -12 L147 -67 L147 53 L${x} ${x*.46}Z`;
    path(c,blade,dim);path(c,blade,white,1.8);
    ray(c,x+5,0,144,-53,j%2?orange:cyan,4);c.restore();
  }
  c.restore();
}

function mill(c:Ctx,s:Sound,r:Rhythm){
  const t=s.t, enter=ramp(40.53,41.623,t), run=ramp(41.55,44.45,t);
  const index=ramp(43.908,44.94,t), center=ramp(45.59,46.99,t);
  const dive=invLerp(46.78,47.771,t);
  const z=(2.96-1.83*enter-.22*run+.18*index+.32*center)*Math.exp(1.83*dive**2);
  const x=-2220+798*enter+639*run+516*index+267*center;
  const y=52*enter+98*run+185*index+21*center;
  const angle=-.18*enter+.33*index-.15*center-.42*dive*dive;
  pose(c,960,540,z,angle);c.translate(-x,-y);
  rect(c,-4000,-1800,7000,3900,coal);
  for(let k=-18;k<=18;k++) {
    ray(c,-3910,k*90,2230,k*90,dim,1);
    for(const side of [-1,1]) {
      const a=k*270, b=side*420;
      path(c,`M${a} ${b} l270 ${side*274} v${-side*274} l-270 ${side*274} Z`,dim,2);
      ray(c,a,b,a+270,b,steel,2);
    }
  }
  for(let j=-14;j<10;j++)ray(c,155*j,-1680,155*j,1850,dim,1);
  for(const side of [-1,1]){
    for(let j=0;j<9;j++) {
      const y=side*(143+j*26);
      path(c,`M-2390 ${y} H${-677+j*21} l${230+j*6} ${side*320} h1970`,j%3?dim:steel,1.5);
      dot(c,-677+j*21,y,4,white);
    }
  }
  if(t<44.9) {
    pose(c,-2220,0);
    bearing(c,432,t*.63,120);bearing(c,497,-t*.26,100);
    c.beginPath();c.arc(0,0,406,0,tau);c.clip();
    const scale=lerp(1/2.96,.76,ramp(40.53,40.96,t));
    c.scale(scale,scale);c.translate(-960,-540);
    hall(c,s,hallProgress(t),0);c.restore();
  }
  drum(c,s,r,chord(t));
  if(t>46.36){
    c.beginPath();c.arc(0,356,141*ramp(46.36,46.983,t),0,tau);
  }
  c.restore();
  if(t>46.36){
    c.save();c.clip();refinery(c,t,r);c.restore();
  }
}

// The mouth is clipped by the painted drum. These sleeves continue forward
// past that matte, with the last bearing clearing on the next downstroke.
function refinery(c:Ctx,t:number,r:Rhythm) {
  if(t>=48.35)return printTower(c,t,r);
  const arrival=ramp(46.36,46.983,t),lean=ramp(47.03,47.87,t);
  const travel=(t-46.983)*1.05+.47*Math.max(0,t-46.983)**2;
  const orbit=-.52*lean+.12*r.turn;
  const size=.24+.76*ramp(47.22,48.19,t);
  pose(c,960,540,size);c.translate(-960,-540);printTower(c,t,r);c.restore();
  // The last guide is closer than the barrel, so its highlight clears five frames later.
  if(t>48.02&&t<48.34){
    const u=ramp(48.02,48.34,t),a=orbit+.52;
    pose(c,960,540,1,a);c.globalAlpha=.9*sin(PI*u);
    for(let i=0;i<6;i++){
      c.rotate(tau/6);
      const near=318+818*u*u;
      ray(c,near,0,near*1.86,0,steel,24);
      ray(c,near,0,near*1.75,0,i%2?cyan:orange,8);
      ray(c,near,0,near*1.16,0,white,4);
    }
    c.restore();
  }
  // Reverse painter order: fill the annulus between consecutive races,
  // leaving a clear sightline onto the moving rails at the far end.
  for(let j=2;j>=0;j--){
    const depth=1.36+.384*j-travel;
    if(depth<=.068)continue;
    const radius=204/depth;
    if(radius>1510)continue;
    const offset=(1-j*.22)*sin(PI*lean);
    const x=960-63*offset,y=540+60*offset;
    const spin=orbit+(j%2?-1:1)*((t-46.983)*.47+.22*j);
    pose(c,x,y,radius/500,spin);
    // Deep blue bore, copper seams, alternating ceramic lugs and lit keys.
    const outside=j===0?Math.max(1600,630000/radius):Math.min(11500,500*depth/Math.max(.04,depth-.384)+105);
    const w=outside-498;
    ring(c,0,0,498+w*.5,j===1?'#1b3345':'#0e1e2c',w);
    for(let k=0;k<24;k++){
      c.rotate(tau/24);
      ray(c,501,0,outside,0,k%3?dim:steel,5);
      if(k%3===0)ray(c,516,13,outside,13*outside/516,j===1?cyan:orange,7);
    }
    ring(c,0,0,502,coal,85);ring(c,0,0,542,steel,6);ring(c,0,0,463,white,5);
    for(let k=0;k<12;k++){
      c.rotate(tau/12);
      path(c,'M-106 -535H104L78 -483H-76Z',k%3===0?steel:dim);
      dot(c,-65,-509,13,coal);dot(c,-65,-509,6,white);
      for(let n=0;n<5;n++)ray(c,n*19-27,-523,n*19-37,-494,k%3?steel:orange,8);
      ray(c,-105,-472,-30,-472,k%2?cyan:silk[(k/2+j)%6],8+arrival*5);
    }
    c.restore();
  }
}

export function production(c:Ctx,t:number) {
  const s=sound(t),r=rhythm(t);
  if(t<40.53){hall(c,s,hallProgress(t),0);return;}
  if(t<47.771)return mill(c,s,r);
  refinery(c,t,r);
}
