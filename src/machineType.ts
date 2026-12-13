import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { flightRenderer } from './starFlight';
import { H, W, hash2, lerp, smooth } from './util';
import { land } from './rhythm';
import { tau } from './spectrum';

const pi=Math.PI;
type Part=T.Object3D;

function plateTexture(stain:boolean) {
  const page=document.createElement('canvas');page.width=512;page.height=1024;
  const g=page.getContext('2d')!;
  g.fillStyle='#e9e9ea';g.fillRect(0,0,512,1024);
  for(let i=0;i<5500;i++) {
    g.fillStyle=i%3?'#48483413':'#41413a21';g.fillRect(hash2(i,81)*582-70,hash2(i,95)*1024,145*hash2(i,10),.8+hash2(i,55));
  }
  for(let i=0;i<200;i++) {
    g.fillStyle='#28272026';g.fillRect(hash2(i,8)*512,hash2(i,9)*1024,2+6*hash2(i,1),3.6);
  }
  if(stain) {
    for(let i=0;i<186;i++) {
      const a=hash2(i,33)*tau,d=hash2(i,66)**1.88;
      const x=155+Math.cos(a)*295*d,y=254+Math.sin(a)*306*d;
      g.fillStyle=i%3?'#680b0bdb':'#8d100ce6';g.beginPath();
      const r=(1-d)*hash2(i,71)*18+2.7;
      g.ellipse(x,y,r,r*1.67,a+1,0,tau);g.fill();
      if(i%23===0){g.fillRect(x,y,r*.7,r*17);g.beginPath();g.arc(x,y+r*17,r*.63,0,tau);g.fill();}
    }
  }
  const t=new T.CanvasTexture(page);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}

// All dimensions are in design pixels at the resting plane of the assembly.
function build() {
  const gl=flightRenderer(), world=new T.Scene(), camera=new T.PerspectiveCamera(2*Math.atan(540/2120)*180/pi,W/H,1,4800);
  const room=new RoomEnvironment(), filter=new T.PMREMGenerator(gl);
  world.environment=filter.fromScene(room,.025).texture; world.environmentIntensity=1.45;
  room.dispose();filter.dispose();
  const key=new T.DirectionalLight(0xfff0c9,2.25), rim=new T.DirectionalLight(0x65dcff,3.15);
  key.position.set(-.7,1,1);rim.position.set(1,.25,-.34);world.add(key,rim);
  const clean=plateTexture(false), stained=plateTexture(true);
  const finish=(color:string,metalness=.72,roughness=.33,map:T.Texture|null=null)=>new T.MeshStandardMaterial({color,metalness,roughness,map});
  const steel=finish('#b3c1ce',.78,.36,clean), red=finish('#ee481e',.46,.32,clean), brass=finish('#ffb03b',.66,.33,clean);
  const ivory=finish('#f9edcc',.38,.33,clean), dirty=finish('#eee3cd',.43,.4,stained);
  const iron=finish('#303d48',.78,.4), dark=finish('#121922',.39,.5), chrome=finish('#e5f4ff',.93,.19);
  const light=new T.MeshBasicMaterial({color:'#7df6ff'}), fire=new T.MeshBasicMaterial({color:'#ff5318'});
  const geometries=new Map<string,T.BufferGeometry>();
  function cached(k:string, make:()=>T.BufferGeometry){if(!geometries.has(k))geometries.set(k,make());return geometries.get(k)!;}
  function group(p:Part,x=0,y=0,z=0,a=0){const o=new T.Group();o.position.set(x,y,z);o.rotation.z=a;p.add(o);return o;}
  function mesh(p:Part,geo:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){
    const part=new T.Mesh(geo,m);part.position.set(x,y,z);p.add(part);return part;
  }
  function box(p:Part,x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,b=2) {
    return mesh(p,cached(`b${w},${h},${d},${b}`,()=>new RoundedBoxGeometry(w,h,d,2,b)),m,x,y,z);
  }
  function rod(p:Part,x:number,y:number,z:number,r:number,h:number,m:T.Material,n=32) {
    return mesh(p,cached(`c${r},${h},${n}`,()=>new T.CylinderGeometry(r,r,h,n)),m,x,y,z);
  }
  function bolt(p:Part,x:number,y:number,z:number,r=7) {
    rod(p,x,y,z,r*1.28,3,dark,12).rotation.x=pi/2;
    rod(p,x,y,z+3,r,7,chrome,6).rotation.x=pi/2;
    rod(p,x,y,z+7,r*.44,2,iron,6).rotation.x=pi/2;
  }
  function band(p:Part,x:number,y:number,z:number,r:number,d:number,m:T.Material,start=0,angle=tau) {
    const torus=cached(`t${r},${d},${angle}`,()=>new T.TorusGeometry(r,d,16,96,angle));
    const o=mesh(p,torus,m,x,y,z);o.rotation.z=start;return o;
  }
  function girder(p:Part,x:number,y:number,length:number,w:number,angle:number,m:T.Material,vents=false) {
    const a=group(p,x,y,0,angle);
    box(a,0,0,-20,w+6,length,79,iron,7);
    box(a,0,0,21,w,length-2,17,m,5);
    for(const side of [-1,1]) {
      box(a,side*(w/2-6),0,32,6,length-10,7,steel,1);
      bolt(a,0,side*(length/2-16),31,6);
    }
    if(vents)for(let i=-3;i<=3;i++)box(a,0,i*15,31,w-29,7,3,dark,1);
    return a;
  }
  function piston(p:Part,x:number,y:number,h:number,rot:number,m:T.Material) {
    const a=group(p,x,y,0,rot);
    rod(a,0,0,0,20,h,chrome);rod(a,0,-h*.205,0,34,h*.55,m);
    for(const f of [-.47,-.38,.06,.43]) rod(a,0,h*f,0,39,13,iron);
    for(const f of [-.445,.1,.39]) rod(a,0,h*f,0,36,6,steel);
    box(a,0,-h*.188,33,17,h*.28,6,dark);box(a,0,-h*.188,37,6,h*.21,3,light);
  }
  const assembly=group(world), centres=[-677,-469,-228,-8,244,491,710];
  const [F,A,C,Tee,O,R,Y]=centres.map(x=>group(assembly,x));
  // F: bolted beam and two ventilated crossheads.
  girder(F,-53,0,322,72,0,dirty);
  girder(F,10,123,184,76,pi/2,ivory,true).position.z=11;
  girder(F,15,9,138,57,pi/2,red).position.z=11;box(F,-55,-108,33,66,20,8,iron);
  for(let i=0;i<4;i++)box(F,-77+15*i,-108,39,7,19,4,brass).rotation.z=-.45;
  // A: pair of braced legs with a sliding safety bar.
  for(const side of [-1,1])girder(A,side*48,0,319,59,side*.308,side===1?steel:ivory);
  girder(A,0,-47,128,46,pi/2,brass).position.z=11;
  box(A,0,124,39,79,58,22,iron,6);bolt(A,0,124,53,16);
  for(const s of [-1,1])box(A,s*92,-143,0,69,31,88,red,4);
  // C: a return pipe with bolted collars at both ends.
  const pipe=group(C,5,0,0);pipe.scale.y=1.23;
  band(pipe,0,0,0,96,35,steel,.67,tau-1.34);
  band(pipe,0,0,33,96,4,brass,.67,tau-1.34);
  for(const a of [.72,1.66,3.5,4.68,tau-.72]) {
    const j=group(pipe,96*Math.cos(a),96*Math.sin(a),0,a);
    rod(j,0,0,0,42,22,iron);rod(j,0,0,0,44,10,a===3.5?red:ivory);
    bolt(j,0,0,43,5);
  }
  // The vertical stem of T is a hydraulic cylinder.
  piston(Tee,0,-29,265,0,red);girder(Tee,0,121,209,77,pi/2,steel,true);
  for (const side of [-1,1]) rod(Tee,side*37,-35,-18,5,224,brass);
  // Open annular bearing. There is no disc across the aperture.
  const teeth=group(O), iris=group(O);
  band(O,0,0,-22,101,37,iron);band(O,0,0,2,101,31,steel);band(O,0,0,28,103,9,chrome);
  band(O,0,0,21,85,9,red);band(O,0,0,22,77,2.6,fire);band(O,0,0,12,129,4,brass);
  for(let i=0;i<32;i++) {
    const a=i*tau/32, g=group(teeth,0,0,-7,a);
    box(g,0,137,0,17,22,42,steel,3);
    if(i%2===0)bolt(O,116*Math.cos(a),116*Math.sin(a),25,6.5);
    const l=group(iris,0,0,-13,a);box(l,0,76,0,7,28,26,i%4?steel:light).rotation.z=.35;
  }
  // R: tank, stem and a diagonal piston. Y: split intake and warning ferrule.
  girder(R,-61,0,320,61,0,ivory);piston(R,41,-79,193,.55,brass);
  const elbow=group(R,4,77,0);elbow.scale.y=.85;
  band(elbow,0,0,0,65,33,red,-pi/2,pi);band(elbow,0,0,31,65,4,steel,-pi/2,pi);
  for(const y of [21,133])box(R,-25,y,0,76,54,64,y>80?dirty:steel,5);
  bolt(R,0,21,34);bolt(R,0,133,34);
  for(const s of [-1,1])girder(Y,s*48,74,183,59,-s*.54,s>0?dirty:steel,true);
  piston(Y,0,-79,168,0,ivory);rod(Y,0,2,0,46,51,red);rod(Y,0,-24,0,47,9,chrome);
  const parts=[F,A,C,Tee,O,R,Y];
  for(const g of [A,C,R,Y])g.scale.x=.955;
  function draw(t:number,push:number) {
    const age=t-15.936;
    const seat=land(t-16.221,.16), vibration=age>0?Math.sin(age*52)*Math.exp(-age*7):0;
    assembly.position.y=-201+11*vibration;
    assembly.rotation.set((-.135+.045*age)*(1-push),(.145-.139*age)*(1-push),-.012*(1-push));
    for(const [i,g] of parts.entries()) {
      const a=age-.038*(Math.abs(i-3)-1.5), p=land(a,.39), k=1-p;
      g.position.set(centres[i]*(1+.54*k),-780*k+(i%2?1:-1)*8*(1-seat),k*(i%2?680:-780));
      g.rotation.x=k*(i%2?-1:1)*1.83;g.rotation.y=k*(i-3)*.56;
      g.rotation.z=(i-3)*k*.34+(i%2?1:-1)*.086*(1-seat);g.visible=p>.003;
    }
    teeth.rotation.z=-t*.79-1.4*seat-push*2;iris.rotation.z=4.5*t+push*4;
    key.position.x=-.95+1.8*smooth((age-.09)/1.09);
    key.intensity=2.15+2.5*Math.exp(-Math.abs(age)*14);
    camera.position.set(244*push,-201*push,lerp(2120,34,push));camera.updateMatrixWorld();
    gl.render(world,camera);
    const centre=O.getWorldPosition(new T.Vector3()).project(camera);
    return {x:(centre.x+1)*960,y:(1-centre.y)*540,r:78*2120/camera.position.z};
  }
  return {gl,draw};
}

let machine:ReturnType<typeof build>|undefined;
export function machinery() { return machine??=build(); }
