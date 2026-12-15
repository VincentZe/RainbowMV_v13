import * as T from 'three';
import type { Ctx } from '../draw';
import { pressFinish } from '../pressLine';
import { type } from '../spectrum';
import { flightRenderer, offlineExposure } from '../starFlight';
import { H, W } from '../util';
import { cos, mod, PI, ramp, silk, sin, tau } from './design';
import { filaments, followArc, powerGrid, shutterSpan, type Rails } from './discharge';
import { serviceLevels, towerBays } from './towerBays';
import { paperCity } from '../paperCity';
import { paperClear } from './candy';
import { diaphragm, irisCamera } from './diaphragm';
import { towerLens } from './towerLens';
import { buildTapes } from './tapes';
import { buildClamps, conveyor, gallery, receivers, towerFrame } from './towerHardware';
import type { Rhythm } from './percussion';

const { dark, steel, alloy, ceramic, amber, cyan, black }=pressFinish;
const iron='#233641', enamel='#7d9299', brass='#e89a53';
const half=PI/2;

// Fixed architecture and moving machine parts each use one batch per finish
// and shape. The camera can orbit right round the drums without a painter sort.
function parts(world:T.Scene,moving=false) {
  const coating=new T.MeshPhongMaterial({specular:0x52606a,shininess:29});
  const light=new T.MeshBasicMaterial();
  const cube=new T.BoxGeometry(), tube=new T.CylinderGeometry(1,1,1,64);
  const part=new T.Object3D(), color=new T.Color();
  function batch(geometry:T.BufferGeometry,material:T.Material,capacity:number){
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.frustumCulled=false; mesh.count=0;world.add(mesh);
    if(moving)mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return mesh;
  }
  const blocks=batch(cube,coating,moving?1800:3200), lamps=batch(cube,light,moving?900:1700);
  const drums=batch(tube,coating,650), bands=batch(tube,light,220);
  function put(mesh:T.InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,col:string,ry=0,rx=0,rz=0){
    part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.set(rx,ry,rz,'YXZ');part.updateMatrix();
    const i=mesh.count++;mesh.setMatrixAt(i,part.matrix);mesh.setColorAt(i,color.set(col));
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,col:string,ry=0,rx=0,rz=0,lit=false){
    put(lit?lamps:blocks,x,y,z,w,h,d,col,ry,rx,rz);
  }
  function shaft(x:number,y:number,z:number,r:number,h:number,col:string,rx=0,rz=0,lit=false){
    put(lit?bands:drums,x,y,z,r,h,r,col,0,rx,rz);
  }
  function radial(a:number,r:number,y:number,w:number,h:number,d:number,col:string,lit=false){
    box(r*sin(a),y,r*cos(a),w,h,d,col,a,0,0,lit);
  }
  const rods=batch(new T.CylinderGeometry(1,1,1,12),coating,120);
  const axis=new T.Vector3(0,1,0),v=new T.Vector3();
  function link(from:T.Vector3,to:T.Vector3,r:number,col:string){
    v.subVectors(to,from);
    part.position.lerpVectors(from,to,.5);part.scale.set(r,v.length(),r);
    part.quaternion.setFromUnitVectors(axis,v.normalize());part.updateMatrix();
    const i=rods.count++;rods.setMatrixAt(i,part.matrix);rods.setColorAt(i,color.set(col));
  }
  const meshes=[blocks,lamps,drums,bands,rods];
  return {box,shaft,radial,link,begin(){for(const m of meshes)m.count=0;},end(){
    for(const m of meshes){
      if(m.count>m.instanceMatrix.count)throw new Error('Print tower batch overflow');
      m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
  }};
}
export type Parts=ReturnType<typeof parts>;

// The classical entablature is now a service gantry. Carry the flutes,
// metopes and eight-point star from the entrance down both sides of the nave.
function foundry(world:T.Scene) {
  const fixed=parts(world),{box,shaft}=fixed;
  const compass=new T.Group(),pickup=receivers(world);
  for(const side of [-1,1]){
    const face=new T.BufferGeometry();
    face.setAttribute('position',new T.Float32BufferAttribute([0,0,0,side*.18,.21,0,0,.86,0],3));
    const mat=new T.MeshBasicMaterial({color:side<0?ceramic:brass,side:T.DoubleSide});
    for(let k=0;k<8;k++){
      const needle=new T.Mesh(face,mat);needle.rotation.z=k*PI/4;
      needle.scale.y=k%2?.79:1;compass.add(needle);
    }
  }
  box(0,-19,0,118,1,71,black);
  box(0,19,0,118,1,71,black);
  for(const end of [false,true]) {
    const count=end?8:11;
    gallery(world,end,count);
    const beam=(x:number,y:number,z:number,w:number,h:number,d:number,col:string,angle=0,lit=false)=>{
      if(end)box(-z+8,y,x,d,h,w,col,0,angle,0,lit);
      else box(x,y,z,w,h,d,col,0,0,angle,lit);
    };
    for(let j=0;j<count;j++){
      const x=(j-(end?2:7))*5.4, z=-6.6;
      const px=end?8-z:x, pz=end?x:z;
      shaft(px,0,pz,.72,26,iron);
      for(let f=0;f<16;f++) {
        const a=tau*f/16;
        box(px+.73*sin(a),0,pz+.73*cos(a),.14,25,.093,f%4?steel:enamel,a);
      }
      for(const side of [-1,1]){
        // Terminate the upper and lower colonnades on continuous service decks.
        shaft(px,side*12.52,pz,.93,.41,steel);
        shaft(px,side*12.39,pz,.95,.067,brass);
        beam(x,side*13.09,z-2.39,5.43,.85,7.18,iron);
        beam(x,side*13.39,z+1.22,5.43,.12,.12,enamel);
        beam(x,side*15.88,z-3.14,1.22,4.84,1.29,iron);
        shaft(px,side*4.46,pz,.86,.44,black);
        shaft(px,side*4.53,pz,.87,.09,cyan,0,0,true);
        shaft(px,side*4.96,pz,.98,.49,alloy);
        beam(x,side*5.28,z,2.26,.29,2.14,amber);
        beam(x,side*5.56,z,2.56,.3,2.45,enamel);
        beam(x,side*6.21,z,5.42,1.04,1.68,iron);
        if(j%3===0&&side>0){
          for(const s of [-1,1])beam(x+s*1.826,6.78,z,1.762,.16,2.04,brass);
        }else beam(x,side*6.78,z,5.42,.16,2.04,brass);
        for(let i=-1;i<=1;i++){
          beam(x+i*1.8,side*6.21,z+.87,.69,.86,.12,steel);
          for(let n=-1;n<=1;n++)beam(x+i*1.8+n*.19,side*6.21,z+.947,.082,.66,.06,n?dark:alloy);
        }
      }
      // A second bay of pipework is visible through the columns, not sky.
      beam(x,0,-13.6,5.48,38,.8,dark);
      for(let k=0;k<4;k++)beam(x-1.44+.81*k,0,-12.9,.56,38,.71,k%2?iron:black);
      for(let k=-6;k<=6;k++){
        beam(x,k*2.18,-12.4,5.37,.25,.46,steel);
        beam(x,k*2.18+.15,-12.15,3.42,.048,.05,(j+k)%3?enamel:cyan,0,true);
      }
      if(j%3===0){
        for(const side of [-1,1]){
          beam(x+side*3.99,8,-6.8,8.45,.52,1.22,steel,-side*.274);
          beam(x+side*3.99,8.19,-6.09,8.45,.115,.18,brass,-side*.274,true);
        }
        for(const [r,d,col] of [[1.12,.38,brass],[.99,.49,dark],[.14,.75,cyan]] as const){
          if(end)shaft(px-.63,7.66,pz,r,d,col,0,half);
          else shaft(px,7.66,pz+.63,r,d,col,half);
        }
        pickup.mount(end?px-.94:px,end?pz:pz+.94,end);
        const star=compass.clone();star.rotation.y=end?-half:0;
        star.position.set(end?px-.94:px,7.66,end?pz:pz+.94);world.add(star);
      }
    }
  }
  conveyor(world);
  // Roller bed beneath the colour sorter, with the same safety edges as the press.
  for(const side of [-1,1]){
    const z=3.6+side*3.62;
    box(-24,-4.73,z,38,.82,.44,steel);
    box(-24,-4.26,z,38,.16,.48,amber);
    for(let k=0;k<82;k++)box(-42+k*.45,-4.17,z,.19,.028,.48,black,.39);
    for(let k=0;k<3;k++)shaft(-24,-5.52-k*.59,z,.21,38,[iron,alloy,amber][k],0,half);
  }
  for(let j=0;j<68;j++)shaft(-42+j*.54,-4.61,3.6,.25,7.12,j%6?iron:alloy,half);
  for(let j=0;j<8;j++) {
    const x=-37+j*4.42;
    box(x,-10,3.6,.9,10,6.32,iron);
    for(const side of [-1,1])box(x,-9.9,3.6+side*3.21,.16,9,.17,cyan,0,0,0,true);
  }
  // Seen in reverse during the orbit: all six belts emerge from one inlet.
  box(-41,0,3.6,2.5,9,9.1,iron);
  for(const side of [-1,1]){
    box(-39.49,side*1.8,3.6,.76,.46,8.96,amber);
    shaft(-39.38,side*1.23,3.6,.39,8.68,steel,half);
    box(-39.64,0,3.6+side*4.08,.94,8.89,.64,enamel);
    box(-39.14,0,3.6+side*4.08,.08,6.28,.13,cyan,0,0,0,true);
  }
  for(const [i,col] of silk.entries())box(-39.055,1.81,3.6+(i-2.5)*1.06,.14,.21,.81,col,0,0,0,true);
  for(let k=0;k<7;k++){
    const z=10.8+4.8*k;
    box(-42,0,z,2,40,4.83,dark);box(-40.9,0,z,.37,40,.58,steel);
    for(let n=-3;n<=3;n++)box(-40.7,5*n,z,.18,.09,4,alloy);
  }
  serviceLevels(fixed);
  fixed.end();
  return pickup.animate;
}

// Same two tooling names, bolt heads and hazard markings as the later print heads.
function pressHeads(world:T.Scene) {
  const signs=[-1,1].map(side=>{
    const panel=document.createElement('canvas');panel.width=768;panel.height=192;
    const g=panel.getContext('2d')!;g.fillStyle=dark;g.fillRect(0,0,768,192);
    type(g,side<0?'01   /   INK':'02   /   KEY',384,96,666,124,ceramic);
    const map=new T.CanvasTexture(panel);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const sign=new T.Mesh(new T.PlaneGeometry(1.81,.415),new T.MeshBasicMaterial({map}));
    world.add(sign);return sign;
  });
  return ({box,shaft}:Parts,edge:number,drive:number)=>{
    for(const [i,side] of [-1,1].entries()){
      const y=side*edge, col=side>0?amber:ceramic;
      shaft(0,y,0,3.97,.68,iron);
      shaft(0,y-side*.26,0,4.02,.13,col);
      shaft(0,y+side*.26,0,4.01,.069,cyan,0,0,true);
      box(0,y,3.45,4.98,.65,1.54,col);
      box(0,y,4.23,4.84,.48,.09,dark);
      signs[i].position.set(0,y,4.284);
      for(const s of [-1,1]){
        for(let k=0;k<5;k++)box(s*(1.09+.138*k),y,4.285,.065,.34,.03,amber,0,0,-.36);
        const x=s*2.15;
        shaft(x,y,4.28,.26,.21,dark,half);shaft(x,y,4.406,.145,.075,cyan,half,0,true);
        shaft(x,y+side*.55,3.52,.27,.71,steel);
        shaft(x,y+side*2.26,3.52,.15,3.11,alloy);
        shaft(x,y+side*(2.56-.71*drive),3.52,.25,1.62,iron);
        shaft(x,y+side*(1.76-.71*drive),3.52,.26,.13,col);
      }
    }
  };
}

function tower({shaft,radial}:Parts,t:number,r:Rhythm,pitch:number,edge:number){
  const turn=travel(t,r)/3.73;
  shaft(0,0,0,2.55,36,dark);
  for(let tier=-2;tier<=2;tier++){
    const active=tier===0, dir=Math.sign(tier);
    const offset=dir*(edge+3.39+6.79*(Math.abs(tier)-1));
    const step=active?pitch:.9;
    if(!active){
      const y=offset+dir*3.4;
      shaft(0,y,0,3.91,.72,steel);shaft(0,y,0,3.94,.35,black);
      for(let i=0;i<40;i++)radial(i*tau/40-turn*.33,3.95,y,.29,.23,.05,i%5?enamel:amber,i%5===0);
    }
    for(let i=0;i<6;i++){
      const y=offset+(i-2.5)*step, col=silk[i], hit=r.banks[i%3];
      const a=active?turn+i*.28:turn*(Math.abs(tier)===1?-.63:.45)+tier*.68+.096*i;
      const rim=active?3.58:3.43;
      shaft(0,y,0,rim-.04,.83*step,active?iron:dark);
      const arrival=55.436+(Math.abs(tier)-1)*.24+(dir>0?i:5-i)*.04;
      const wave=ramp(arrival,arrival+.115,t)*(1-ramp(56.32,57.23,t));
      shaft(0,y,0,rim,.49*step,active?col:steel,0,0,active);
      shaft(0,y+.355*step,0,rim+.038,.085*step,active?ceramic:enamel);
      if(!active){
        const lit=wave>0||((t<48.35||t>57.23)&&hit>.43);
        shaft(0,y,0,rim+.024,.115+.39*wave,lit?col:alloy,0,0,lit);
        if(wave>0)shaft(0,y+dir*.19*wave,0,rim+.035,.073*wave,ceramic,0,0,true);
      }
      for(let j=0;j<24;j++){
        const th=a+j*tau/24;
        if(j%3===0){
          radial(th,rim+.04,y,.42,.68*step,.096,black);
          radial(th,rim+.105,y,.22,.48*step,.045,active||wave>.15?col:j%6?enamel:amber,wave>.15);
        }else radial(th,rim+.041,y+.11*step,.057,.24*step,.067,active?ceramic:alloy,active);
      }
      if(active)for(let n=0;n<5;n++){
        const theta=a+n*tau/5;
        radial(theta,3.63,y,.34+.4*hit,step*.077,.036,ceramic,true);
      }
    }
  }
}

// The tape and each travelling ink block sample the same path. Once they
// reach the nip, carry them around the cylinder instead of popping them off.
function travel(t:number,r:Rhythm){return (t-41)*2.52+1.49*r.turn;}
function feedRails({box,radial}:Parts,t:number,r:Rhythm,pitch:number,rails:Rails){
  const distance=travel(t,r);
  for(const {i,ink:col,sample:lane,loose} of rails){
    const j=i-2.5;
    for(let n=0;n<12;n++){
      const u=mod(n*4.3+distance+i*.49,51.6)-40;
      if(u>0){
        radial(u/3.73,3.74,j*pitch,.61,.3*pitch,.24,col,true);
        radial(u/3.73,3.88,j*pitch,.34,.082*pitch,.04,ceramic,true);
      }else{
        const {y,z}=lane(u), next=lane(u+.1), yaw=-Math.atan2(next.z-z,.1);
        const bank=Math.atan2(next.y-y,Math.hypot(.1,next.z-z));
        const w=1-.71*loose;
        box(u,y,z,.65*w,.286*w,.463*w,steel,yaw,0,bank);
        box(u,y,z,.48*w,.305*w,.48*w,col,yaw,0,bank,true);
        for(const s of [-1,1])box(u+s*.314*w,y+s*.314*w*Math.sin(bank),z-s*.314*w*Math.sin(yaw),.055*w,.303*w,.467*w,alloy,yaw,0,bank);
        box(u,y+.158*w,z,.28*w,.024,.28*w,ceramic,yaw,0,bank);
        box(u,y,z+.245*w,.315*w,.064,.025,ceramic,yaw,0,bank,true);
      }
    }
  }
}

function buildTower(){
  const gl=flightRenderer(),world=new T.Scene(),cam=new T.PerspectiveCamera(49,W/H,.09,104);
  const shutterCam=cam.clone(),lens=towerLens(gl,world);
  const fog=new T.FogExp2('#112335',.033);
  world.background=new T.Color('#0b1521');world.fog=fog;
  const sky=new T.HemisphereLight('#fffbe6','#606391',1.44);world.add(sky);
  const key=new T.DirectionalLight('#ffded1',2.08);key.position.set(-7,14,9);
  const rim=new T.DirectionalLight('#66ddff',1.46);rim.position.set(6,3,-7);
  world.add(key,rim);
  const wind=foundry(world),frame=towerFrame(world),gauge=towerBays(world);
  const clamps=buildClamps(world),tapes=buildTapes(world);
  const moving=parts(world,true),heads=pressHeads(world),charge=powerGrid(world),iris=diaphragm(world);
  return (c:Ctx,t:number,r:Rhythm)=>{
    const track=ramp(46.94,51.234,t),load=ramp(49.78,53.913,t),swing=ramp(52.92,56.48,t);
    const press=ramp(56.21,57.569,t),seal=ramp(58.529,59.299,t);
    const x=-21+10.2*track+6.8*load+4*swing, z=3.6-2.8*load-.8*swing;
    const az=-1.21+.96*track+.22*load+1.14*swing-.93*press;
    const dist=8.2+5.9*track+3.1*load-4.1*swing-4.7*press-1.45*seal;
    const h=7.3-8.42*track+7.37*load+2.25*swing-8.49*press;
    cam.position.set(x+dist*sin(az),h,z+dist*cos(az));cam.lookAt(x,0,z);
    cam.rotateZ(-.24+.34*track-.1*load);
    const busy=ramp(48.18,49.3,t)*(1-ramp(55.45,56.97,t));
    const pitch=(1.06-.51*press)*(1-(.42-.37*busy)*r.drive)*(1-.76*seal);
    const edge=pitch*2.95+.37;
    const rails=filaments(t,r,pitch);
    const focus=irisCamera(cam,t,r,followArc(cam,t,rails)||Math.hypot(h,dist));
    const drawArcs=charge(t,rails,r);
    const dim=ramp(49.3,49.98,t)*(1-ramp(54.89,55.61,t));
    sky.intensity=1.44-1.13*dim;key.intensity=2.08-1.67*dim;
    rim.intensity=1.33+r.hat*.58+r.backbeat*.75-.8*dim;
    fog.density=.033-.018*ramp(55.35,55.61,t)*(1-ramp(56.35,57.12,t))+.008*ramp(58.8,59.7,t);
    iris.update(t,r);gauge(t,r);wind(t,rails);tapes(rails,t,travel(t,r),fog.density);
    moving.begin();
    clamps(moving,t,rails);frame(moving,t,edge);
    tower(moving,t,r,pitch,edge);heads(moving,edge,r.drive);
    feedRails(moving,t,r,pitch,rails);moving.end();
    // Accumulate camera travel only. Keep the cable, jaws and arc endpoints
    // at song time, and composite the bright cores once at the shutter centre.
    const span=offlineExposure?shutterSpan(t):0;
    if(span>.0003){
      c.save();
      let weight=0;
      for(let k=4;k>=1;k--)for(const side of [-1,1]){
        followArc(shutterCam,t+side*span*k/4,rails);
        lens(shutterCam,t,focus);
        weight+=5-k;c.globalAlpha=(5-k)/weight;c.drawImage(gl.domElement,0,0);
      }
      c.globalAlpha=5/(weight+5);
    }
    lens(cam,t,focus);c.drawImage(gl.domElement,0,0);
    if(span>.0003)c.restore();
    drawArcs(c,cam);iris.finish(c,cam,t);
  };
}

let render:ReturnType<typeof buildTower>|undefined;
export function printTower(c:Ctx,t:number,r:Rhythm){
  if(t>=paperClear)return paperCity(c,t);
  (render??=buildTower())(c,t,r);
}
