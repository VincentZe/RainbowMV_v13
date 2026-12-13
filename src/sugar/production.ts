import type { Ctx } from '../draw';
import { chord, pluck } from '../data';
import { invLerp, lerp } from '../util';
import { cos, dot, mod, path, PI, pose, ramp, ray, ring, silk, sin, sound, tau, type Sound } from './design';
import { hammer, rhythm, type Rhythm } from './percussion';
import { cyan, label, metal, orange, rect, turbine, white } from './plant';
import { circle, Draft, hall, type V } from './space';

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
  const wrap=ramp(42.581,43.908,t);
  c.save();c.beginPath();c.rect(-2220,-700,t<42.581?head+2220:2900,1900);c.clip();
  for(let i=0;i<silk.length;i++) {
    const j=i-2.5, radius=356-j*(18+16*spread), y=356-radius;
    const track=new Path2D();
    track.moveTo(-2220,0);
    track.bezierCurveTo(-2130,0,-2060,j*17,-1930,j*17);
    for(let k=0;k<3;k++){
      const x=-1480+k*351;
      const h=j*(18-14*r.banks[k]);
      track.bezierCurveTo(x-174,j*17,x-157,h,x-117,h);
      track.lineTo(x+117,h);track.quadraticCurveTo(x+145,h,x+176,j*17);
    }
    track.bezierCurveTo(-386,j*17,-348,y,0,y);
    if(wrap>0)track.arc(0,356,radius,-PI/2,PI*(-.5+1.97*wrap));
    path(c,track,coal,18+spread*9);
    path(c,track,silk[i],9+notes[i]*8+spread*6);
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
    const x=-1480+k*351, hit=r.banks[k];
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
  const spin=r.turn*PI/16+s.t*.14;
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
    hall(c,s,invLerp(39.514,41.91,t),0);c.restore();
  }
  drum(c,s,r,chord(t));
  if(t>46.36){
    c.beginPath();c.arc(0,356,141*ramp(46.36,46.983,t),0,tau);
  }
  c.restore();
  if(t>46.36){
    c.save();c.clip();refinery(c,s,r);c.restore();
  }
}

function bridge(d:Draft,x:number) {
  for(const z of [-6,7]) {
    d.line([x,-5,z],[x,6,z],steel,2);
    d.line([x,-5,z],[x-4,6,z],dim);
    d.line([x,6,z],[x-4,6,z],white,2);
    d.line([x,5.7,z],[x-4,5.7,z],orange,3);
  }
  d.line([x,6,-6],[x,6,7],steel);
}

// Start flat and fan into six different elevations. The last point of
// each rail is the front tangent of its corresponding rotor in world space.
function rails(d:Draft,s:Sound,r:Rhythm,pitch:number) {
  const t=s.t;
  for(let i=0;i<silk.length;i++) {
    const j=i-2.5, col=silk[i], k=r.banks[i%3], accent=Math.abs(pluck(t,i));
    const point=(x:number):V=>{
      const q=ramp(-22,-8,x), rise=ramp(-16,-3,x);
      return [x,j*pitch*q+(1-rise)*(.63*k+.34*accent),3.6+j*1.06*(1-q)];
    };
    const track=Array.from({length:81},(_,l)=>point(-40+l*.5));
    for(const dy of [-.21,.21])d.draw(track.map(([x,y,z])=>[x,y+dy,z]),steel,1.5);
    d.draw(track,coal,14);d.draw(track,col,6+accent*7);
    const stop=-12.5+j*.69, [x,y,z]=point(stop);
    const reach=.51+k*1.45+accent*.54;
    for(const side of [-1,1]) {
      const tip=x+side*reach, end=tip+side*2.1;
      d.plate([[tip,y-.14,z+.17],[tip+side*.23,y-.34,z+.17],[end,y-.34,z+.17],
        [end,y+.34,z+.17],[tip+side*.23,y+.34,z+.17],[tip,y+.14,z+.17]],coal,white,2);
      for(let l=0;l<6;l++) {
        const u=tip+side*(.33+l*.27);
        d.line([u,y-.19,z+.18],[u+side*.11,y+.19,z+.18],l===0?col:l<6*k?white:metal,8);
      }
    }
    for(let n=0;n<10;n++) {
      const u=mod(n*3.8+t*1.25+r.turn*1.49+i*.41,38)-38;
      if(Math.abs(u-stop)>reach-.16&&Math.abs(u-stop)<reach+2.5)continue;
      const [,a,b]=point(u), l=.29+.15*accent;
      const face=(h:number):V[]=>[[u-l,a+h,b-.21],[u+l,a+h,b-.21],[u+l,a+h,b+.21],[u-l,a+h,b+.21]];
      d.plate(face(-.13),coal,steel);
      for(const side of [-1,1]) {
        const edge=u+side*l;
        d.plate([[edge,a-.13,b-.21],[edge,a-.13,b+.21],[edge,a+.13,b+.21],[edge,a+.13,b-.21]],dim,white);
      }
      d.plate([[u-l,a-.13,b+.21],[u+l,a-.13,b+.21],[u+l,a+.13,b+.21],[u-l,a+.13,b+.21]],col,white);
      d.plate(face(.13),r.hat>.51?white:col,white);
    }
  }
}

function stack(d:Draft,s:Sound,r:Rhythm,pitch:number,clamp:number) {
  const t=s.t, spin=r.turn*.43+t*.48;
  for(let i=0;i<16;i++) {
    const a=tau*i/16,x=5*cos(a),z=5*sin(a);
    d.line([x,-8,z],[x,8,z],dim);
    d.draw(circle(5,-4.8,a,.29,10),steel,2);
  }
  for(const side of [-1,1]) {
    const y=side*(2.5*pitch+.65);
    for(let j=0;j<8;j++) {
      const a=tau*j/8, x=2.9*cos(a), z=2.9*sin(a);
      d.line([x,y,z],[x,side*13,z],coal,27);
      d.line([x,y,z],[x,side*13,z],steel,9);
      d.line([x,y,z],[x,y+side*(.4+3*clamp),z],orange,6);
    }
    d.draw(circle(4.3,y),white,3);d.draw(circle(4.45,y+side*.18),steel,2);
    for(let i=0;i<64;i++) {
      const a=tau*i/64+spin*.25;
      const radius=i%4?4.52:4.89;
      d.line([4.28*cos(a),y,4.28*sin(a)],[radius*cos(a),y,radius*sin(a)],i%4?white:orange,i%4?1.5:5);
    }
  }
  for(let i=0;i<silk.length;i++) {
    const y=(i-2.5)*pitch, angle=spin*(i%2?1:-1)+i, col=silk[i];
    d.draw(circle(3.6,y-.12),white,2);d.draw(circle(3.6,y),col,9+5*r.banks[i%3]);
    d.draw(circle(3.32,y),steel,2);d.draw(circle(.93,y),white,3);
    for(let j=0;j<12;j++) {
      const a=angle+tau*j/12;
      d.plate([...circle(3.22,y,a,.39,6),...circle(2.45,y,a+.39,-.39,6)],j%3?coal:white,white,1.6);
      if(j%3===0)d.line([cos(a),y,sin(a)],[2.58*cos(a),y,2.58*sin(a)],col,6);
    }
  }
}

function refinery(c:Ctx,s:Sound,r:Rhythm) {
  const t=s.t, track=ramp(46.94,50.85,t), load=ramp(50.13,53.913,t);
  const swing=ramp(52.92,56.48,t), press=ramp(56.21,57.569,t), seal=ramp(58.529,59.299,t);
  const x=-21+8*track+9*load+4*swing;
  const az=-1.21+.96*track+.22*load+1.14*swing-.93*press;
  const dist=8.2+3.3*track+4.6*load-3*swing-4.7*press-1.45*seal;
  const h=7.3-5.7*track+4.65*load+2.25*swing-8.49*press;
  const z=3.6-2.8*load-.8*swing;
  const d=new Draft(c,[x+dist*sin(az),h,z+dist*cos(az)],[x,0,z],-.24+.34*track-.1*load,49);
  rect(c,0,0,1920,1080,coal);
  for(let i=-28;i<=28;i++) {
    d.line([i-6,-5,-28],[i-6,-5,28],dim,1.2);d.line([-41,-5,i],[24,-5,i],dim,1.2);
  }
  for(let i=-6;i>=-34;i-=4)bridge(d,i);
  const pitch=(1.06-.51*press)*(1-.57*r.drive)*(1-.76*seal);
  stack(d,s,r,pitch,press);
  rails(d,s,r,pitch);
}

// The last pair of dies is also the matte: on contact the material inside
// the gap changes from the compressed stack to the candy rotor.
function dies(c:Ctx,s:Sound,r:Rhythm) {
  const t=s.t, open=ramp(59.299,60.065,t), fall=ramp(56.39,57.569,t);
  const gap=(1-fall)*677+fall*(1-r.drive*.72)*(238-238*ramp(59.1,59.299,t))+580*open;
  for(const side of [-1,1]) {
    pose(c,960,540+side*gap);c.scale(1,side);
    rect(c,-1000,0,2000,620,coal);
    for(let j=-4;j<=4;j++) {
      const x=231*j;
      rect(c,x-93,144,186,470,dim);
      for(const dx of [-96,-60,60,96])ray(c,x+dx,137,x+dx,590,steel,3);
      for(let k=0;k<12;k++)rect(c,x-39,180+k*33,78,14,k<r.drive*12?orange:coal);
      rect(c,x-106,83,212,66,metal);ring(c,x-79,115,10,white,3);ring(c,x+79,115,10,white,3);
      for(let k=-3;k<=3;k++)ray(c,x+15*k-7,97,x+15*k+7,132,orange,7);
    }
    silk.forEach((col,j)=>rect(c,320*(j-3)+3,7,314,20,col));
    ray(c,-960,1,960,1,white,5);ray(c,-960,76,960,76,steel,3);
    for(let j=-48;j<=48;j++)ray(c,j*20,35,j*20,j%5?48:68,white,j%5?2:4);
    c.restore();
  }
}

export function production(c:Ctx,t:number) {
  const s=sound(t),r=rhythm(t);
  if(t<40.53) return hall(c,s,invLerp(39.514,41.91,t),0);
  if(t<47.771)return mill(c,s,r);
  if(t<59.299)refinery(c,s,r);
  else turbine(c,s);
  if(t>56.39 && t<60.065)dies(c,s,r);
}
