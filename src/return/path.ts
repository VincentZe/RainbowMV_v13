import { arcPrint } from '../core/registration';
import { ramp } from '../sugar/design';

// Coordinates of the sixth ink on the 8 x 4.5 platen. The paper is XY,
// with +Z facing the lens. Its inner rainbow is centred on the reel room.
export const unitX=1.48/240, unitY=1.29/240, arcY=-arcPrint.y*unitY;
const apex=arcY+122*unitY;
export const dock=-21.3, inspectionStart=118.39, transfer=122.12, clearPaper=122.9, bridge=127.732;
// Keep the same feed velocity through the change from flat to cut stock.
export const paperTravel=(t:number)=>(dock+11)*(1-ramp(117.78,119.083,t));
const entry=[
  // eye, target, bank, vertical fov in the sheet's moving frame
  [inspectionStart,0,-.01,7.48, 0,0,0,.10,44],
  [118.55,.16,-.12,7.58, .06,.04,0,.092,44],
  [118.83,1.16,-1.31,7.16, .04,.15,0,-.022,46],
  [119.083,.43,-.61,6.79, -.31,.04,0,-.114,45],
  [119.51,-.74,.25,6.32, -.44,-.11,0,-.061,44],
  [120.029,.29,-.26,6.44, .24,-.12,0,-.095,44],
  [120.34,1.04,-.4,5.21, 1.18,-.44,0,-.138,44],
  [120.795,3.04,-1.94,3.89, 2.06,-.94,0,.048,41],
  [121.06,2.3,-2,4.38, 1.79,-.81,0,.127,43],
  [121.42,-.49,-1.51,6.58, .03,.07,0,.076,45],
  [121.564,-.95,-.51,6.89, -.17,.12,0,.031,44],
  [121.84,-.7,.52,5.2, -.19,.17,0,-.033,44],
  [122.134,.52,-.04,2.95, .1,-.09,0,-.107,49],
  [122.33,.41,-.32,2.48, .01,-.154,0,-.062,52],
  [122.49,.32,-.46,1.73, .09,-.267,0,-.164,55],
  [122.61,.145,-.53,.97, .058,-.416,-.14,-.157,59],
  [122.78,.02,apex,.193, .016,apex,-.45,.032,58],
  [122.855,0,apex,-.01, 0,apex,-.63,.087,59],
];
// One scale change, about the actual hole. Convert eye AND target before
// splining so both renders share tangents as well as the projection centre.
const x0=-8.82,y0=10.87,z0=106.88,scale=9.5;
export const approach=entry.map(([t,x,y,z,u,v,w,b,f])=>
  [t,x0+x*scale,y0+(y-apex)*scale,z0+z*scale,x0+u*scale,y0+(v-apex)*scale,z0+w*scale,b,f]);
approach.push(
  [122.99,-9.19,10.54,105.17, -8.39,10.88,99,.175,62],
  [123.12,-9.9,10.27,104.1, -8.43,10.44,99,.13,54],
  [123.47,-9.46,10.85,105.72, -8.52,10.61,99,-.031,49],
  [123.868,-7.58,11.13,105.28, -8.04,10.63,99,-.158,48],
  [124.24,-5.41,10.02,103.24, -6.08,9.93,99,-.23,54],
  [124.637,-3.17,10.51,101.94, -.68,10.32,98.51,-.31,65],
  [124.847,.08,12.63,100.08, 1.07,9.54,95.3,-.13,66],
  [125.029,1.38,12.22,95.84, .86,7.94,90.41,.13,71],
  [125.233,1.92,9.17,89.83, 1.06,7.46,81.09,.22,68],
  [125.617,.16,7.73,76.77, -.88,7.52,66.98,-.16,75],
  [125.792,-1.17,7.36,70.41, -.24,7.59,59.24,-.231,78],
  [126.193,.38,7.53,55.74, 1.61,9.06,46.16,.095,72],
  [126.54,1.93,10.67,45.08, .48,8.04,36.32,.235,68],
  [126.943,.28,9.54,35.89, 0,8.55,19,.093,61],
  [127.31,-1.01,7.68,29.68, .04,9.76,8.2,-.067,64],
);
// Apply the punch impulse once in the shared frame, including the layer
// behind the cut. Otherwise the aperture and its contents slip at contact.
export function impact(view:number[],t:number){
  if(t>=clearPaper)return;
  const hit=[119.083,120.029,121.564,122.134].reduce((last,at)=>t>=at?at:last,0);
  const age=t-hit,jolt=Math.exp(-age*15)*Math.sin(age*74)*(hit===121.564?1:.39);
  view[1]+=.17*jolt*scale;view[6]+=.024*jolt;view[7]-=2*jolt;
}
export function paperView([x,y,z,u,v,w,bank,lens]:number[]){
  return [(x-x0)/scale,(y-y0)/scale+apex,(z-z0)/scale,
    (u-x0)/scale,(v-y0)/scale+apex,(w-z0)/scale,bank,lens];
}
