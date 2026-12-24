import * as T from 'three';
import type { Ctx } from '../draw';
import { pressLine } from '../pressLine';
import { rhythm } from '../rhythm';
import { flightRenderer, offlineExposure } from '../starFlight';
import { cos, PI, ramp, sin, tau } from '../sugar/design';
import { W, H, hash2 } from '../util';
import { insignia } from './emblem';
import { mill, bendX, glazeX, stampX, jawStops } from './mill';
import { lettering } from './lettering';

// Each mark specifies arrival, release and a locked view of the die. Moves
// track the rail, the lift, or the press axis. No automatic spline tangents.
// [at, until, eye X/Y/Z, target X/Y/Z, roll, field of view]
const marks=[
  [94.467,94.467,0,3.26,6, 0,0,5.99,0,61],
  [94.707,94.707,-.88,2.54,8.9, .54,.09,3.73,-.153,68],
  [95.017,95.217,-1.68,3.21,7.02, 0,2.72,1,0,48],
  [95.446,95.801,-1.68,2.13,6.51, 0,2.06,1,0,48],
  [96.044,96.51,0,1.78,7.37, 0,1.78,1,0,48],
  // Stop under WHERE, index the two jaws, pull back to see them close.
  [97.175,97.175,6.72,2.68,7.17, 8.77,2.23,1,0,48],
  [97.54,97.54,7.95,2.09,6.89, 8.94,2.31,1,0,48],
  [97.915,98.203,10.02,.39,5.79, 11.47,.39,1,0,48],
  [98.441,98.551,15.14,-.49,5.79, 16.59,-.49,1,0,48],
  [98.736,98.736,9.64,-.15,5.79, 10.48,-.49,1,0,48],
  [99.082,99.19,8.42,-.78,5.64, 10.42,-.49,1,0,48],
  [99.377,99.47,9,-.49,7.01, 10.45,-.49,1,0,48],
  [99.746,100.081,bendX,-.49,10.15, bendX,-.49,1,0,48],
  // Travel at a fixed height, punch into the colour dial, then centre the pair.
  [100.835,100.877,glazeX,-.49,10.15, glazeX,-.49,1,0,48],
  [101.101,101.293,glazeX,.24,4.68, glazeX,.24,1,0,48],
  [101.665,102.094,glazeX,.24,8.33, glazeX,.24,1,0,48],
  [102.292,103.062,glazeX,0,9.04, glazeX,0,1,0,48],
  [103.413,103.807,25.06,-2.37,5.43, 25.61,-1.27,1,0,48],
  [104.085,104.359,28.81,1.18,5.98, 28.5,2.32,1,0,48],
  [104.637,104.899,25.63,1.67,7.61, 25.63,.99,1,0,48],
  [105.156,105.43,30.25,1.67,7.61, 30.25,.99,1,0,48],
  [105.692,105.968,28,.19,11.98, 28,.19,1,0,48],
  [106.209,106.301,glazeX,.19,6.83, glazeX,.19,1,0,48],
  // Follow the shuttle. The final vertical move is driven by the hammer.
  [107.146,107.457,45.32,2.59,6.83, 43.72,2.59,1,0,48],
  [107.718,107.929,39.43,.05,7.12, 37.83,.05,1,0,48],
  [108.139,108.139,45.53,.5,5.86, 46.64,.05,1,0,43],
  [108.493,108.56,47.62,-.35,5.92, 46.39,.05,1,0,42],
  [108.882,109.25,stampX,-1.45,12.16, stampX,.05,1,0,48],
  [109.555,109.999,stampX,4.74,9.59, stampX,4.74,1,0,48],
  [110.239,110.431,stampX,.27,9.59, stampX,.27,1,0,48],
  [110.83,111.126,stampX,.27,8.51, stampX,.27,1,0,48],
  [111.393,111.426,stampX,.07,9.22, stampX,.07,1,0,48],
  [111.667,112.054,stampX,.07,11.77, stampX,.07,1,0,48],
  [112.345,112.345,42.69,-.23,10.39,42,.03,1.86,.21,51],
];
export const strikes=[95.433,97.949,98.508,100.041,...jawStops,108.347,109.856,110.239,110.82,111.393];
function pose(cam:T.PerspectiveCamera,t:number,kick:number){
  const index=marks.findIndex(key=>key[0]>t);
  const a=marks[index<0?marks.length-1:Math.max(0,index-1)],b=marks[index]??a;
  const f=b===a?0:Math.min(1,Math.max(0,(t-a[1])/(b[0]-a[1])));
  // Fast traverse, hydraulic brake, short damped stop. Only the mechanical
  // strokes overshoot, never the hand-off from the inspection cassette.
  const k=f*f*f*(10+f*(-15+6*f))+(a[0]<95?0:.033*sin(PI*ramp(.56,1,f)));
  // Carry the cross-slide velocity through the pose shared by the two strokes.
  const axis=(i:number)=>{
    if(t>107.97&&t<108.36&&i===2){
      const dt=t-108.139;
      const w=ramp(107.97,108.126,t)*(1-ramp(108.18,108.36,t));
      return (a[i]+k*(b[i]-a[i]))*(1-w)+(45.53+4.6*dt)*w;
    }
    return a[i]+k*(b[i]-a[i]);
  };
  const age=t-strikes.reduce((last,hit)=>hit<=t?hit:last,0);
  const recoil=sin(65*age)*Math.exp(-age*16)*(t>111.38?1.5:1);
  cam.position.set(axis(2),axis(3)+.092*recoil,axis(4)+.127*recoil);
  cam.lookAt(axis(5),axis(6),axis(7));cam.rotateZ(axis(8));
  // A lateral jolt at each stop, followed by an axial hit at the join.
  for(const [i,hit] of jawStops.entries()){
    const d=t-hit;
    if(d<0||d>.38)continue;
    const slam=i===2,sign=i===0?1:-1,decay=Math.exp(-d*14.3);
    const force=decay*sin(102*d),ring=decay*sin(149*d);
    cam.translateX(sign*(slam?.066:.168)*force);
    cam.translateY((slam?.169:.063)*ring);
    cam.translateZ((slam?.552:.229)*force);
    cam.rotateZ((slam?.025:.014)*sign*ring);
  }
  cam.fov=axis(9)-.38*kick;cam.updateProjectionMatrix();
  const travel=Math.hypot(b[2]-a[2],b[3]-a[3],b[4]-a[4]);
  return Math.min(1,travel*30*f*f*(1-f)*(1-f)/Math.max(.1,b[0]-a[1])/23);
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

// Reuse one pre-rasterized falloff for every jet on both sides of a die.
function mistTile(){
  const tile=document.createElement('canvas');tile.width=tile.height=192;
  const g=tile.getContext('2d')!,fog=g.createRadialGradient(96,96,0,96,96,96);
  fog.addColorStop(0,'#c1efff');fog.addColorStop(1,'#b1e7ff00');
  g.fillStyle=fog;g.fillRect(0,0,192,192);return tile;
}
let mist:HTMLCanvasElement|undefined;

// Quench jets follow the die axis even while the camera banks past it.
export function vent(c:Ctx,cam:T.PerspectiveCamera,x:number,age:number,final:boolean){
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
    c.globalAlpha=.19*(1-ramp(.04,.33,q));c.drawImage(mist??=mistTile(),u-r,v-r,r*2,r*2);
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
    const pad=k===4?-1:k===5?1:0;
    const point=new T.Vector3(x+(pad?1.86*pad:k===1?-1:k===2?1:0),final?-1.13:k===2?-1.31:-.38*pad,final?3.9:1.17).project(cam);
    const px=(1+point.x)*W/2,py=(1-point.y)*H/2;
    if(k===6&&a<.18){
      // A thin seam flash is squeezed out vertically from between the dies.
      c.save();c.translate(px,py);c.scale(.079+.26*a,1);
      const slit=c.createRadialGradient(0,0,0,0,0,632);
      slit.addColorStop(0,'#fff9e9');slit.addColorStop(.36,'#ffca7c');slit.addColorStop(1,'#ff521900');
      c.globalAlpha=1-ramp(.02,.18,a);c.fillStyle=slit;c.fillRect(-632,-632,1264,1264);c.restore();
    }
    const fog=c.createRadialGradient(px,py,0,px,py,final?1120:610);
    fog.addColorStop(0,'#ffce8b');fog.addColorStop(.32,'#ff47156e');fog.addColorStop(1,'#ff321100');
    c.globalAlpha=Math.exp(-11*a);c.fillStyle=fog;c.fillRect(0,0,W,H);
    for(let j=0;j<(final?238:74);j++){
      const b=hash2(j,k+17),spread=hash2(j,k);
      const angle=k===6?(j%2?.5:-.5)*PI+(spread-.5)*.89:tau*spread;
      const speed=(final?4400:k===6?4870:2880)*(.19+.81*b);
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
    works.update(t,drive,kick);position(parts,t);words(t);
    const speed=pose(cam,t,kick);
    lamp.position.set(cam.position.x+2.2,-2.49,2.83);lamp.intensity=11+kick*25;
    pin.position.set(cam.position.x-2.42,3.25,3.12);pin.intensity=17+kick*9;
    c.save();
    const span=offlineExposure ? .0055*speed : 0;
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
