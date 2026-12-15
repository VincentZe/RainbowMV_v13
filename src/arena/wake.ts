import type * as T from 'three';
import type { Ctx } from '../draw';
import type { rhythm } from '../rhythm';
import { six, tau } from '../spectrum';
import { diamond } from '../starFlight';
import { ramp } from '../sugar/design';
import { hash2 } from '../util';
import { course, project } from './camera';
import { plasma } from './field';
import { axis } from './path';

const {sin,cos}=Math;
const flecks=Array.from({length:312},(_,i)=>({
  offset:hash2(i,11),angle:tau*hash2(i,16),drift:hash2(i,69),
  radius:.46+1.28*hash2(i,48),size:hash2(i,3)**3,lane:i%6,
}));

// Seed by distance travelled, so a held frame freezes the entire wake and a
// backwards seek restores the same dust. Project both ends of each exposure.
export function wake(c:Ctx,t:number,cam:T.PerspectiveCamera,r:ReturnType<typeof rhythm>,phase:number,ride:number){
  const u=course(t),velocity=(course(t+.01)-course(t-.01))*50;
  const power=ride*(1-ramp(174.52,175.75,t));
  if(power<.001)return;
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';
  for(const [i,f] of flecks.entries()){
    const cycles=f.offset-u*(.96+.29*f.drift),z=cycles-Math.floor(cycles);
    const a=u+z*.89-.01,b=f.angle+sin(3*a-f.drift*t)*.42;
    const x=f.radius*cos(b),y=f.radius*sin(b);
    const p=axis(a,x,y).applyMatrix4(cam.matrixWorldInverse);
    if(p.z>-.36)continue;
    const gain=power*ramp(.36,1,-p.z)*(1-ramp(.35,.94,z));
    p.applyMatrix4(cam.projectionMatrix);
    const sx=(1+p.x)*960,sy=(1-p.y)*540;
    if(sx< -160||sx>2080||sy< -160||sy>1240)continue;
    const [ex,ey]=project(axis(a+(.011+.044*f.size)*velocity,x,y),cam);
    const color=i%4===0?six[f.lane]:'#fff3da';
    c.globalAlpha=gain*(.26+.53*f.size+.18*r.hat);
    c.lineWidth=1.15+f.size*2.8;c.strokeStyle=color;
    c.beginPath();c.moveTo(sx,sy);c.lineTo(ex,ey);c.stroke();
    if(i%7===0)diamond(c,sx,sy,3.3+f.size*(12+5*r.snare),Math.atan2(ey-sy,ex-sx),color,1.7);
  }
  // Tangential strays detach from the actual displaced strands, bow outward,
  // then catch up again. No line segments are allowed behind the camera.
  for(let i=0;i<15;i++){
    const f=flecks[i],lane=f.lane,b=f.angle+u*2.8;
    const offset=f.offset+u*(.57+.32*f.drift),start=offset-Math.floor(offset);
    c.beginPath();let pen=false;
    for(let j=0;j<=36;j++){
      const q=j/36,a=u+start*.68-.36+q*.45;
      const gap=sin(q*Math.PI)*(.27+f.size*.49+velocity*.17);
      const p=plasma(a,lane,phase,t,ride);
      p.x+=sin(a)*gap*cos(b+q);p.z+=cos(a)*gap*cos(b+q);p.y+=gap*sin(b+q);
      p.applyMatrix4(cam.matrixWorldInverse);
      if(p.z>-.26){pen=false;continue}
      p.applyMatrix4(cam.projectionMatrix);
      const x=(1+p.x)*960,y=(1-p.y)*540;
      if(pen)c.lineTo(x,y);else c.moveTo(x,y);pen=true;
    }
    c.globalAlpha=power*(.47+.21*r.kick)*ramp(0,.14,start)*(1-ramp(.73,1,start));
    c.lineWidth=1.5+2.3*f.size;c.strokeStyle=i%4?six[lane]:'#ffeecc';c.stroke();
  }
  c.restore();
}
