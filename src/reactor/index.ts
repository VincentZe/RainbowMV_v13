import * as T from 'three';
import type { Ctx } from '../draw';
import { LINES } from '../data';
import { dryPluck } from '../strings';
import { flightRenderer } from '../starFlight';
import { land, rhythm, strike } from '../rhythm';
import { ramp } from '../sugar/design';
import { W, H } from '../util';
import { core } from './core';
import { deck, hallView } from './approach';
import { grateMid } from './layout';
import { loadingDeck } from './deck';
import { reactorLights } from './light';
import { tankBank } from './bank';
import { bufferHall, containment, pipework, vessel, plate, white, warm, kit } from './works';

function path(keys:number[][]){return new T.CubicInterpolant(keys.map(k=>k[0]),keys.flatMap(k=>k.slice(1)),8);}
// Eye, target, bank, lens. Cross the grating between two tanks, then
// track underneath the star and surface on the far side of the hatch.
const orbit=path([
  [127.53,-1.3,7.47,25.6, 0,10.67,1, .07,65],
  [128.308,.4,12.1,17.9, 0,13.74,0,.028,56],
  [128.83,5.9,19.28,15.71, -.5,10.99,0,-.073,63],
  [129.268,9.9,24.03,12.8,2.48,6.16,1,-.14,73],
  [129.67,11.81,17.54,9.26,11.61,.74,5.36,-.11,78],
  [130.019,grateMid*Math.sqrt(3)/2,deck,grateMid/2,9.13,-6.4,3.19,.14,83],
  [130.47,12.27,-2.69,5.89,4.2,-5.7,.8,.225,79],
  [130.89,11.54,-8.21,3.99,1.4,-5.6,-1.96,.056,77],
  [131.38,10.5,-17.63,-.21,.8,-9.8,-.74,-.124,82],
  [131.88,4.71,-29.16,-3.34,.47,-12.32,-.47,-.13,87],
  [132.345,.32,-33.84,-1.69,-.05,-12.9,.01,-.018,87],
  [132.79,-.54,-31.11,-3.12,.02,-12.42,.07,.063,88],
  [133.098,-1.43,-24.41,-8.7,-.42,-11.42,.34,.159,82],
  [133.49,-1.12,-12.3,-12.41,0,-6.23,-.91,.08,75],
  [133.882,-.44,-1.26,-14.15,.3,10.97,-11.27,-.12,80],
  [134.12,0,deck,-grateMid,.48,15.47,-5.87,-.14,83],
  [134.36,1.65,12.41,-15.18,1.51,13.07,.15,-.12,76],
  [134.63,6.14,17.61,-13.42,1.76,8.31,-.11,-.038,70],
  [134.87,10.38,20.46,-11.11,1.36,5.94,-.37,.037,68],
  [135.43,13.41,16.48,-6.42,2.4,5.08,-1,.144,61],
  [136.19,7.21,11.34,-11.42,1.22,5.67,-2,.12,62],
  [136.96,.26,13.82,-12.69,0,4.83,0,.046,65],
  [137.93,-8.91,19.36,-9.83,0,4.33,0,-.08,66],
  [139.27,-10.53,21.82,2.33,0,4.51,0,-.11,65],
  [140.04,-5.83,20.71,7.08,0,4.38,0,-.02,64],
  [140.99,-.22,15.52,5.89,0,4.44,0,.16,65],
  [141.61,1.9,10.3,2.64,-.39,2.4,0,.33,73],
  [142.33,1.27,5.95,.32,-.4,-2.45,0,.27,79],
  [143.12,1.02,.18,-2.99,-.24,-3.42,.4,.04,76],
  [144.07,-1.88,-.97,-4.04, .54,-3.26,1,-.125,68],
  [144.65,-4.05,-.38,-1.68,1.2,-3.29,-.5,-.08,69],
  [145.8,-3.05,2.16,3.82,0,-3.7,.4,.11,72],
  [146.77,1,8.1,3.13,0,-2,0,.28,72],
  [147.56,1.62,13.71,1.17,.1,1,0,.15,77],
  [148.47,.16,11.8,1.9,0,-2.47,0,-.04,68],
  [148.95,.56,1.48,.63,.32,-4,.32,.02,63],
  [149.15,.45,-1.67,.45,.32,-4,.32,.09,61],
  [149.27,.39,-2.14,.39,.31,-4,.31,.11,60],
]);
const proof=path([
  [154.8, -3.21,3.61,4.11,0,-4.23,0,.084,69],
  [155.58,-2.44,1.61,4.09,0,-4.36,0,.042,65],
  [156.37,.41,-.45,4.78,.15,-4.12,0,-.107,62],
  [157.13,3.82,.47,3.7,0,-4.23,0,-.042,65],
  [157.7,4.24,2.57,.74,0,-4.42,0,.11,68],
  [158.5,1.28,7.79,-1.55,0,-4.95,0,.16,63],
]);

function signs(world:T.Scene){
  const cue=(i:number)=>LINES[12].words[i].start;
  const gates:[number,string][]=[[LINES[11].words[8].start,'FACILITY'],[88.44,'IN THE'],[cue(2),'RAINBOW'],[cue(3),'FACTORY'],[cue(4),'WHERE'],[cue(5),'ALL YOUR'],[cue(7),'FEARS'],[cue(9),'HORRORS'],[cue(10),'COME'],[cue(11),'TRUE']];
  const mounts=gates.map(([at,word],j)=>{
    const mount=new T.Group(),k=kit(mount);world.add(mount);
    const w=Math.min(8.6,word.length*1.45+.83);
    plate(mount,word,w,1.94,j===6||j===7?warm:white,j===9?warm:undefined);
    for(const s of [-1,1]){
      k.box(0,s*.99,-.13,w+.18,.081,.31,warm,true);
      k.box(s*(w/2-.32),3.4,-.19,.061,5.14,.09,white);
      k.box(s*(w/2-.32),1.22,-.19,.24,.48,.32,warm,true);
    }
    k.finish();return {mount,at,until:gates[j+1]?.[0]??93.94};
  });
  return (t:number,cam:T.PerspectiveCamera)=>{
    mounts.forEach(({mount:m,at,until},i)=>{
      const dt=t-at,end=t-until;
      m.visible=dt>-.148&&end<.014;
      if(!m.visible)return;
      const arrive=land(dt,.148),exit=land(end,.125);
      const close=ramp(91.75,93.6,t);
      const d=7.9-1.56*Math.max(0,dt)-1.71*exit-3.98*close;
      m.position.set(0,.18+(5-2*close)*exit,-d);m.position.applyQuaternion(cam.quaternion).add(cam.position);
      m.rotation.set(-.28*(1-arrive),cam.rotation.y*.53,(i%2?1:-1)*(.034+.22*(1-arrive)));
      m.scale.setScalar((.41+.59*arrive)*(1-.37*close));
      m.scale.y*=arrive;
    });
  };
}

// The last swoop flattens the staircase. Follow its actual projected
// diagonals as they narrow to lines, exposing the unprinted strings.
function matchStrings(c:Ctx,t:number,cam:T.PerspectiveCamera){
  dryPluck(c,149.25+(t-149.25)*.08);
  const p=new T.Vector3(),strips=new Path2D();
  for(let i=-6;i<=9;i++){
    const thickness=.53*(1-ramp(149.036-.006*Math.abs(i),149.25-.007*Math.abs(i),t));
    if(!thickness)continue;
    for(const [s,side] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const centre=.233*(i+side*thickness);
      p.set(centre+6*s,-3.979,centre-6*s).project(cam);
      const x=W*(1+p.x)/2,y=H*(1-p.y)/2;
      if(s===-1&&side===-1)strips.moveTo(x,y);else strips.lineTo(x,y);
    }
    strips.closePath();
  }
  c.clip(strips);
}

function build(){
  const world=new T.Scene(),cam=new T.PerspectiveCamera(65,W/H,.055,147),gl=flightRenderer();
  world.background=new T.Color('#07121d');world.fog=new T.FogExp2('#081620',.022);
  const machine=new T.Group();world.add(machine);
  const flow=pipework(world);bufferHall(world,flow.pipe);containment(world);
  const engage=tankBank(world,flow.pipe);
  const axial=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,Math.PI));
  const {ring,readout}=vessel(machine),animate=core(machine),lyrics=signs(world),reload=loadingDeck(world);
  const light=reactorLights(world);
  const key=new T.DirectionalLight(0xe8f4ff,2.08);key.position.set(5,14,9);
  const rim=new T.DirectionalLight(0xff9778,1.64);rim.position.set(-6,7,-7);
  const lamp=new T.PointLight(0x9bedff,70,21),charge=new T.PointLight(0xff5930,52,15);
  world.add(new T.HemisphereLight(0xc3e7ff,0x473947,1.25),key,rim,lamp,charge);
  return (c:Ctx,t:number)=>{
    const r=rhythm(t),entry=t<100,field=t>=154;
    const [x,y,z,tx,ty,tz,roll,fov]=entry?hallView(t):(field?proof:orbit).evaluate(t);
    cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);cam.rotateZ(roll);
    // At the pole lookAt has no stable roll. Ease into the axial elevation
    // on the downbeat, keeping the two opposing tanks exactly horizontal.
    const overhead=ramp(131.66,132.22,t)*(1-ramp(132.57,133.13,t));
    if(overhead){
      cam.position.x*=1-overhead;cam.position.z*=1-overhead;
      cam.quaternion.slerp(axial,overhead);
    }
    cam.fov=fov-r.kick*(entry?.45*ramp(87.85,88.4,t):1.15);cam.updateProjectionMatrix();
    const travel=r.drive-strike('kick',entry?86:127.53).travel;
    ring.rotation.y=.26*t+travel*.059;
    readout(t);reload(t);engage(t);light(t,r);
    lamp.position.copy(cam.position);lamp.position.y+=.23;lamp.intensity=44+29*r.kick;
    charge.position.set(0,entry?10:3.8,entry?z-5:0);charge.intensity=82+80*r.snare+44*r.kick;
    flow.update(t,travel,r.kick);lyrics(t,cam);animate(t,r);
    gl.render(world,cam);
    c.save();
    if(t>149.035&&t<149.25)matchStrings(c,t,cam);
    c.drawImage(gl.domElement,0,0);c.restore();
  };
}

let rig:ReturnType<typeof build>|undefined;
export function reactor(c:Ctx,t:number){(rig??=build())(c,t);}
