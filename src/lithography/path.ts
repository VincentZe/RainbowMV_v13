import * as T from 'three';
import { ramp } from '../sugar/design';

// World X decreases from the inlet to the objective. The two coaxial
// pairs meet at the entrance lens and at the exposure slit respectively.
// Leave a lit tail behind the crest as the camera enters the shot.
const lensX=13.75;
export const flightDistance=42*10;
export const path=[
  [lensX+flightDistance+12.25,7.6],[lensX,7.6],[9.53,7.6],[7.5,1.37],[5.22,7.95],
  [2.85,1.37],[0,7.93],[0,-2.91],[0,-6],
].map(([x,y])=>new T.Vector3(x,y,0));
export const last=path.length-1,slit=last-1;
export const pitch=.177;
// The guitar slides onto its sustained note here. The glass holds until
// the following kick, while every downstream mirror keeps its own cue.
export const lensHit=187.83;
export function inletPitch(t:number){
  const fan=.079+.69*ramp(186.475,186.97,t)-.416*ramp(187.16,187.65,t);
  return pitch*T.MathUtils.lerp(fan,1,ramp(lensHit-.035,lensHit+.116,t));
}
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
export const arrivals=[activation[0],...spans.map(({length},i)=>i===0?lensHit:activation[i]+length/speed)];
// Frame the load and the release separately. Only the release changes
// the speed along the rail, so the physical front never travels backwards.
export const snapAt=187.61;
function tension(t:number){
  const snap=T.MathUtils.clamp((t-snapAt)/(lensHit-snapAt),0,1);
  return 1-snap*snap;
}
export function drawBack(t:number){
  return ramp(186.881,snapAt-.025,t)*tension(t);
}
// Carry the additional distance in the long gallery. Blend into the
// tightly spaced final guides during the release so the glass is large
// enough to read for several frames before contact.
export function galleryRun(t:number){
  const end=snapAt+.1;
  const easing=(dt:number)=>dt*dt/(dt+.13);
  const remaining=T.MathUtils.clamp(end-t,0,end-activation[0]);
  return (flightDistance-42)*easing(remaining)/easing(end-activation[0]);
}
export function approach(t:number){
  const u=T.MathUtils.clamp((t-activation[0])/(lensHit-activation[0]),0,1);
  return galleryRun(t)+29*(1-u)+4*(1-u*u)+9*tension(t);
}
export function front(t:number,i:number){
  if(i===0)return 1-approach(t)/spans[0].length;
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
