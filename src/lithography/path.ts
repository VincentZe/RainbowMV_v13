import * as T from 'three';
import { ramp } from '../sugar/design';

// World X decreases from the inlet to the objective. The two coaxial
// pairs meet at the entrance lens and at the exposure slit respectively.
export const path=[
  [28,7.6],[13.75,7.6],[9.53,7.6],[7.5,1.37],[5.22,7.95],
  [2.85,1.37],[0,7.93],[0,-2.91],[0,-6],
].map(([x,y])=>new T.Vector3(x,y,0));
export const last=path.length-1,slit=last-1;
export const pitch=.177;
export function inletPitch(t:number){return pitch*(.069+.931*ramp(186.5,186.81,t))}
export const radii=[0,1.62,1.24,.94,.98,.94,1.02];
const directions=path.slice(1).map((p,i)=>p.clone().sub(path[i]).normalize());
export const normals=path.map((_,i)=>{
  if(i<=1)return new T.Vector3(1,0,0);
  if(i>=slit)return new T.Vector3(0,1,0);
  return directions[i].clone().sub(directions[i-1]).normalize();
});

// Transport the red edge by reflection too. Intersect a unit offset ray
// with each mirror to get one shared set of six exact contact points.
const red=new T.Vector3(0,1,0);
export const spans=directions.map((axis,i)=>{
  if(i>1&&i<slit)red.reflect(normals[i]);
  const side=red.clone(),start=path[i],length=start.distanceTo(path[i+1]);
  const slope=(n:T.Vector3)=>-side.dot(n)/axis.dot(n);
  return {start,axis,side,length,cut:new T.Vector2(slope(normals[i]),slope(normals[i+1]))};
});
export function across(i:number,progress:number,out:T.Vector3){
  const {axis,side,cut}=spans[i];
  return out.copy(side).addScaledVector(axis,T.MathUtils.lerp(cut.x,cut.y,progress));
}
// Time the release of each mirror to the music. Flight has constant speed
// regardless of the interval between two drum hits. The last slit opens
// just in time for the wafer downbeat.
export const gateOpen=188.44,waferHit=193.835;
const speed=76;
export const activation=[186.44,gateOpen,189.22,189.976,190.744,191.511,192.283,
  waferHit-spans[slit].length/speed];
export const arrivals=[activation[0],...spans.map(({length},i)=>i===0?186.724:activation[i]+length/speed)];
export function front(t:number,i:number){
  if(i===0)return T.MathUtils.clamp(1+(t-arrivals[1])*23/spans[0].length,0,1);
  return T.MathUtils.clamp((t-activation[i])*speed/spans[i].length,0,1);
}
export function chargeAt(t:number,i:number){
  if(i===last)return 0;
  return ramp(arrivals[i],activation[i]-.042,t)*(1-ramp(activation[i],activation[i]+.18,t));
}
export function releaseAt(t:number,i:number){
  if(i===last)return 0;
  const age=t-activation[i];
  return ramp(-.045,0,age)*Math.exp(-Math.max(0,age)*12);
}
export function intensity(t:number){return 1-ramp(201.508,201.91,t)}
