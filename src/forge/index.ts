import * as T from 'three';
import type { Ctx } from '../draw';
import { pressLine } from '../pressLine';
import { rhythm } from '../rhythm';
import { flightRenderer, offlineExposure } from '../starFlight';
import { cos, PI, ramp, sin, tau } from '../sugar/design';
import { W, H, hash2 } from '../util';
import { insignia } from './emblem';
import { mill, bendX, glazeX, stampX } from './mill';
import { lettering } from './lettering';

// The cassette fills the lens at the first mark. Pull along the conductors,
// skim the drum, then follow the three dies rightwards in the same room.
const marks=[
  [94.467,0,3.26,6, 0,0,5.99,0,61],
  [94.707,-.88,2.54,8.9, .54,.09,3.73,-.153,68],
  [95.07,-4.9,2.82,8.63, -.72,2.48,.72,-.141,52],
  [95.45,-2.41,1.77,8.68, -.14,2.24,1.03,-.059,45],
  [96.11,1.84,2.07,7.98, .15,1.71,1.2,.051,42],
  [96.49,3.44,2.94,8.22, .15,1.49,.95,.135,44],
  [96.89,4.58,5.19,6.22, 5.97,3.63,.31,.252,52],
  [97.31,7.96,2.67,6.29, 9.73,2.34,.74,-.11,46],
  [97.67,11.73,3.31,5.47, 13.55,1.44,.18,-.21,52],
  [97.96,12.11,-.36,5.82, 12.41,.04,.33,.054,48],
  [98.21,13.47,.34,5.74, 13.62,.28,.29,.213,53],
  [98.53,16.72,-.16,5.17, 15.47,-1.12,.26,.063,49],
  [98.91,16.08,-2.74,8.87, 13.98,-.52,.61,-.132,52],
  [99.36,12.42,-2.64,8.06, 13.73,-.87,.72,-.081,50],
  [99.79,13.84,.62,9.68, 14.15,-.81,.23,.054,48],
  [100.044,14.67,1.13,8.9, 14.45,-.61,0,.123,49],
  [100.39,22.22,1.03,4.76, 24.71,1.33,0,.298,61],
  [100.77,29.64,-.45,4.42, 28.2,.44,.08,-.174,49],
  [101.09,29.46,1.05,3.99, 27.69,.03,0,-.098,46],
  [101.64,26.05,2.13,7.18, 27.77,.57,.17,.075,53],
  [102.25,27.64,-.73,8.64, 28,0,.19,.046,49],
  [102.69,29.96,-1.32,7.73, 28.17,.08,.35,-.083,51],
  [103.19,28.76,.17,3.9, 27.91,.14,.08,-.291,47],
  [103.56,26.73,.33,4.24, 26.9,-.42,.27,-.083,48],
  [104.13,26.49,2.03,6.29, 27.6,.96,.13,.108,49],
  [104.64,24.69,-.76,7.19, 26.06,.46,.58,-.095,51],
  [105.15,30.67,1.6,7.59, 29.46,.05,.33,.144,51],
  [105.59,29.57,-1.4,10.12, 28.4,.09,.38,.072,48],
  [105.96,28.22,-.72,9.58, 28.13,0,.7,.025,48],
  [106.21,27.63,-.42,6.84, 28,0,1,-.014,48],
  [106.56,32.61,1.46,6.33, 34.87,.04,.54,-.26,59],
  [107.15,39.17,3.08,10.18, 41.3,1.71,.05,-.069,48],
  [107.78,38.17,1.4,9.6, 40.2,.26,.13,-.102,49],
  [108.36,43.74,-1.21,11.71, 42.31,.06,.19,.077,49],
  [108.94,45.16,-2.25,9.61, 42.51,.13,.36,.124,52],
  [109.53,43.17,3.13,11.07, 42.26,3.17,1.19,.061,49],
  [109.97,40.17,2.2,10.14, 41.52,3.07,1.24,-.073,51],
  [110.23,39.51,1.12,9.15, 41.17,1.28,.91,-.116,49],
  [110.84,42.82,-1.09,8.62, 42.09,.44,.84,.052,47],
  [111.13,43.65,-1.12,8.33, 42.11,.21,1.4,.079,46],
  [111.394,42.38,-.41,9.17, 42,.07,1.39,-.039,50],
  [111.71,41.23,.56,11.87, 42,.24,.88,-.12,49],
  [112.056,42.26,.36,11.39, 42,.02,1.41,.028,48],
  [112.345,42.69,-.23,10.39, 42,.03,1.86,.21,51],
];
const flight=new T.CubicInterpolant(marks.map(k=>k[0]),marks.flatMap(k=>k.slice(1)),8);
const strikes=[95.433,97.949,98.508,100.041,104.654,105.153,106.209,109.856,110.239,110.82,111.393];
function pose(cam:T.PerspectiveCamera,t:number,kick:number){
  const [x,y,z,u,v,w,bank,lens]=flight.evaluate(t);
  const a=t-strikes.reduce((last,hit)=>hit<=t?hit:last,0),jolt=sin(71*a)*Math.exp(-a*13);
  cam.position.set(x,y+.142*jolt,z);cam.lookAt(u,v,w);cam.rotateZ(bank+.011*jolt);
  cam.fov=lens-.91*kick;cam.updateProjectionMatrix();
}

function position(parts:ReturnType<typeof insignia>,t:number){
  const {crest,bolt,cloud}=parts;
  const shuttle=ramp(106.22,107.71,t),register=ramp(107.86,108.68,t);
  const turn=ramp(109.21,109.99,t),eject=ramp(111.476,111.779,t),out=ramp(112.052,112.313,t);
  // Lift clear of the platen for both half turns. On release the part
  // overshoots its presentation point, then settles into the camera axis.
  const lift=1.51*sin(PI*shuttle)+2.11*sin(PI*turn)+2.43*ramp(111.465,111.632,t)-.97*ramp(111.632,111.842,t);
  crest.position.set(stampX+.55*out,-2.36*out,.04+lift+10.27*out);
  crest.rotation.set(-.11*sin(eject*PI),PI*(turn+eject),-.11*sin(eject*PI)+.24*out);
  bolt.position.set((bendX-stampX)*(1-shuttle)+1.32*(shuttle-register),-1.63*(shuttle-register),.12*sin(PI*register));
  cloud.position.set((glazeX-stampX)*(1-shuttle)-1.14*(shuttle-register),-2.04*(1-shuttle)+.71*(shuttle-register),.19);
  bolt.rotation.z=.41*(shuttle-register);cloud.rotation.z=-.34*(shuttle-register);
  cloud.visible=t>=100.16;
  parts.update(t);
}

// Quench jets follow the die axis even while the camera banks past it.
function vent(c:Ctx,cam:T.PerspectiveCamera,x:number,age:number,final:boolean){
  const y=final?-1.13:0,z=final?3.91:1.13;
  const a=new T.Vector3(x,y,z).project(cam),b=new T.Vector3(x+1,y,z).project(cam);
  const dx=(b.x-a.x)*W/2,dy=(a.y-b.y)*H/2;
  if(a.z>1||a.z<0||Math.abs(a.x)>2.5)return;
  c.save();c.translate((1+a.x)*W/2,(1-a.y)*H/2);c.transform(dx,dy,-dy,dx,0,0);
  const flash=1-ramp(0,.122,age),reach=(final?5.1:3.5)*(1.1-.51*flash);
  const edge=c.createLinearGradient(-reach,0,reach,0);
  edge.addColorStop(0,'#ff722000');edge.addColorStop(.5,'#fff1af');edge.addColorStop(1,'#ff722000');
  c.globalAlpha=flash;c.fillStyle=edge;c.fillRect(-reach,-.027,2*reach,.054);
  for(const s of [-1,1])for(let i=0;i<28;i++){
    const q=age-.076*hash2(i,2);if(q<=0||q>=.33)continue;
    const speed=hash2(i,s+8),drift=hash2(i,13)-.5,r=.034+q*(.62+speed);
    const u=s*((final?2.65:1.54)+q*(3.4+9*speed)),v=q*drift*2.8-3.26*q*q;
    const puff=c.createRadialGradient(u,v,0,u,v,r);
    puff.addColorStop(0,'#c1efff');puff.addColorStop(1,'#b1e7ff00');
    c.fillStyle=puff;c.globalAlpha=.19*(1-ramp(.04,.33,q));c.fillRect(u-r,v-r,r*2,r*2);
  }
  c.restore();
}

function sparks(c:Ctx,t:number,cam:T.PerspectiveCamera){
  c.save();c.globalCompositeOperation='lighter';
  for(let k=0;k<strikes.length;k++){
    const a=t-strikes[k];if(a<0||a>.54)continue;
    const x=k===0?0:k<4?bendX:k<7?glazeX:stampX;
    const final=k===strikes.length-1;
    if(final||k===3||k===6)vent(c,cam,x,a,final);
    const point=new T.Vector3(x+(k===1||k===4?-1:k===2||k===5?1:0),final?-1.13:k===2?-1.31:0,final?3.9:1.17).project(cam);
    const px=(1+point.x)*W/2,py=(1-point.y)*H/2;
    const fog=c.createRadialGradient(px,py,0,px,py,final?1120:610);
    fog.addColorStop(0,'#ffce8b');fog.addColorStop(.32,'#ff47156e');fog.addColorStop(1,'#ff321100');
    c.globalAlpha=Math.exp(-11*a);c.fillStyle=fog;c.fillRect(0,0,W,H);
    for(let j=0;j<(final?238:74);j++){
      const b=hash2(j,k+17),angle=tau*hash2(j,k),speed=(final?4400:2880)*(.19+.81*b);
      const d=40+speed*a,len=(14+b*81)*(1-ramp(.14,.49,a));
      const u=px+d*cos(angle),v=py+d*sin(angle)+1341*a*a;
      c.globalAlpha=1-ramp(.05,.19+.35*b,a);c.beginPath();c.moveTo(u,v);
      c.lineTo(u-len*cos(angle),v-len*(sin(angle)+.62*a));c.lineWidth=1+3*hash2(18,j);
      c.strokeStyle=j%4?'#ff6726':'#ffe59e';c.stroke();
    }
  }
  c.restore();
}

function build(){
  const gl=flightRenderer(),world=new T.Scene(),cam=new T.PerspectiveCamera(49,W/H,.065,90),shutter=cam.clone();
  const sky=new T.Color('#071123');world.fog=new T.FogExp2(sky,.034);
  world.background=sky;
  const works=mill(world),parts=insignia(world),words=lettering(world,works);
  const key=new T.DirectionalLight(0xfff1d3,1.92),rim=new T.DirectionalLight(0x5abffa,1.64);
  key.position.set(5,7,9);rim.position.set(-7,-4,2);
  const lamp=new T.PointLight(0xff6327,16,13),pin=new T.PointLight(0x99edff,16,14);
  world.add(new T.HemisphereLight(0xd1edff,0x525876,1.37),key,rim,lamp,pin);
  return (c:Ctx,t:number)=>{
    // The enamel catches the inspection light as it crosses the lens.
    // Carry that reflection onto the first frames of the next feed roller.
    if(t>=112.244){
      pressLine(c,t);
      c.save();c.globalAlpha=1-ramp(112.244,112.345,t);c.fillStyle='#f4fcff';c.fillRect(0,0,W,H);c.restore();
      return;
    }
    const {kick,drive}=rhythm(t);
    works.update(t,drive,kick);position(parts,t);words(t);pose(cam,t,kick);
    lamp.position.set(cam.position.x+2.2,-2.49,2.83);lamp.intensity=11+kick*25;
    pin.position.set(cam.position.x-2.42,3.25,3.12);pin.intensity=17+kick*9;
    c.save();
    const rush=(start:number,end:number)=>ramp(start,start+.13,t)*(1-ramp(end-.13,end,t));
    const span=offlineExposure ? .005*Math.max(rush(94.48,95.08),rush(96.5,97.31),rush(97.42,97.91),
      rush(98.08,98.52),rush(100.05,100.82),rush(102.78,103.39),rush(104.67,105.13),rush(106.24,107.17)):0;
    if(span>.0003){
      let weight=0;
      for(let j=3;j>0;j--)for(const s of [-1,1]){
        pose(shutter,t+span*j*s/3,kick);gl.render(world,shutter);
        weight+=4-j;c.globalAlpha=(4-j)/weight;c.drawImage(gl.domElement,0,0);
      }
      c.globalAlpha=4/(weight+4);
    }
    gl.render(world,cam);c.drawImage(gl.domElement,0,0);c.restore();
    sparks(c,t,cam);
    if(t>112.19){
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha=ramp(112.19,112.244,t);
      c.fillStyle='#e2f8ff';c.fillRect(0,0,W,H);c.restore();
    }
  };
}

let render:ReturnType<typeof build>|undefined;
export function forge(c:Ctx,t:number){(render??=build())(c,t);}
