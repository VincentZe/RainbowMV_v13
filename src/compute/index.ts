import * as T from 'three';
import { W,H,lerp } from '../util';
import { dieWidth,handover } from '../lithography/silicon';
import { flightRenderer } from '../starFlight';
import { rhythm } from '../rhythm';
import { ramp } from '../sugar/design';
import type { Ctx } from '../draw';
import { chipX,chipY,chipZ } from './package';
import { server } from './tray';
import { hall } from './hall';
import { line,works } from './works';
import { node } from '../studio/machining';

// Music time -> mechanism time. Speed through the fit and cover strokes,
// then return to 1:1 as the doors close. Interpolate the rate at each cut.
const beats=[[handover,handover],[206.708,207.285],[207.285,208.434],
  [207.656,209.205],[208.229,210.46],[209.205,212.258],[209.96,213.024],
  [211.29,214.377],[212.258,215.335],[214.377,217.639],[215.335,218.633],[216.335,219.633],[217.335,220.633]];
export function mechanism(time:number){
  const i=beats.findIndex(k=>time<=k[0]);
  if(time>=216.335)return time+3.298;
  if(i===0)return handover;
  return interpolate(beats,i,time,1);
}
function interpolate(keys:number[][],i:number,time:number,j:number,log=false){
  const a=keys[i-1],b=keys[i],before=keys[i-2]??a,after=keys[i+1]??b;
  const dt=b[0]-a[0],u=(time-a[0])/dt;
  const get=(p:number[])=>log?Math.log(p[j]):p[j];
  const s=get(b)-get(a),prev=get(a)-get(before),next=get(after)-get(b);
  const m=i===1?s:prev*s<=0?0:Math.sign(s)*Math.min(1.8*Math.abs(s),Math.abs(prev+s)*dt/(b[0]-before[0]));
  const n=next*s<=0?0:Math.sign(s)*Math.min(1.8*Math.abs(s),Math.abs(s+next)*dt/(after[0]-a[0]));
  return lerp(get(a),get(b),u*u*(3-2*u))+u*(1-u)*(m*(1-u)-n*u);
}

// Time, aim, distance, elevation, azimuth, bank, vertical field of view.
// Interpolate distance logarithmically through the three changes of scale.
const shots=[
  [handover,chipX,chipY,chipZ+1.02,.74/dieWidth,89.999,0,0,40],
  [205.94,chipX,chipY,chipZ+1.02,1.31,81,-2,-.026,40],
  [206.136,chipX,chipY,chipZ+1.02,1.77,66,-6,-.061,40],
  [206.515,chipX,chipY,chipZ+1.02,3.58,43,-15,-.087,43],
  [206.884,chipX,chipY,chipZ+1.02,4.14,49,-12,.021,41],
  [207.285,chipX,chipY,chipZ,5.04,52,3,.049,44],
  [207.862,-.65,2.64,.54,10.17,64,28,.086,46],
  [208.434,0,-1.1,.35,18.51,39,36,.05,52],
  [209.205,0,-1.16,.41,18.39,28,26,0,43],
  [210.09,0,.45,.83,18.2,27,16,-.034,44],
  [211.16,0,-1.25,.52,21.51,39,-12,-.044,45],
  [212.258,0,-1.13,.56,23.36,42,-29,0,40],
  [213.024,0,-1.14,.89,21.73,31,-29,.043,45],
  [214.377,0,-2.92,1.19,18.14,10,-31,-.055,49],
  [214.756,0,-4.74,.62,14.72,6,-22,-.036,48],
  [215.335,0,8,.58,12.67,2,-8,0,45],
  [216.099,0,8,.42,27.5,.4,3,.022,53],
  [216.865,0,8,-.9,48.32,-.8,1.4,0,55],
  [217.639,0,8,-2.15,69.2,-1.4,-.35,-.012,58],
  [218.633,0,8,-3.33,113,-.95,0,0,61],
  // Drop to the temple threshold, then let the columns pass either side
  // before the pull accelerates to the matching white-city elevation.
  [219.397,0,8,-4.7,157,-.68,0,0,66],
  [220.163,0,8,-6.8,190,-.26,0,0,67],
  [220.533,0,8,-7.45,210,-.55,0,0,64],
  [220.937,0,8,-6.83,249,-.94,.37,.007,59],
  [221.931,0,8,-6.22,351,-1.15,1.39,.014,54],
  [222.336,0,8,-6.76,386,-.52,.8,.007,51],
  [223.05,0,8,-7.14,399,0,0,0,47],
  [224.76,0,8,-7.14,404,0,0,0,46],
];
function pose(cam:T.PerspectiveCamera,t:number){
  const i=Math.max(1,shots.findIndex(mark=>mark[0]>=t));
  const at=(j:number)=>interpolate(shots,i,t,j,j===4);
  const distance=Math.exp(at(4)),altitude=at(5)*Math.PI/180,azimuth=at(6)*Math.PI/180;
  const horizontal=distance*Math.cos(altitude);
  const x=at(1),y=at(2),z=at(3);
  cam.position.set(x+horizontal*Math.sin(azimuth),y-horizontal*Math.cos(azimuth),z+distance*Math.sin(altitude));
  cam.lookAt(x,y,z);cam.rotateZ(at(7));cam.fov=at(8);cam.near=Math.min(.29,Math.max(.014,.009*distance));cam.updateProjectionMatrix();
}

function build(){
  const gl=flightRenderer(),world=new T.Scene(),cam=new T.PerspectiveCamera(40,W/H,.01,770);
  cam.name='Inspection / RF 013 / centre aisle';cam.up.set(0,0,1);
  const ambient=new T.HemisphereLight(0xe7f2ff,0x665178,.71);ambient.position.set(0,0,1);
  const key=new T.DirectionalLight(0xffefdd,1.42),rim=new T.DirectionalLight(0x93bcff,1.78);
  key.position.set(10,-15,21);rim.position.set(-6,3,2);world.add(key,rim,ambient);
  const fog=new T.FogExp2('#0b1430',.002);
  const bg=new T.Color('#030510'),night=new T.Color('#080f18');world.background=bg;world.fog=fog;
  const inside=node(world),carriage=node(inside),assemble=server(carriage),populate=hall(inside,carriage);
  const transfer=line(world),exterior=works(world);
  // Limit the shadow pass to the tabletop assembly. The key tracks the
  // changing shot scale, including the trays sliding into the rack.
  key.shadow.mapSize.set(1536,1536);key.shadow.normalBias=.004;key.shadow.bias=-.00016;
  world.traverse(obj=>{
    if(obj instanceof T.Mesh&&obj.material instanceof T.MeshPhongMaterial){
      obj.castShadow=true;obj.receiveShadow=true;
    }
  });
  return (c:Ctx,time:number)=>{
    const {kick}=rhythm(time),t=mechanism(time);
    pose(cam,Math.min(shots[shots.length-1][0],t));
    inside.visible=time<217.92;
    if(inside.visible){assemble(t);populate(t);}
    transfer(t);exterior(time);
    bg.set('#030510').lerp(night,ramp(216.42,217.88,time));
    fog.density=.012+.009*(-ramp(213.41,215.335,t)+ramp(215.65,219.29,t))-.006*ramp(215.28,216.81,time);
    key.intensity=1.42+.36*kick-.82*ramp(215.335,216.9,t);
    const shadows=gl.shadowMap.enabled;
    // Remove the light from the shadow list too. Otherwise a seek out
    // of the assembly can reuse the last shadow texture on the racks.
    key.castShadow=gl.shadowMap.enabled=t>=206.117&&t<215.66;
    if(gl.shadowMap.enabled){
      const size=6+8*ramp(206.88,208.43,t)+9*ramp(212.26,213.13,t);
      const light=key.shadow.camera;
      light.left=light.bottom=-size;light.right=light.top=size;light.far=72;light.updateProjectionMatrix();
      key.shadow.intensity=ramp(206.117,206.32,t)*(1-ramp(215.24,215.66,t));
    }
    try{gl.render(world,cam);}finally{gl.shadowMap.enabled=shadows;}
    c.drawImage(gl.domElement,0,0);
  };
}
let draw:ReturnType<typeof build>;
export function compute(c:Ctx,t:number){(draw??=build())(c,t);}
