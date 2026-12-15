import * as T from 'three';
import { W,H,lerp } from '../util';
import type { Ctx } from '../draw';
import { rhythm } from '../rhythm';
import { flightRenderer } from '../starFlight';
import { ramp } from '../sugar/design';
import { arena } from '../arena';
import { inletStreaks } from '../arena/beam';
import { activation, front, gateOpen, inletPitch, path } from './path';
import { coda } from '../coda';
import { stage,exitX } from './stage';
import { optics } from './optics';
import { lightPath } from './light';

// Follow the crest into the entrance pupil. Track left and pull back
// for the five folds, then descend past the mask to the wafer stage.
const marks=[
  [186.44,20.59,7.6,3.22, 20.60,7.6,0, 0,56],
  [186.538,19.33,7.6,3.44, 18.96,7.6,0, .016,59],
  [186.724,16.88,7.21,4.03, 15.96,7.6,0, .115,58],
  [187.109,17.32,6.71,3.68, 14.81,7.51,0, .24,52],
  [187.687,17.48,7.07,2.92, 14.44,7.5,0, .31,47],
  [188.25,16.81,7.53,3.93, 14.57,7.56,0, .135,53],
  [188.44,15.53,7.74,5.55, 13.34,7.6,0, -.034,57],
  [188.69,11.88,7.17,5.3, 10.52,7.29,0, -.19,53],
  [188.94,11.92,6.23,4.18, 10.01,7.18,0, -.274,49],
  [189.22,11.79,5.15,7.69, 8.57,4.69,0, -.31,58],
  [189.45,10.98,4.17,7.91, 8.09,3.91,0, -.36,59],
  [189.801,10.28,3.64,7.12, 7.39,3.3,0, -.31,53],
  [189.976,9.78,3.83,8.56, 6.96,4.34,0, -.29,57],
  [190.35,9.41,4.07,9.26, 6.15,5.12,0, -.25,57],
  [190.744,9.15,3.9,9.87, 5.85,4.71,0, -.21,56],
  [191.16,8.55,3.64,10.72, 5.2,4.29,0, -.19,54],
  [191.511,7.79,3.71,11.42, 4.95,4.47,0, -.17,55],
  [192.283,6.61,3.67,12.78, 4.46,4.5,0, -.192,51],
  [192.874,5.26,2.38,11.96, 3.55,4.27,0, -.082,54],
  [193.259,2.11,.69,7.13, .76,.55,0, .12,61],
  [193.835,3.38,-3.88,5.28, 0,-3.48,0, -.24,61],
  [194.594,1.28,-5.03,4.39, 0,-2.54,0, -.065,59],
  [195.949,-1.62,-4.17,3.17, 0,-2.84,0, .21,54],
  [196.906,-3.38,-4.76,4.52, 0,-4.47,0, .12,57],
  [197.667,-1.49,-4.26,2.44, 0,-5.83,0, -.21,52],
  [198.431,1.36,-4.21,2.97, 0,-5.89,0, -.36,51],
  [199.409,3.89,-3.72,5.13, 0,-5.48,0, -.13,56],
  [199.985,4.64,-2.66,7.8, 0,-4.28,0, .18,51],
  [201.508,-2.15,-1.79,9.48, 0,-3.78,0, .044,57],
  [202.081,-6.26,-2.46,7.64, -3.32,-5.9,0, .18,49],
  [203.047,exitX-3.46,-1.56,5.35, exitX,-6,0, .34,52],
  [204.214,exitX-2.32,1.82,3.85, exitX,-6,0, .45,61],
  [205.158,exitX,4.43,.89, exitX,-6,0, .06,53],
  [205.91,exitX,3,.001, exitX,-6,0, .059,45.24],
  [206.136,exitX,3,.001, exitX,-6,0, .059,45.24],
];
// On the first reflected note, cut below the input arm and look down
// the service aisle. The dolly passes the inspection ports on its way
// to the output column. Both views use exactly the same optical path.
const sideView=new URLSearchParams(location.search).get('optics')==='side';
const aisle=[
  [activation[2],18.54,1.6,-8.27, 4.08,1.6,-1.39, -.183,45.5],
  [189.976,18.14,1.87,-8.04, 4.04,2.12,-1.22, -.193,46],
  [190.744,17.61,2.19,-7.78, 3.94,2.78,-1.02, -.173,46.6],
  [191.511,16.96,2.47,-7.55, 3.88,3.14,-.84, -.134,46.9],
  [192.283,16.32,2.62,-7.33, 3.57,3.15,-.61, -.125,46.4],
  [192.874,15.68,2.66,-7.1, 3.17,3.12,-.37, -.149,45.8],
  [193.259,15.11,2.54,-6.94, 2.37,2.76,.66, -.178,44.2],
];
function place(cam:T.PerspectiveCamera,t:number,kick:number,marks:number[][]){
  const i=Math.max(1,marks.findIndex(key=>key[0]>=t));
  const from=marks[i-1],to=marks[i],duration=to[0]-from[0],u=(t-from[0])/duration;
  const prev=marks[i-2]??from,next=marks[i+1]??to;
  // Limit tangents at reversals to stay clear of the optics.
  function at(j:number){
    const a=from[j],b=to[j],s=b-a;
    const velocity=(v:number,w:number,span:number)=>v*w<=0?0:Math.sign(s)*Math.min(Math.abs(s)*1.6,Math.abs(v+w)*duration/span);
    // Enter already moving so the projected star keeps its screen velocity.
    const start=i===1?s*.52:velocity(a-prev[j],s,to[0]-prev[0]);
    const end=velocity(s,next[j]-b,next[0]-from[0]);
    return lerp(a,b,u*u*(3-2*u))+u*(1-u)*((1-u)*start-u*end);
  }
  const accent=kick*(1-ramp(201.51,205.15,t));
  const target=new T.Vector3(at(4),at(5),at(6));
  cam.position.set(at(1),at(2),at(3));cam.lookAt(target);cam.rotateZ(at(7));
  cam.fov=at(8)-accent*(marks===aisle?.34:.96);cam.updateProjectionMatrix();
  return cam.position.distanceTo(target)-(marks===aisle?3.3*(1-ramp(189.43,191.97,t)):0);
}

function build(){
  const world=new T.Scene(),cam=new T.PerspectiveCamera(54,W/H,.043,66),gl=flightRenderer();
  world.background=new T.Color('#060614');world.fog=new T.FogExp2('#08061a',.037);
  const relay=optics(world),move=stage(world),flash=lightPath(world,cam);
  const head=new T.Vector3(),source=new T.Vector3(),edge=new T.Vector3();
  const waves=document.createElement('canvas');waves.width=W;waves.height=H;
  const overlay=waves.getContext('2d',{alpha:false})!;
  const key=new T.DirectionalLight(0xeeeaff,1.35),rim=new T.DirectionalLight(0x8db5ff,1.98);
  key.position.set(4,6,5);rim.position.set(-1,-3,-4);
  world.add(key,rim,new T.HemisphereLight(0xe0e4ff,0x584978,.78));
  return (c:Ctx,t:number)=>{
    const arrive=ramp(186.44,186.585,t),leave=ramp(205.84,206.136,t);
    if(arrive<1)arena(c,t);
    const {kick}=rhythm(t),{x,power}=move(t);
    const inside=!sideView&&t>=aisle[0][0]&&t<aisle[aisle.length-1][0];
    relay(t,x,inside);const focus=place(cam,t,kick,inside?aisle:marks);flash(gl,t,kick,power,focus,inside);
    c.save();c.globalAlpha=arrive;c.drawImage(gl.domElement,0,0);c.restore();
    if(t<gateOpen){
      head.lerpVectors(path[0],path[1],front(t,0));
      edge.copy(head);edge.y+=3*inletPitch(t);
      source.copy(head);source.x+=.5;
      head.project(cam);edge.project(cam);source.project(cam);
      inletStreaks(c,t,kick,(1+head.x)*W/2,(1-head.y)*H/2,
        Math.atan2((head.y-source.y)*H,(source.x-head.x)*W),Math.abs(edge.y-head.y)*H/2);
    }
    if(leave>0){
      // Keep all six arc centres registered through the overhead dissolve.
      coda(overlay,t);
      c.save();c.globalAlpha=leave;c.drawImage(waves,0,0);c.restore();
    }
  };
}
let draw:ReturnType<typeof build>|undefined;
export function lithography(c:Ctx,t:number){(draw??=build())(c,t);}
