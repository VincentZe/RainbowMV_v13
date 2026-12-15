import * as T from 'three';
import { accelerator, runout } from './beam';
import { wake } from './wake';
import { iris } from './iris';
import { type Ctx } from '../draw';
import { dryPluck, handoff, release } from './reprise';
import { flightRenderer, offlineExposure } from '../starFlight';
import { W,H } from '../util';
import { rhythm } from '../rhythm';
import { ramp } from '../sugar/design';
import { colosseum } from './colosseum';
import { plasma, stellarator } from './field';
import { phaseAt, place, project } from './camera';
import { pigment } from '../colourLoss';
import { starFlight } from './pick';

function build(){
  const world=new T.Scene(),cam=new T.PerspectiveCamera(62,W/H,.047,146),gl=flightRenderer();
  world.background=new T.Color('#0c0e19');world.fog=new T.FogExp2('#120e19',.023);
  const hall=colosseum(world),field=stellarator(world),beam=accelerator(),signs=iris();
  return (c:Ctx,t:number)=>{
    const r=rhythm(t),phase=phaseAt(t);
    const ride=place(cam,t,r.kick);
    if(runout(t)<1){
      const lit=[0,1,2,3,4,5].reduce((total,i)=>total+pigment(i,t),0);
      hall(t,r,Math.round(lit),cam);
      // In the first pass the local wavefront removes colour from each
      // strand. The grade and the hall counter follow the whole-machine fade.
      const first=t<release+.42;
      field(t,r,phase,first?3:lit,ride,first?ramp(152.06,152.37,t):0);
      const exposure=offlineExposure ? .0035*ramp(152.05,153.92,t)*(1-ramp(157.34,157.86,t)) : 0;
      c.save();
      if(exposure>0){
        for(const dt of [-exposure,exposure]){
          place(cam,t+dt,r.kick);gl.render(world,cam);
          c.globalAlpha=dt<0?1:.5;c.drawImage(gl.domElement,0,0);
        }
        c.globalAlpha=.63;place(cam,t,r.kick);
      }
      gl.render(world,cam);
      if(t>168.8&&t<174.63)signs(gl,t,r,cam);
      c.drawImage(gl.domElement,0,0);c.restore();
    }
    const pick=t<152.07?dryPluck(c,t,(a,i)=>project(plasma(a,i,phase,t,ride),cam)):undefined;
    wake(c,t,cam,r,phase,ride);
    if(t>=handoff.at-1e-6&&t<release)starFlight(c,t,pick);
    if(runout(t)>0)beam(c,gl,cam,t,phase,r);
  };
}
let rig:ReturnType<typeof build>|undefined;
export function arena(c:Ctx,t:number){
  if(t<=151.24){dryPluck(c,t);return}
  (rig??=build())(c,t);
}
