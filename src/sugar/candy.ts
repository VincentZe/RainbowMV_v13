import type { Ctx } from '../draw';
import { dot, path, pose, ring, tau } from './design';

export const berry='#73315e', milk='#fffdf3', blush='#ff619e';
export const pastel=[blush,'#ff9d77','#ffe577','#79e3ac','#5bd5e5','#9392ff','#e99df6'];
// The same rotating insert remains under the shutter as the camera pulls out.
export function spiral(c:Ctx,r:number,t:number) {
  pose(c,0,0,r/100,t*2.9);
  dot(c,0,0,104,berry); dot(c,0,0,100,milk);
  for(const color of pastel) {
    c.rotate(tau/7);
    path(c,'M0 0 C-28 -8 -44 -57 0 -96 A96 96 0 0 1 66 -69.7 C10 -71 -13 -30 0 0Z',color);
  }
  c.rotate(-t*2.9); ring(c,0,0,95,'#91448742',6);
  path(c,'M-81 -25 Q-64 -70 -19 -82','#ffffffa6',9); c.restore();
}
