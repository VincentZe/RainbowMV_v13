import * as T from 'three';
import { node, machining, black, oxide, steel, copper } from '../studio/machining';
import { acropolis } from '../sugar/acropolis';
import { ramp } from '../sugar/design';

// The lifting forks clear the carriage first. A thin pair of feed rails
// stays level with the centre slot until the transfer is complete.
export function line(world:T.Scene){
  const station=node(world),feed=node(station),guide=machining(feed);
  guide.block(0,-5.93,-.64,9.75,1.52,.69,oxide);
  guide.block(0,-6.75,-.63,9.44,.17,.35,steel);
  for(let i=-13;i<=13;i++)guide.block(i*.32,-6.85,-.64,.21,.04,.144,i%3?black:copper,0,true);
  const halves=[-1,1].map(s=>{
    guide.block(s*4.15,.33,-.22,1.07,13.98,.154,steel);
    guide.block(s*4.69,.33,-.225,.046,13.96,.091,copper);
    guide.rod(s*3.67,-5.93,-9.58,.663,17.25,steel);
    for(const z of [-1.21,-1.77,-4.22,-4.85])guide.rod(s*3.67,-5.93,z,.858,.34,z===-1.77?copper:oxide);
    const fork=node(station),m=machining(fork);
    m.block(0,0,-.86,4.82,11.82,1.15,oxide);
    for(let i=-4;i<=4;i++){
      const y=i*1.33;
      m.block(0,y,-.264,4.73,1.284,.22,black);
      m.block(s*2.16,y,-.139,.18,1.1,.021,i%3?steel:copper);
      m.rod(-s*.44,y,-.279,.137,3.26,steel,'x');
      m.block(s*2.42,y,-.79,.19,1.21,.7,steel);
      m.block(s*2.53,y,-.79,.05,.86,.083,i%3?'#708fc0':copper,0,true);
    }
    m.block(0,-5.99,-.81,4.83,.24,1.02,steel);
    for(let j=-6;j<=6;j++)m.block(j*.314,-6.13,-.8,.187,.04,.26,j%4?black:copper,0,true);
    for(const y of [-3.91,3.91]){
      m.block(0,y,-1.62,4.41,2.56,.54,black);
      m.rod(0,y,-9.94,.67,16.01,steel);
      for(const z of [-2.18,-2.79,-5.93,-6.27])m.rod(0,y,z,.94,.26,z===-2.79?copper:oxide);
    }
    m.finish();return {fork,s};
  });
  guide.finish();
  return (t:number)=>{
    station.visible=t<215.78;
    station.position.z=-13*(1-ramp(207.23,208.434,t));
    const split=ramp(212.21,212.69,t),lower=ramp(212.79,214.51,t);
    for(const {fork,s} of halves)fork.position.set(s*(2.7+6.05*split),1.31,-.16-18.3*lower);
    feed.position.z=-18.3*ramp(215.31,215.78,t);
  };
}

// Turn the elevation into a Z-up set. The sanctuary's top step and the
// end of the aisle share the same floor, at world y=-128, z=-18.164.
export function works(world:T.Scene){
  const outside=node(world,0,-190,-109/7-18.164);
  outside.rotation.x=Math.PI/2;outside.scale.setScalar(1/7);
  const {sides,grid,drift,close}=acropolis(outside,true);
  outside.traverse(obj=>{
    if(obj instanceof T.Mesh||obj instanceof T.LineSegments)obj.material.fog=false;
  });
  return (time:number)=>{
    outside.visible=time>=215.335;
    if(!outside.visible)return;
    close?.(ramp(216.96,217.72,time));
    grid.material.opacity=ramp(217.21,218.65,time);
    drift(78.52-5.29*ramp(217.44,220.86,time));
    for(const {s,rotor,wave} of sides){
      rotor.rotation.z=s*time*1.55;wave.visible=false;
    }
  };
}
