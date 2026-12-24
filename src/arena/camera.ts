import * as T from 'three';
import { land } from '../rhythm';
import { ramp } from '../sugar/design';
import { W,H,lerp } from '../util';
import { V, polar } from './geometry';
import { axis, flightAngle, spacing } from './path';
import { overRim } from './register';
import { plasma } from './field';

// Azimuth, radius, height, aim azimuth, aim radius, aim height, roll and FOV.
// The pick approaches radially, then banks tangent to the same centreline.
const keys=[
  [151.36,-.075,16.74,1.43,-.099,10.19,-.34,.042,57],
  [151.79,-.033,15.08,1.53,-.014,10.38,.02,.063,58],
  [151.97,.028,13.85,1.77,.105,10.28,.55,.093,62],
  [152.16,.099,12.03,1.98,.286,9.48,1.23,.148,70],
  [152.37,.186,10.39,2.07,.431,8.72,1.47,.206,76],
  [152.65,.292,9.61,2.29,.541,8.32,.83,.164,78],
  // Carry tangential velocity through the open saddle before climbing.
  [156.62,3.62,10.39,.22,3.87,10.39,.97,-.06,86],
  [156.87,3.89,10.56,1.87,4.14,9.01,1.59,-.28,89],
  [157.08,4.12,9.44,3.86,4.42,8.02,.69,-.41,88],
  [157.37,4.53,9.96,7.67,4.92,6.12,-.08,-.42,81],
  [157.73,5.18,12.19,11.86,5.73,3.08,-.57,-.21,72],
  [158.12,5.93,9.76,17.18,6.05,1.33,-.81,-.06,67],
  [158.482,6.22,3.12,22.53,6.26,.41,-.12,.01,65],
  [159.031,6.28,.1,21.07,6.28,.04,0,0,66],
  [159.442,6.28,0,18.43,6.28,0,0,0,65],
  [160.002,6.28,0,12.04,6.28,0,0,0,61],
  [160.403,6.28,0,13.45,6.28,0,0,0,61],
  [160.77,6.28,0,21.3,6.28,0,0,0,63],
  [160.978,6.28,0,22.6,6.28,0,0,0,64],
  [161.367,6.28,0,17.7,6.28,0,0,0,57],
  // Rise with the die, pitch down over its rim, then chase the register rolls.
  [161.748,6.29,.25,14.2,6.29,0,4.8,0,53],
  [162.323,6.43,1.24,12.52,6.43,0,5.23,.069,53],
  [162.69,6.52,2.83,14.99,6.52,0,5.23,.044,54],
  [162.9,6.63,2.17,13.85,6.63,0,5.23,-.036,51],
  [163.443,6.9,1.57,14.37,6.9,0,5.23,-.07,52],
  [163.884,7.17,3.04,13.9,7.17,0,5.23,-.038,52],
  [164.32,7.33,4.16,14.45,7.33,0,6.08,.03,55],
  [164.89,7.82,10.88,7.99,7.82,3.8,5.54,.137,45],
  [165.34,8.14,10.19,6.35,8.14,4.2,5.56,.076,41],
  [165.66,8.36,11.79,6.23,8.36,3.7,5.2,-.039,46],
  [165.992,8.67,11.4,5.53,8.67,4.02,4.52,-.075,42],
  [166.385,8.79,12.01,5.4,8.79,4.07,4.21,-.035,45],
  [166.6,8.98,12.66,5.88,8.98,4,3.88,.046,44],
  [166.956,9.22,13.45,6.31,9.22,4,3.95,.083,43],
  [167.15,9.34,11.07,5.22,9.34,4.31,3.3,.02,46],
  [167.355,9.49,10.88,4.68,9.49,4.21,3.04,-.046,45],
  [167.63,9.68,11.5,5.67,9.68,4.08,3.1,-.068,47],
  [167.86,9.84,12.23,6.19,9.84,4.13,3.09,.06,48],
  [168.23,10.05,13.05,7.74,10.05,4.13,3.2,.122,51],
  [168.56,10.23,13.87,9.64,10.52,5.74,2.47,.235,62],
  [168.84,10.37,9.79,4.36,10.78,8.58,-.41,.31,77],
  [169.105,10.68,8.1,.83,10.98,9.4,-1.08,.24,87],
];
const approach=new T.CubicInterpolant(keys.map(k=>k[0]),keys.flatMap(k=>k.slice(1)),8);
export function returnAngle(t:number){
  const d=t-169.105;
  return 21*spacing+.376*d+.082*d*d;
}
export const course=(t:number)=>t>168?returnAngle(t):flightAngle(t);
const pole=new T.Quaternion().setFromAxisAngle(new V(1,0,0),-Math.PI/2);
export function place(cam:T.PerspectiveCamera,t:number,kick:number){
  const [a,r,y,b,s,h,roll,lens]=approach.evaluate(t);
  const back=t>168.4;
  const ride=back?ramp(168.69,169.105,t):ramp(152.11,152.62,t)*(1-ramp(156.63,157.17,t));
  const u=course(t),speed=back?ramp(168.52,175.32,t):ramp(152.32,156.85,t);
  const rise=overRim(t);
  const eye=polar(a,r,y+rise),aim=polar(b,s,h+rise);
  eye.lerp(axis(u,.19*Math.cos(u*5),back?.84:1.04),ride);
  aim.lerp(axis(u+.225+.068*speed,0,back?.12:.27),ride);
  const down=ramp(158.19,158.76,t)*(1-ramp(161.43,161.94,t));
  // Keep the horizontal sightline from reversing as the camera reaches the pole.
  eye.x*=1-down;eye.z*=1-down;aim.x*=1-down;aim.z*=1-down;
  cam.position.copy(eye);cam.lookAt(aim);
  const bank=back?ramp(168.74,169.275,t):ride;
  cam.rotateZ(lerp(roll,.3*Math.cos(u*5+.37),bank));
  cam.quaternion.slerp(pole,down);
  const release=land(t-160.978,.17)+land(t-161.172,.135)+land(t-161.367,.146);
  cam.fov=lerp(lens,76+15*speed,ride)-kick*(1.06+.72*ride)+release*1.7*(1-ramp(161.46,161.86,t));
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  return ride;
}
export function project(p:T.Vector3,cam:T.PerspectiveCamera):[number,number]{
  p.project(cam);return [(1+p.x)*W/2,(1-p.y)*H/2];
}

export function phaseAt(t:number){return .66*(t-152.2)+.15*Math.sin(t*4)}

// The print compositor runs after the scene. Re-evaluate the view from the
// score for a seek-safe projection of the strand released from the front rim.
const releaseView=new T.PerspectiveCamera(62,W/H,.047,146);
export function redArc(t:number,kick:number){
  place(releaseView,t,kick);
  const phase=phaseAt(t);
  return (q:number)=>project(plasma((q-.5)*Math.PI,0,phase,t),releaseView);
}
