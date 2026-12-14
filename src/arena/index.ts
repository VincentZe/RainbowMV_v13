import * as T from 'three';
import { LINES } from '../data';
import { type Ctx, fillBg } from '../draw';
import { dryPluck } from '../strings';
import { flightRenderer, offlineExposure } from '../starFlight';
import { ink, paper, signal, tau } from '../spectrum';
import { W,H,lerp } from '../util';
import { land, rhythm, strike } from '../rhythm';
import { ramp } from '../sugar/design';
import { colosseum } from './colosseum';
import { axis } from './path';
import { plasma, stellarator } from './field';
import { phaseAt, place, project } from './camera';
import { pigment, refraction } from '../colourLoss';

// Flatten the last field lines into the spirograph printed beside IN.
// Each line starts on the actual torus, winding through the same five bays.
function unwind(c:Ctx,t:number,cam:T.PerspectiveCamera,r:ReturnType<typeof rhythm>){
  const split=.29*land(t-160.978,.2)+.28*land(t-161.172,.15)+.43*land(t-161.367,.14);
  const m=.45*split+.55*ramp(160.78,161.535,t),end=LINES[16].start;
  const spin=-((t-end)*.27+.29*(r.drive-strike('kick',end).travel)+.42*r.snare);
  c.save();c.globalAlpha=ramp(160.41,160.91,t);
  for(let j=0;j<24;j++){
    const w=239+37*Math.sin(j*.22+(t-end)*2.2)+45*r.kick+39*r.voice;
    const v=spin+j*.079,s=Math.sin(v),co=Math.cos(v);
    c.beginPath();
    for(let i=0;i<=160;i++){
      const u=tau*i/160,phi=j*tau/24+3*u-t;
      const [px,py]=project(axis(Math.PI/2-u,1.23*Math.sin(phi),1.05*Math.cos(phi)),cam);
      const x=w*Math.cos(u),y=(63+j*7)*Math.sin(u);
      c.lineTo(lerp(px,365+x*co-y*s,m),lerp(py,518+y*co+x*s,m));
    }
    c.strokeStyle=j===12?signal:paper;c.lineWidth=j===12?11:1.9;c.stroke();
  }
  c.restore();
}

function build(){
  const world=new T.Scene(),cam=new T.PerspectiveCamera(62,W/H,.047,146),gl=flightRenderer();
  world.background=new T.Color('#0c0e19');world.fog=new T.FogExp2('#120e19',.023);
  const hall=colosseum(world),field=stellarator(world);
  return (c:Ctx,t:number)=>{
    const r=rhythm(t),phase=phaseAt(t);
    const lit=[0,1,2,3,4,5].reduce((total,i)=>total+pigment(i,t),0);
    const enter=ramp(151.46,152.15,t),exit=ramp(160.57,161.11,t);
    const ride=place(cam,t,r.kick);
    if(exit<1){
      hall(t,r,Math.round(lit));field(t,r,phase,lit,ride,refraction(t));
      const exposure=offlineExposure ? .0035*ramp(154.27,154.71,t)*(1-ramp(157.34,157.86,t)) : 0;
      c.save();
      if(exposure>0){
        for(const dt of [-exposure,exposure]){
          place(cam,t+dt,r.kick);gl.render(world,cam);
          c.globalAlpha=dt<0?1:.5;c.drawImage(gl.domElement,0,0);
        }
        c.globalAlpha=.63;place(cam,t,r.kick);
      }
      gl.render(world,cam);c.drawImage(gl.domElement,0,0);c.restore();
    }
    if(enter<1){
      c.save();c.globalAlpha=1-ramp(151.9,152.15,t);
      dryPluck(c,t,{mix:enter,point:(u,i)=>project(plasma((u-.5)*1.56,i,phase),cam)});c.restore();
    }
    if(exit>0){c.save();c.globalAlpha=exit;fillBg(c,ink);c.restore()}
    if(t>160.41)unwind(c,t,cam,r);
  };
}
let rig:ReturnType<typeof build>|undefined;
export function arena(c:Ctx,t:number){
  if(t<=151.46){dryPluck(c,t);return}
  (rig??=build())(c,t);
}
