import { tau } from '../spectrum';
import { polar, V } from './geometry';

const {sin,cos}=Math;
export const spacing=tau/30;
// The winding, plasma and tracking camera share a five-period axis.
export function axis(a:number,x=0,y=0){
  return polar(a,9.33+1.24*cos(5*a)+x,1.3*sin(5*a)+y);
}
export function winding(a:number,u:number,r:number,z:number){
  const roll=2.5*a+.23, w=1+.067*sin(3*u+roll)+.078*cos(2*u-5*a);
  const x=r*w*(2.37*cos(u)+.25*cos(2*u+roll)), y=r*w*1.86*sin(u);
  const sweep=.41*sin(2*u+5*a)+.14*cos(3*u-roll)+z;
  return axis(a,x*cos(roll)-y*sin(roll),x*sin(roll)+y*cos(roll))
    .addScaledVector(new V(cos(a),0,-sin(a)),sweep);
}
