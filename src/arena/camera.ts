import * as T from 'three';
import { land } from '../rhythm';
import { ramp } from '../sugar/design';
import { W,H,lerp } from '../util';
import { V, polar } from './geometry';
import { axis, spacing } from './path';
import { plasma } from './field';

// Azimuth, radius, height, aim azimuth, aim radius, aim height, roll and FOV.
// Keep moving through the first wide shot. Dive over the rim between two yokes.
const keys=[
  [151.44,-.11,14.5,.68, -.06,10.4,.01,.08,56],
  [151.96,.028,16.24,1.88, .036,9.87,.28,.11,63],
  [152.318,.18,19.7,3.26,.27,4.33,2.21,-.056,71],
  [152.89,.51,20.51,6.41,.69,2.07,2.94,-.109,67],
  [153.29,.69,20.34,8.84,.84,1.71,2.36,-.076,65],
  [153.868,1.04,19.66,12.73,1.15,1.23,1.59,.072,65],
  [154.433,1.45,15.1,8.05,1.92,6.32,-.11,.185,68],
  [154.77,1.566,9.57,3.91,1.97,8.11,-.65,.29,79],
  [155.02,1.885,8.1,.83,2.19,9.4,-1.08,.24,87],
  [156.949,3.98,9.94,2.1,4.25,8.4,.38,-.3,85],
  [157.24,4.372,9.23,4.9,4.87,6.25,-.39,-.32,77],
  [157.694,5.21,13.04,10.18,5.61,2.78,-1.04,-.18,70],
  [158.12,5.93,9.76,17.18,6.05,1.33,-.81,-.06,67],
  [158.482,6.22,3.12,22.53,6.26,.41,-.12,.01,65],
  [159.031,6.28,.1,21.07,6.28,.04,0,0,66],
  [159.442,6.28,0,18.43,6.28,0,0,0,65],
  [160.002,6.28,0,12.04,6.28,0,0,0,61],
  [160.403,6.28,0,13.45,6.28,0,0,0,61],
  [160.77,6.28,0,21.3,6.28,0,0,0,63],
  [161.5445,6.28,0,26.4,6.28,0,0,0,64],
];
const approach=new T.CubicInterpolant(keys.map(k=>k[0]),keys.flatMap(k=>k.slice(1)),8);
const beats=[155.02,155.217,155.407,155.596,155.788,155.978,156.173,156.365,156.556,156.75,156.949];
const track=new T.CubicInterpolant(beats,beats.map((_,i)=>(9+i)*spacing),1);
const pole=new T.Quaternion().setFromAxisAngle(new V(1,0,0),-Math.PI/2);
export function place(cam:T.PerspectiveCamera,t:number,kick:number){
  const [a,r,y,b,s,h,roll,lens]=approach.evaluate(t);
  const ride=ramp(154.62,155.02,t)*(1-ramp(156.949,157.32,t));
  const [key]=track.evaluate(t);
  const u=key+spacing*(Math.min(0,t-beats[0])+Math.max(0,t-beats.at(-1)!))/.193;
  const eye=polar(a,r,y),aim=polar(b,s,h);
  eye.lerp(axis(u,.19*Math.cos(u*5),1.09),ride);
  aim.lerp(axis(u+.249,0,.37),ride);
  const down=ramp(158.19,158.76,t);
  eye.x*=1-down;eye.z*=1-down;
  cam.position.copy(eye);cam.lookAt(aim);
  cam.rotateZ(lerp(roll,.3*Math.cos(u*5+.37),ride));
  cam.quaternion.slerp(pole,down);
  const release=land(t-160.978,.17)+land(t-161.172,.135)+land(t-161.367,.146);
  cam.fov=lerp(lens,87,ride)-kick*(1.06+.72*ride)+release*1.7;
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
  return (q:number)=>project(plasma((q-.5)*Math.PI,0,phase),releaseView);
}
