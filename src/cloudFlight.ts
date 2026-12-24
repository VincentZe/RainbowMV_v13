import * as T from 'three';
import { beacon, compassR, compassY, crown, flyingPorch, wrapFrieze } from './scenes/cloudsdale';
import { flightRenderer } from './starFlight';
import { temple } from './scenes/temple';
import { type Ctx, vGradient } from './draw';
import { bankBeat, pursuit } from './characters/pegasus';
import { rhythm } from './rhythm';
import { H, W, hash2, lerp, smooth } from './util';

// Brief surges of forward travel on the three kicks, with no stop in between.
function flightTime(t:number) {
  let push=0;
  for(const hit of [33.935,34.687,35.475]) {
    push+=.098*(smooth((t-hit+.12)/.28)-smooth((t-hit-.16)/.46));
  }
  return t+push;
}

// The compass on the pediment is both the flight target and the factory iris.
export function sight(t:number) {
  const travel=flightTime(t), left=Math.max(0,36.43-travel), lock=smooth((t-35.1)/.99);
  const s=1/(.013+.29*left+.16*left*left+.04*Math.max(0,left-.79)**3);
  const a=travel-bankBeat;
  const x=960+(389*Math.cos(3.1*a)-189*Math.sin(2.2*a))*(1-lock);
  const y=lerp(402+106*Math.sin(a*3.45)+131*smooth((t-34.65)/.72),540,lock);
  const roll=(.29*Math.sin(3.2*a-.71)-.042)*(1-lock);
  const yaw=(-.62+.13*Math.cos(5*a)+1.47*smooth((a-.73)/.97))*(1-smooth((t-35.05)/.72));
  const pitch=(.17+.17*Math.sin(3.65*a))*(1-smooth((t-35.11)/.66));
  return {x,y,s,roll,yaw,pitch,r:compassR*s};
}

const focal=1130;
const cam=new T.PerspectiveCamera(Math.atan(540/focal)*360/Math.PI,W/H,4,6700);
const pt=new T.Vector3();

function buildCity() {
  const gl=flightRenderer(),city=temple(1.65),world=new T.Scene(),pivot=new T.Group();
  const lens=new T.PerspectiveCamera(Math.atan(540/focal)*360/Math.PI,W/H,2,9000);
  world.add(pivot);pivot.add(city.group);city.group.position.y=compassY;
  return (c:Ctx,t:number,{x,y,s,roll,pitch,yaw}:ReturnType<typeof sight>)=>{
    lens.position.set(0,0,focal/s);
    pivot.position.set((x-960)/s,(540-y)/s,0);
    pivot.rotation.set(pitch,yaw,-roll,'ZXY');
    city.update(t,-1);gl.render(world,lens);c.drawImage(gl.domElement,0,0);
  };
}
let drawCity:ReturnType<typeof buildCity>|undefined;

// Sample a mote twice over the shutter, as in the opening. Log depth keeps
// the fast near layer populated while each mote accelerates past the lens.
function slipstream(c:Ctx,t:number,aim:ReturnType<typeof sight>,kick:number,hat:number) {
  const shutter=.087, prev=sight(t-shutter);
  const fade=1-smooth((t-35.96)/.28);
  if(!fade)return;
  const depth=(time:number)=>3.42*(flightTime(time)-bankBeat)+1.16*Math.max(0,time-35.39);
  const now=depth(t), delta=now-depth(t-shutter);
  const colors=['#fffbeb','#ffffff','#ffffff','#fff7cd','#87dffb','#c6acff'];
  c.save();
  for(let i=0;i<223;i++) {
    const fast=i%5===0, power=hash2(i,412), rate=.79+power*.44;
    const q=(hash2(i,74)+now*rate/3.04)%1;
    const d=91*Math.exp(3.04*q), theta=hash2(i,42)*Math.PI*2;
    const angle=theta+aim.roll, old=theta+prev.roll;
    const r=d*Math.exp(-delta*rate*(fast ? 2.15 : .34+power*.8));
    const x=aim.x+d*Math.cos(angle),y=aim.y+d*Math.sin(angle);
    const x0=lerp(aim.x,prev.x,.46)+r*Math.cos(old),y0=lerp(aim.y,prev.y,.46)+r*Math.sin(old);
    const dx=x-x0,dy=y-y0,len=Math.hypot(dx,dy);
    const alpha=smooth((d-260)/345)*(1-smooth((d-1430)/435));
    if(!alpha||len<1||Math.min(x0,x)>W||Math.max(x0,x)<0||Math.min(y0,y)>H||Math.max(y0,y)<0)continue;
    const w=(fast ? 5.2 : 1.6+.9*power)*(1+.24*kick+.14*hat)*(.44+d/1200);
    const nx=dy*w/len,ny=-dx*w/len;
    c.fillStyle=colors[i%colors.length];
    c.globalAlpha=fade*alpha*(fast ? .84 : .41+.42*power);
    c.beginPath();c.moveTo(x0,y0);c.lineTo(x+nx,y+ny);c.lineTo(x-nx,y-ny);c.fill();
    if(fast){
      c.globalAlpha*=.21;c.beginPath();c.moveTo(x0,y0);c.lineTo(x+nx*3,y+ny*3);c.lineTo(x-nx*3,y-ny*3);c.fill();
    }
  }
  c.restore();
}

// Long streamers of broken cloud skim the lower corners in alternating banks.
const scud=new Path2D('M-238 7C-172 0 -160 -43 -95 -29C-45 -94 49 -85 87 -45Q151 -63 197 -20C261 1 305 1 363 7Q273 22 170 19C124 47 81 43 48 30Q-28 61 -101 28Q-158 22 -238 7Z');
function nearClouds(c:Ctx,t:number,aim:ReturnType<typeof sight>) {
  const a=flightTime(t)-bankBeat;
  const fade=1-smooth((t-35.04)/.31);
  if(!fade)return;
  c.save();c.translate(aim.x,aim.y);c.rotate(aim.roll);
  for(let i=0;i<8;i++) {
    const age=a-(i*.29-.31), side=i%2===0?-1:1;
    if(age<0||age>1.02)continue;
    const k=1/(1.14-age), x=(348+hash2(i,13)*174)*k, y=(304+hash2(i,12)*146)*k;
    c.save();c.translate(side*x,y);c.scale(side*k,k);c.rotate(.22+.14*hash2(i,18));
    c.scale(.68+.34*hash2(i,21),.58+.32*hash2(i,22));
    c.globalAlpha=.89*smooth(age/.32)*fade;
    c.fillStyle='#efd7eb';c.translate(0,5);c.fill(scud);c.translate(0,-5);
    c.fillStyle=i%3?'#fffaee':'#fff4e3';c.fill(scud);
    c.restore();
  }
  c.restore();
}

function sun(c:Ctx,x:number,y:number,r:number) {
  c.save();c.translate(x,y);c.rotate(.55);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,'#fffee7');g.addColorStop(.15,'#fffbcbad');g.addColorStop(1,'#fff6af00');
  c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);
  c.scale(r,r);c.fillStyle='#fffdf2b0';c.fill(new Path2D('M-1.4 0Q-.05 .05 0 .47Q.04 .06 1.4 0Q.03 -.05 0 -.47Q-.05 -.05 -1.4 0Z'));c.restore();
}

export function flyway(c:Ctx,t:number) {
  const a=flightTime(t)-bankBeat, aim=sight(t), {x,y,s,roll}=aim,{kick,hat}=rhythm(t);
  const launch=smooth((t-34.94)/.73),steer=Math.sin(a*3.44-.42);
  c.fillStyle=vGradient(c,[[0,'#56d8f4'],[.48,'#a6eff7'],[.79,'#ffedcd'],[1,'#ffb4b0']]);c.fillRect(0,0,W,H);
  sun(c,x+260+290*steer,y-168,290+30*kick);
  const z=focal/s, dx=399*steer*(1-launch), dy=132*Math.cos(3*a)*(1-launch);
  cam.position.set(dx,dy,z);cam.updateMatrixWorld();
  function screen(px:number,py:number,pz:number) {
    pt.set(px,-py,pz).project(cam);
    return {x:pt.x*W/2+dx*s,y:-pt.y*H/2-dy*s,k:focal/(z-pz)};
  }
  c.save();c.translate(x,y);c.rotate(roll);
  // Three distances of scalloped clouds and backlit terraces pass the lens
  // at different rates. Project vector artwork so near pillars stay sharp.
  for(let j=0;j<3;j++) {
    for(let i=-8;i<=8;i++) {
      const p=screen(i*602,490+153*j+hash2(i,j)*306,-1000+j*464);
      const w=p.k*(456+180*hash2(i,25));
      c.fillStyle=['#fffef3','#f7e9f8','#fff4db'][j];
      c.beginPath();c.ellipse(p.x,p.y+w*.52,w,w*.91,0,0,Math.PI*2);c.fill();
    }
  }
  c.restore();
  (drawCity??=buildCity())(c,t,aim);
  c.save();c.translate(x,y);c.rotate(roll);
  // Return to vector ink when square to the pediment for a pixel-sharp dive.
  if(t>35.77){
    c.save();c.scale(s,s);c.translate(0,-compassY);c.lineJoin=c.lineCap='round';
    c.globalAlpha=smooth((t-35.77)/.1);wrapFrieze(c,t);crown.paint(c,t,-1);c.restore();
  }
  for(const [i,station] of [105,430,840,1240,1710,2130,2520,3100,3740].entries()) {
    if(z<=station+4)continue;
    for(const side of [-1,1]) {
      const p=screen(side*(525+hash2(i,side)*226),[349,274,377,239,340,228,301,269,324][i]+side*73,station);
      // A nearby colonnade can still clip a corner as the camera banks.
      const cx=x+p.x*Math.cos(roll)-(p.y-62*p.k)*Math.sin(roll);
      if(Math.abs(cx-W/2)>W/2+254*p.k)continue;
      c.save();c.translate(p.x,p.y);c.scale(p.k,p.k);flyingPorch(c,side);c.restore();
    }
  }
  c.restore();
  // Three close fly-bys mark the depth travelled, alternating shoulders.
  for(const [i,station] of [2620,1720,1095].entries()) {
    const side=i===1?1:-1, depth=z-station;
    if(depth<226||depth>1090)continue;
    const k=focal/depth, lateral=side*(448+25*i)*k;
    c.save();c.translate(960,540);c.rotate(roll*.78);
    c.translate(lateral,-233*k);c.scale(k,k);
    c.globalAlpha=smooth((1090-depth)/457);beacon(c,side);c.restore();
  }
  nearClouds(c,t,aim);
  slipstream(c,t,aim,kick,hat);
  pursuit(c,t);
  if(t>35.68) sun(c,x,y,213*Math.sin(Math.PI*smooth((t-35.68)/.58))+.01);
}
