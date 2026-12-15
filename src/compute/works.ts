import * as T from 'three';
import { node, machining, black, oxide, steel, copper } from '../machining';
import { acropolis, mint, orange } from '../sugar/acropolis';
import { ramp, silk } from '../sugar/design';
import { hash2 } from '../util';

// A transfer bed with parallel lines, retracting before the cabinet arrives.
// Leave a lane down the centre for the sliding drawer and the camera.
export function line(world:T.Scene){
  const bed=node(world),m=machining(bed),sides=[-1,1];
  m.block(0,5,-6.2,66,76,1.2,black);
  for(let i=-11;i<14;i++){
    const y=i*2.6;
    m.block(0,y,-5.5,58,2.55,.28,oxide);
    for(const s of sides){
      m.block(8*s,y,-5.15,3.6,2.42,.41,black);
      m.block(8*s,y,-4.94,2.87,.098,.07,i%4?steel:copper);
      m.block(11.36*s,y,-4.9,.14,2.18,.04,'#486aa8',0,true);
    }
  }
  for(const s of sides){
    for(const x of [4.67,6.36,10.1]){
      m.block(s*x,3,-4.81,.66,59,.92,black);
      m.rod(s*x,3,-4.33,.109,59,steel,'y');
    }
    for(let j=0;j<5;j++){
      const x=s*(13.2+.44*j);
      m.rod(x,3,-4.05,.151,61,j===2?'#945028':oxide,'y');
    }
    for(let j=-1;j<6;j++){
      const y=j*6.72+3,x=s*(19.8+hash2(j,s));
      m.block(x,y,3.12,6.46,6.63,17.5,oxide);
      m.block(x-s*3.21,y,3.05,.55,6.34,16.77,black);
      for(let k=0;k<11;k++){
        const z=k*1.47-4.64;
        m.block(x-s*3.77,y,z,.75,5.78,1.18,'#1e263d');
        m.block(x-s*4.1,y,z,.21,4.42,.77,black);
        m.block(x-s*4.23,y+1.9,z,.081,.58,.096,k%4?'#6a9dd0':copper,0,true);
      }
      m.block(x-s*4.08,y-3.16,3.05,1.27,.51,17.48,steel);
      m.block(x-s*4.75,y-3.18,3.05,.09,.1,15.5,'#587baa',0,true);
    }
  }
  // Cross beams outline successive bays even behind the raised sleds.
  for(let j=0;j<5;j++){
    const y=18.52+j*5.45;
    for(const s of sides){
      m.block(s*13.88,y,5.32,2.6,1.41,21.8,oxide);
      m.block(s*12.8,y-.73,4,.21,.14,15.7,'#54839f',0,true);
      m.block(s*11.83,y,11.76,1.73,2.1,5.13,steel);
    }
    m.block(0,y,13.1,29,1.41,1.7,black);
    m.block(0,y-.83,12.53,17,.13,.19,'#92b8ce',0,true);
  }
  m.block(0,37,4,96,2,41,oxide);
  for(let k=-16;k<=16;k++){
    m.block(k*2,35.91,4,1.93,.47,35,k%3?black:oxide);
    m.block(k*2,35.54,4,.058,.12,31,k%4?'#354c72':copper,0,true);
  }
  m.finish();
  return (t:number)=>{
    bed.visible=t>=205.96&&t<216.35;
    bed.position.z=-9*(1-ramp(205.96,207.8,t))-31*ramp(214.74,216.35,t);
  };
}

// The warehouse floor in the original drawing is y=-550. Mount that
// exact opening over the end of the aisle, whose walking surface is z=-18.
export function works(world:T.Scene){
  const outside=node(world,0,-190,550/7-18.16);
  outside.rotation.x=Math.PI/2;outside.scale.setScalar(1/7);
  const {sides,grid,drift}=acropolis(outside);
  outside.traverse(obj=>{
    if(obj instanceof T.Mesh||obj instanceof T.LineSegments)obj.material.fog=false;
  });
  const pumps=node(world),m=machining(pumps);
  // Chilled-water returns, valve collars and six buffer tanks on the
  // maintenance landing, between the last cabinet and the outer doors.
  for(const s of [-1,1]){
    const accent=s<0?orange:mint;
    for(let j=0;j<3;j++){
      const x=20.6*s,y=-142.8-j*14.3;
      m.rod(x,y,-2,5.38,27.4,oxide);
      for(const z of [-15,-12.7,-5.7,4.86,10.8,12.1]){
        m.rod(x,y,z,5.59,.65,steel);m.rod(x,y,z+.41,5.46,.115,accent,'z',true);
      }
      m.rod(x,y,12.63,4.18,1.46,black);m.rod(x,y,15,1.82,3.76,steel);
      for(let k=-2;k<=2;k++)m.rod(x+s*k*.87,y-5.56,-.54,.22,26.1,k===1?copper:steel);
      for(const z of [-14,9]){
        m.block(x,y-6,z,12,.85,1.7,oxide);
        for(let k=-4;k<=4;k++)m.block(x+k,y-6.49,z,.53,.19,.15,accent,0,true);
      }
    }
    for(let j=0;j<5;j++)m.rod(s*(8+j*1.16),-159,15.65,.46,53,j===1?copper:steel,'y');
    for(let j=0;j<5;j++){
      const y=-136-j*11.5;
      m.block(s*12.63,y,0,1.27,1.86,35.9,oxide);
      m.block(s*12.64,y-1,0,.19,.11,31.72,accent,0,true);
      m.block(s*7.28,y,16.14,15.6,1.22,1.79,oxide);
      m.block(s*4.01,y,15.16,5.78,.66,.23,'#a2dfef',0,true);
      m.block(s*12.63,y,-16,2.17,3.37,4.42,steel);
    }
  }
  for(let i=0;i<6;i++)m.rod((i-2.5)*.38,-162,14.99,.098,48,silk[i],'y',true);
  m.finish();
  return (time:number)=>{
    pumps.visible=time>=213.45&&time<217.92;
    outside.visible=time>=215.335;
    if(!outside.visible)return;
    const close=ramp(216.92,217.88,time);
    grid.material.opacity=ramp(217.01,218.42,time);
    drift(78.52-5.29*ramp(217.44,220.86,time));
    for(const {s,leaf,rotor,wave} of sides){
      rotor.rotation.z=s*(time*1.55-1.19*close);wave.visible=false;
      leaf.position.x=s*(113+227*(1-close));
    }
  };
}
