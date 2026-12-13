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
    emitter.intensity=charge*65+strength*84+(t>48.32&&t<49.31?26*r.drive:0);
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
    return (c:Ctx,cam:T.PerspectiveCamera)=>{
      if(t<48.23||t>56.54)return;
      const {project,flash,bloom,bolt,sparks}=arcLight(c,cam,t);
      c.save();c.globalCompositeOperation='lighter';
      if(t<49.3){
        for(const [j,at] of [48.35,48.53,48.733].entries()){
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

// Keep the bearing entrance and the die approach. Between them cut on attacks,
// holding the point of contact in frame even as the violet strand recoils.
export function followArc(cam:T.PerspectiveCamera,t:number,rails:Rails){
  if(t<=48.18||t>=57.16)return;
  const at=(x:number,y:number,z:number,tx:number,ty:number,tz:number,roll:number)=>{
    cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);cam.rotateZ(roll);
  };
  if(t<49.3){
    const v=invLerp(48.18,49.3,t),f=ramp(48.18,48.96,t);
    const x=lerp(cam.position.x,-30+12*v,f),y=lerp(cam.position.y,1.7+.9*v,f);
    const z=lerp(cam.position.z,5.8+3.4*v,f),pan=ramp(48.67,49.4,t);
    at(x,y,z,lerp(-21+10.2*ramp(46.94,51.234,t),-12-6*pan,f),.96*pan+1.25*pan**3,3.6-8.3*pan,-.24+.34*ramp(46.94,51.234,t)+.17*f-.32*pan);
  }else if(t<contacts[0]-.012){
    const v=invLerp(49.3,50.072,t),up=ease.outCubic(v*.98);
    at(-25.2+4.42*v,-1.36+8.82*up,.72-2.34*v,-21.6,1.17+6.54*up,-5.66,.29-.41*v);
  }else if(t<contacts[1]-.012){
    const v=invLerp(contacts[0],contacts[1],t);
    at(-9.5-4.42*v,.83-2.47*v,15-4.2*v,-17+1.56*v,2.49-3.46*v,1.07,-.18+.23*v);
  }else if(t<contacts[3]-.012){
    const v=invLerp(contacts[1],contacts[3],t),u=ramp(50.91,51.35,t);
    at(-14.24+.98*v,-3.12+1.12*v,6.41-.72*v,-16.11+1.53*u+1.36*v**3,-.49+.28*u,2.61+.57*u,.27-.39*v);
  }else if(t<escape-.012){
    const v=invLerp(contacts[3],escape,t);
    at(-16.6+3.95*v,-.96+.81*v,8.39-.73*v,-13.27+2.29*v,.4+.88*v,3.89,-.34+.34*v);
  }else if(t<lock-.012){
    const tip=rails[violet].point, leap=ramp(escape,53.17,t),hunt=ramp(53.08,catchAt,t);
    const grab=ramp(catchAt-.02,catchAt+.11,t),tug=ramp(pull-.02,pull+.12,t);
    const angle=-.62+.82*leap+.22*hunt-.58*tug;
    const d=17.7-4.62*leap-3.42*hunt-1.62*grab-1.32*tug;
    const x=lerp(-8.1,tip.x,leap),y=lerp(1.52,lerp(4.62,tip.y,.38+.62*grab),leap);
    const z=lerp(3.4,tip.z,leap);
    at(x+d*sin(angle),y+3.2-4.1*leap+3.6*hunt,z+d*cos(angle),x,y,z,-.19+.42*leap-.37*hunt+.23*tug);
  }else if(t<55.44){
    const p=rails[violet].point,v=invLerp(lock,55.454,t);
    at(p.x-1.84+3.95*v,2.49+.58*v,7.6+1.91*v,p.x+1.46*v*v,2.1,p.z,.17-.28*v);
  }else{
    const v=invLerp(55.44,56.45,t),out=ease.outCubic(v*1.55),end=ramp(56.18,57.16,t);
    const az=-.72+.98*v,dist=17+25*out;
    const original=cam.quaternion.clone();
    const pos=cam.position.clone();
    cam.position.set(dist*sin(az),-5+13*v,dist*cos(az));cam.lookAt(-2+2*out,0,0);cam.rotateZ(.22-.38*v);
    cam.quaternion.slerp(original,end);cam.position.lerp(pos,end);
  }
  for(const beat of [...contacts,escape,53.135,catchAt,pull,55.454]){
    const dt=t-beat;
    if(dt<0||dt>.19)continue;
    const kick=Math.exp(-dt*18);
    cam.translateY(.113*kick*cos(dt*52));cam.rotateZ(.022*kick*sin(dt*48));
  }
}
