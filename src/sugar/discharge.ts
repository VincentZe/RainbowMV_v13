import * as T from 'three';
import { pluck } from '../data';
import type { Ctx } from '../draw';
import { clamp, ease, hash2, invLerp, lerp } from '../util';
import { arcLight } from './arcLight';
import { cos, dot, ramp, silk, sin } from './design';
import type { Rhythm } from './percussion';

// Kick transients in the source track. The sixth jaw misses the first time.
const contacts=[50.072,50.850,51.234,51.810,52.195,54.891];
const escape=52.379, catchAt=54.502, pull=54.692, lock=contacts[5];
const violet=5;
const star=(x:number)=>new T.Vector3(x,7.66,-5.56);

export function filaments(t:number,r:Rhythm,pitch:number){
  const enter=ramp(48.18,49.3,t);
  const free=ease.outBack((t-escape)/.42)*(1-.22*ramp(catchAt,pull,t))*(1-ramp(pull,lock,t));
  return silk.map((color,i)=>{
    const j=i-2.5, at=contacts[i], dt=t-at;
    const accent=Math.abs(pluck(t,i)), hit=r.banks[i%3];
    const stop=-12.5+j*.81-(5-i)*.62*enter;
    const closed=i===violet?ramp(pull,lock,t):ramp(.018,.154,dt);
    const gap=lerp(.35+.95*hit+.57*accent,1.02-.985*closed,enter);
    const swing=(.53*hit+.34*accent)*(1-.88*enter);
    // The metal jaws stay on the datum while a travelling wave lifts the cable.
    function sample(x:number,fixed=false){
      const q=ramp(-22,-7,x),dx=x-stop;
      let y=j*pitch*q+(1-ramp(-16,-3,x))*swing, z=3.6+j*1.06*(1-q);
      if(!fixed){
        const age=dt-Math.abs(dx)/23;
        if(age>0&&age<.85){
          const wave=sin(age*34)*Math.exp(-age*6.1)*ramp(0,-1.5,x)*ramp(-35,-27,x);
          y-=wave*(i===violet?.96:.66);z+=wave*.38;
        }
        if(i===violet&&free>0){
          const span=ramp(-24,-13,x)*ramp(-1,-9,x), phase=(t-escape)*6.7-dx*.75;
          const curl=span*free, tug=ramp(catchAt,pull,t);
          y+=curl*(3.25+(1-tug)*(1.56*sin(phase)+.53*sin(phase*1.68+1.4)));
          z+=curl*(3.38+1.54*cos(phase*.83)+.7*sin(dx*1.13));
        }
      }
      return new T.Vector3(x,y,z);
    }
    const isolate=ramp(52.36,52.69,t)*(1-ramp(54.84,55.41,t));
    const ink=new T.Color(color).multiplyScalar(1-(i===violet?0:.84)*isolate);
    const packet=stop+Math.max(0,dt-.074)*31;
    return {i,at,accent,hit,stop,gap,closed,sample,packet,ink:'#'+ink.getHexString(),
      point:sample(stop),source:star(i===0||i===3?-21.6:-5.4),loose:i===violet?free:0};
  });
}
export type Rails=ReturnType<typeof filaments>;

const crossArcs=[48.35,48.53,48.733];
const ice='#4deaff';
const pulse=(dt:number)=>ramp(-.027,0,dt)*(1-ramp(.038,.235,dt))*(.88+.12*cos(63*dt));

// A fixed light budget keeps shader variants and seeking independent of the beat.
export function powerGrid(world:T.Scene){
  const emitter=new T.PointLight(ice,0,12), impact=new T.PointLight(ice,0,10), travelling=new T.PointLight(ice,0,9);
  world.add(emitter,impact,travelling);
  return (t:number,rails:Rails,r:Rhythm)=>{
    const wire=rails[violet],socket=wire.sample(wire.stop,true);
    const climb=ease.outCubic((t-49.25)/.52),charge=ramp(49.19,49.77,t)*(1-ramp(50.07,50.35,t));
    const reach=new T.Vector3(-21.6,-1.3+8.96*climb,-5.42);
    const events=rails.slice(0,5).map(s=>({at:s.at,target:s.point,from:s.source,i:s.i}));
    events.push({at:escape,target:socket,from:wire.source,i:violet},
      {at:53.135,target:socket,from:star(-21.6),i:violet},
      {at:catchAt,target:wire.point,from:wire.source,i:violet},
      {at:pull,target:wire.point,from:socket,i:violet},
      {at:lock,target:socket,from:star(-21.6),i:violet});
    const active=events.reduce((a,b)=>pulse(t-b.at)>pulse(t-a.at)?b:a);
    const strength=pulse(t-active.at),wake=pulse(t-53.913);
    emitter.position.copy(strength>0?active.from:reach);emitter.position.z+=1.05;
    emitter.intensity=charge*12+strength*49+(t>=49.16&&t<49.31?26*r.drive:0);
    if(t>=48.32&&t<49.16){
      const arcs=crossArcs.map(at=>pulse(t-at));
      const level=Math.max(...arcs),x=-21.6+5.4*arcs.indexOf(level);
      emitter.position.set(x+2.7,2.89,-5.21);emitter.intensity=level*89;
    }
    impact.position.copy(active.target);impact.position.z+=1.31;impact.position.y+=.67;
    impact.intensity=78*strength;impact.color.set(silk[active.i]).lerp(new T.Color(ice),.16);
    const packet=rails.find(s=>t>s.at+.076&&s.packet<.6);
    travelling.intensity=0;
    if(wire.loose>0){
      travelling.position.copy(wire.point);travelling.position.y-=1.13;
      travelling.color.set('#b576ff');travelling.intensity=45*wire.loose+111*wake;
    }else if(packet){
      travelling.position.copy(packet.sample(packet.packet));travelling.position.z+=.95;
      travelling.color.set(packet.ink);travelling.intensity=41*ramp(.6,-1,packet.packet);
    }
    if(t>55.44&&t<56.17){
      const y=3.4+13*invLerp(55.44,55.96,t);
      emitter.position.set(0,y,4.49);impact.position.set(0,-y,4.49);
      impact.color.set(ice);impact.intensity=emitter.intensity=65*(1-ramp(55.94,56.13,t));
    }
    return (c:Ctx,cam:T.PerspectiveCamera)=>{
      if(t<48.23||t>56.54)return;
      const {project,flash,bloom,bolt,sparks}=arcLight(c,cam,t);
      c.save();c.globalCompositeOperation='lighter';
      if(t<49.3){
        for(const [j,at] of crossArcs.entries()){
          const x=-21.6+5.4*j,dt=t-at,amount=pulse(dt);
          const left=new T.Vector3(x+.71,2.58,-5.95),right=new T.Vector3(x+4.69,3.15,-5.95);
          bolt(left,right,j,ice,amount,.57);flash(left,ice,amount,.86);flash(right,ice,amount,.86);
          flash(star(j===2?-5.4:-21.6),ice,amount,.92);
        }
      }
      if(t>=49.16&&t<50.28){
        const a=ramp(49.16,49.31,t)*(1-ramp(50.06,50.23,t));
        for(const side of [-1,1]){
          const base=new T.Vector3(-21.6+.36*side,reach.y-5.2,-5.73);
          bolt(base,reach,9+side,ice,a,.49);
          const node=new T.Vector3(-21.6+side*3.83,7.86,-5.7);
          bolt(node,star(-21.6),17+side,ice,a*ramp(.74,1,climb),.59);
        }
        flash(reach,ice,a*(1-ramp(.84,1,climb)),.76);
        flash(star(-21.6),ice,charge,.89);
        sparks(star(-21.6),t-49.79,151,ice,24);
      }
      for(const [j,{at,target,from,i}] of events.entries()){
        const dt=t-at;
        if(dt<-.03||dt>.48)continue;
        const a=pulse(dt),col=silk[i];
        const miss=at===53.135;
        bolt(from,target,41+j,col,a,miss?.83:1.37);
        if(at===catchAt||at===lock)bolt(at===catchAt?star(-21.6):wire.source,target,74+j,col,a,.93);
        if(at===pull)bolt(wire.source,target,80,col,a,.84);
        flash(from,ice,a*.87,1.18);flash(target,col,a,miss?1.1:1.32);
        sparks(target,dt,61+j,col,at===lock?66:36);
      }
      for(const s of rails){
        if(t<s.at+.074||s.packet>1.4)continue;
        flash(s.sample(Math.min(s.packet,0)),silk[s.i],ramp(1.4,0,s.packet),.88);
      }
      if(wire.loose>0){
        const light=clamp(wire.loose),color='#b365ff';
        // Separate, phase-lagged filaments trace the crest as the cable lashes out.
        for(let k=0;k<3;k++){
          const strand=new Path2D();
          for(let j=0;j<=112;j++){
            const x=-22+j*.177,p=wire.sample(x),phase=x*1.48-t*10.7+k*2.1;
            const span=light*ramp(-22,-16,x)*ramp(-2,-8,x);
            p.y+=span*(.28+.13*k)*sin(phase);p.z+=span*.62*cos(phase*.8);
            const q=project(p);
            strand.lineTo(q.x,q.y);
            if(k===0&&j%3===0)bloom(q,q.scale*.79,color,span*.108);
          }
          c.globalAlpha=light*(.51+.24*r.hat);c.lineWidth=k===1?3.3:1.8;
          c.strokeStyle=k===1?'#ffa2fa':'#9878ff';c.stroke(strand);
        }
        for(let j=0;j<82;j++){
          const u=(hash2(j,7)+(t-escape)*.74)%1,p=wire.sample(-20+16*u);
          p.y+=light*(hash2(j,14)-.5)*2.5;p.z+=light*(hash2(27,j)-.5)*2;
          const q=project(p);c.globalAlpha=light*sin(u*Math.PI);
          dot(c,q.x,q.y,1+3*hash2(j,17),j%4?color:'#ffdbff');
        }
        flash(wire.point,'#c583ff',light*(.38+wake*.62),1.2);
        sparks(wire.point,t-53.913,234,'#cb84ff',20);
      }
      if(t>55.44){
        const v=invLerp(55.44,55.96,t);
        for(const side of [-1,1]){
          const front=new T.Vector3(0,side*(3.4+13*v),3.52);
          flash(front,ice,(1-ramp(55.94,56.13,t))*.87,2.71);
          sparks(front,t-55.93,101+side,ice,27);
        }
      }
      c.restore();
    };
  };
}

// Time, camera position, aim, roll (radians), vertical lens angle. Separate
// splines keep momentum through each accent without filtering across edits.
type Pose=[number,number,number,number,number,number,number,number,number];
function shot(keys:Pose[]){
  return new T.CubicInterpolant(keys.map(k=>k[0]),keys.flatMap(k=>k.slice(1)),8);
}

// Start the dive behind the drum so the rails are already rushing past
// as the last bearing clears. Bank over the feed and climb the flutes.
const climbShot=shot([
  [46.36, -37.6,12.15,13.6, -26.7,.12,3.6, -.05,51],
  [47.35, -34.9,11.6,12.53, -25.7,.07,3.6, -.18,54],
  [47.78, -31.56,9.77,11.16, -23.1,0,3.6, -.235,56],
  [48.00, -29.38,7.66,9.91, -21.12,0,3.6, -.216,53],
  [48.22, -27.22,5.05,8.28, -18.8,.09,3.43, -.158,50],
  [48.45, -25.33,2.74,6.49, -16.54,.13,3.08, -.09,54],
  [48.73, -22.94,1.26,4.43, -14.9,.91,2.03, .065,60],
  [48.97, -21.12,1.13,4.34, -16.26,.23,-.94, .17,59],
  [49.14, -20.04,1.39,3.88, -18.91,-.86,-4.32, .145,57],
  [49.24, -19.61,1.52,2.9, -20.82,-.21,-5.62, .084,54],
  [49.32, -19.4,1.62,1.9, -21.51,2.13,-5.54, .01,52],
  [49.48, -19.21,3.88,-.22, -21.68,5.48,-5.53, -.135,49],
  [49.72, -20.05,6.53,-1.64, -21.72,7.52,-5.61, -.16,44],
  [49.94, -21,7.38,-1.94, -21.58,7.55,-5.61, -.085,43],
  [50.072,-21.49,7.54,-1.98, -21.26,6.94,-5.61, -.05,45],
]);

// One descending arc becomes a travelling close-up along all five strikes.
const captureShot=shot([
  [50.06, -10.69,.62,14.72, -17.44,2.89,.7, -.135,50],
  [50.25, -11.31,-.61,13.36, -17.29,1.19,1.32, -.09,51],
  [50.52, -12.69,-2.18,9.23, -16.86,-.32,2.02, .035,53],
  [50.85, -14.52,-2.96,6.33, -16.08,-.38,2.54, .16,48],
  [51.04, -14.84,-2.8,6.02, -15.71,-.43,2.82, .12,47],
  [51.234,-15.04,-2.34,6.14, -14.79,-.23,3.29, .016,45],
  [51.44, -15.34,-1.94,6.55, -14.36,-.13,3.52, -.11,46],
  [51.81, -15.16,-1.07,7.69, -13.18,.42,3.79, -.205,49],
  [52.02, -14.16,-.56,7.88, -12.61,.74,3.88, -.17,48],
  [52.195,-12.93,.38,7.96, -11.77,1.21,4, -.115,46],
  [52.38, -11.66,1.4,8.38, -10.67,1.96,4, -.05,49],
]);

// The eye keeps flying while the cable whips across it. Run out along the
// last pulse to the nip, then open up around the shaft as the colour spreads.
const releaseShot=shot([
  [52.36, -19.86,2.31,15.61, -10.02,2.38,3.92, -.092,51],
  [52.65, -18.06,3.72,18.8, -9.46,3.62,4.97, -.13,54],
  [53.135,-13.41,4.71,20.72, -10.83,4.16,5.81, .042,51],
  [53.52, -9.38,5.52,20.05, -11.08,4.42,6.22, .118,49],
  [53.913,-5.76,7.54,17.95, -10.48,4.81,6.97, .07,49],
  [54.22, -5.02,8.24,16.61, -9.69,5.06,7.31, -.011,51],
  [54.502,-6.08,7.55,15.79, -10.19,5.24,7.17, -.119,52],
  [54.692,-8.27,6.01,13.31, -10.51,4.26,6.4, -.105,50],
  [54.891,-10.93,2.86,8.32, -10.49,2.16,3.98, .042,46],
  [54.97, -11.27,2.26,7.73, -10.22,2.04,3.93, .083,48],
  [55.07, -10.61,1.99,7.56, -8.17,2.08,3.79, .131,52],
  [55.18, -8.74,1.66,7.37, -5.21,2.34,3.68, .167,56],
  [55.32, -5.83,1.1,8.01, -1.22,2.49,3.59, .134,59],
  [55.454,-4.72,.13,11.34, -.21,1.42,2.72, .088,60],
  [55.63, -4.11,-2.01,20.41, 0,.25,1.1, .05,57],
  [55.89, -2.87,-1.6,38.23, 0,0,0, .013,52],
  [56.1,   .8,.14,42.33, 0,0,0, -.012,49],
  [56.31,  5.06,2.87,39.63, 0,0,0, -.051,49],
  [56.65,  8.63,5.52,20.2, 0,0,0, -.074,51],
  [56.96,  5.75,3.66,9.39, 0,0,0, -.014,49],
  [57.16,  3.52,1.86,8.75, 0,0,0, 0,49],
]);

const firstStrike=contacts[0]-.012,breakaway=escape-.012;
export function shutterSpan(t:number){
  // Keep the exposure inside a single shot, and off the lightning accents.
  const sweep=(a:number,b:number)=>ramp(a,a+.13,t)*(1-ramp(b-.13,b,t));
  return .0045*Math.max(sweep(48.46,49.82),sweep(50.17,50.93),sweep(54.56,55.97),sweep(56.28,56.77));
}

export function followArc(cam:T.PerspectiveCamera,t:number,rails:Rails){
  const mix=1-ramp(56.79,57.16,t);
  if(!mix){
    if(cam.fov!==49){cam.fov=49;cam.updateProjectionMatrix();}
    return 0;
  }
  const path=t<firstStrike?climbShot:t<breakaway?captureShot:releaseShot;
  const [x,y,z,tx,ty,tz,roll,fov]=path.evaluate(t);
  const original=cam.quaternion.clone(),pos=cam.position.clone();
  const aim=new T.Vector3(tx,ty,tz);
  const follow=ramp(escape,52.84,t)*(1-ramp(pull,lock,t));
  aim.lerp(rails[violet].point,.26*follow);
  cam.position.set(x,y,z);cam.lookAt(aim);cam.rotateZ(roll);
  cam.position.lerp(pos,1-mix);cam.quaternion.slerp(original,1-mix);
  cam.fov=lerp(49,fov,mix);cam.updateProjectionMatrix();
  for(const beat of [...contacts,escape,53.135,catchAt,pull,55.454]){
    const dt=t-beat;
    if(dt<0||dt>.2)continue;
    const kick=sin(dt*41)*Math.exp(-dt*19)*(1-ramp(.13,.2,dt));
    cam.translateZ(.047*cam.position.distanceTo(aim)*kick);cam.translateY(.064*kick);
  }
  return cam.position.distanceTo(aim);
}
