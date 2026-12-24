import * as T from 'three';
import type { Ctx } from '../draw';
import { dryPluck } from '../arena/reprise';
import { flightRenderer, offlineExposure } from '../starFlight';
import { rhythm, strike } from '../rhythm';
import { ramp } from '../sugar/design';
import { W, H } from '../util';
import { core } from './core';
import { approach, bridge, impact, transfer } from '../return/path';
import { recoveryLine } from '../return/reels';
import { deck, hallView } from './approach';
import { entryPanel, exitPanel, grateMid, panelAngle } from './layout';
import { loadingDeck } from './deck';
import { upperHall } from './hall';
import { reactorLights } from './light';
import { reactorEnergy } from './energy';
import { launchImpact } from './launch';
import { tankBank } from './bank';
import { bufferHall, containment, pipework, vessel } from './works';
import { lyricGates } from './gates';

function path(keys:number[][]){return new T.CubicInterpolant(keys.map(k=>k[0]),keys.flatMap(k=>k.slice(1)),8);}
// Eye, target, bank, lens. Cross the grating between two tanks, then
// track underneath the star and surface on the far side of the hatch.
const crossing=(panel:number)=>[grateMid*Math.sin(panelAngle(panel)),deck,grateMid*Math.cos(panelAngle(panel))];
const orbit=path([
  ...approach,
  [127.53,-1.3,7.47,25.6, 0,10.67,1, .07,65],
  [128.308,.4,10.47,13.69, 0,13.37,0,.028,58],
  [128.694,4.22,15.23,11.48, -1.48,12.48,-1.7,-.076,59],
  [128.96,7.18,20.79,11.85, -1.39,9.26,-1.98,-.117,66],
  [129.268,9.9,24.03,12.8,2.48,6.16,1,-.14,73],
  [129.67,11.81,17.54,9.26,11.61,.74,5.36,-.11,78],
  [130.019,...crossing(entryPanel),9.13,-6.4,3.19,.14,83],
  [130.47,12.27,-2.69,5.89,4.2,-5.7,.8,.225,79],
  [130.89,11.54,-8.21,3.99,1.4,-5.6,-1.96,.056,77],
  [131.38,10.5,-17.63,-.21,.8,-9.8,-.74,-.124,82],
  // Sweep below the hub on the same bearing change all the way up. The
  // off-axis low point keeps the aim stable and clears all six tank ends.
  [131.88,6.29,-29.16,-4.58,.37,-11.94,-.33,-.108,87],
  [132.345,0,-34.12,-5.94,0,-11.91,0,0,89],
  [132.79,-6.66,-30.7,-4.58,-.67,-11.98,.22,.118,87],
  [133.098,-10.74,-23.41,-1.18,-.54,-10.98,.47,.181,82],
  // Keep the hub on the inside of the turn. Rise past the grate in
  // profile so the cross members wipe downwards across the frame.
  [133.49,-12.53,-12.3,4.32,-1.55,-9.48,1.15,.099,77],
  [133.734,-12.41,-5.49,6.19,-2.72,-5.85,2.19,-.025,79],
  [133.96,-13.1,1.47,6.98,-2.58,.36,2.43,-.096,79],
  [134.12,...crossing(exitPanel),-2.19,4.98,2.13,-.126,78],
  [134.31,-11.27,11.68,10.83,-.92,7.08,2.15,-.139,75],
  [134.53,-5.01,16.42,14.92,2.33,9.07,4.52,-.12,72],
  [134.848,5.12,19.87,14.03,1.29,6.4,1.41,-.067,68],
  [135.229,13.12,17.59,4.78,.51,5.71,-.99,.01,64],
  [135.596,14.33,13.1,-4.48,2.22,5.65,-.39,.129,62],
  [136.001,10.78,9.29,-5.88,3.69,5.42,-1.96,.074,66],
  [136.272,8.27,9.47,-7.96,2.12,4.37,-2.09,-.018,70],
  [136.578,5.94,12.64,-10.3,.32,4.6,-.63,-.098,72],
  [137.15,-.31,19.65,-13.76,0,5.22,0,-.046,69],
  [137.93,-8.91,21.48,-9.83,0,4.33,0,-.08,66],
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
export function returnPose(t:number,kick:number){
  const view=Array.from<number>(orbit.evaluate(t));
  impact(view,t);
  view[7]-=1.15*kick*ramp(122.95,123.3,t);
  return view;
}
// The last swoop flattens the staircase. Follow its actual projected
// diagonals as they narrow to lines, exposing the unprinted strings.
function matchStrings(c:Ctx,t:number,cam:T.PerspectiveCamera){
  dryPluck(c,t);
  const p=new T.Vector3(),strips=new Path2D();
  for(let i=-6;i<=9;i++){
    const thickness=.53*(1-ramp(149.036-.006*Math.abs(i),149.222-.007*Math.abs(i),t));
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
  const engage=tankBank(world,flow.pipe),hall=upperHall(world,flow.pipe);
  const {ring,readout}=vessel(machine),animate=core(machine),lyrics=lyricGates(world),reload=loadingDeck(world);
  const light=reactorLights(world),shutter=cam.clone(),energy=reactorEnergy(cam),launch=launchImpact();
  let recover:ReturnType<typeof recoveryLine>|undefined;
  const key=new T.DirectionalLight(0xe8f4ff,2.08);key.position.set(5,14,9);
  const rim=new T.DirectionalLight(0xff9778,1.64);rim.position.set(-6,7,-7);
  const lamp=new T.PointLight(0x9bedff,70,21),charge=new T.PointLight(0xff5930,52,15);
  const sky=new T.HemisphereLight(0xc3e7ff,0x473947,1.25);
  world.add(sky,key,rim,lamp,charge);
  return (c:Ctx,t:number)=>{
    const r=rhythm(t),entry=t<100;
    const tracking=t>=transfer&&t<bridge;
    if(tracking)recover??=recoveryLine(world);
    recover?.(t,r);
    const [x,y,z,tx,ty,tz,roll,fov]=entry?hallView(t):tracking?returnPose(t,r.kick):orbit.evaluate(t);
    cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);cam.rotateZ(roll);
    const stop=Math.max(0,t-136.769),shock=Math.sin(stop*67)*Math.exp(-stop*13);
    cam.position.y+=shock*.107;cam.rotateZ(shock*.007);
    cam.fov=tracking?fov:fov-r.kick*(entry?.45*ramp(87.85,88.4,t):1.15)+.72*shock;cam.updateProjectionMatrix();
    const travel=r.drive-strike('kick',entry?86:127.53).travel;
    ring.rotation.y=.26*t+travel*.059;
    readout(t);reload(t);engage(t);light(t,r);hall(t);
    const dim=ramp(134.44,134.88,t)*(1-ramp(140.32,142.14,t));
    sky.intensity=1.25-.79*dim;key.intensity=2.08-1.49*dim;rim.intensity=1.64-1.14*dim;
    lamp.position.copy(cam.position);lamp.position.y+=.23;lamp.intensity=(44+29*r.kick)*(1-.82*dim);
    charge.position.set(0,entry?10:3.8,entry?z-5:0);charge.intensity=82+80*r.snare+44*r.kick;
    flow.update(t,travel,r.kick);lyrics(t);animate(t,r);
    c.save();
    // Short shutter on the fast corner and the rails. Keep the centre
    // sample sharp so the registration marks and lettering stay legible.
    const span=offlineExposure ? .0028*ramp(124.31,124.73,t)*(1-ramp(126.62,127.04,t)) : 0;
    if(span>.0002){
      for(const dt of [-span,span]){
        const [a,b,d,u,v,w,bank,lens]=returnPose(t+dt,r.kick);
        shutter.position.set(a,b,d);shutter.lookAt(u,v,w);shutter.rotateZ(bank);
        shutter.fov=lens;shutter.updateProjectionMatrix();gl.render(world,shutter);
        c.globalAlpha=dt<0 ? 1 : .5;c.drawImage(gl.domElement,0,0);
      }
      c.globalAlpha=.6;
    }
    energy(gl,t,r,()=>gl.render(world,cam));
    if(t>149.035&&t<149.25)matchStrings(c,t,cam);
    c.drawImage(gl.domElement,0,0);
    launch(c,gl,cam,t);
    c.restore();
  };
}

let rig:ReturnType<typeof build>|undefined;
export function reactor(c:Ctx,t:number){(rig??=build())(c,t);}
