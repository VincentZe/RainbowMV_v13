import * as T from 'three';

// Both sets use this camera, including the tangent on either side of the
// threshold. One plant unit is 21.25 units in the suspended warehouse.
export const deck=6.05, scale=21.25, doorZ=-425.5, apron=-553.5;
export const entrance=[
  [85.04,-116,-357,559, -10,-351,35,-.041,53],
  [85.83, -15,-336,538,   0,-349,31,-.036,54],
  [86.54,  13,-374,487,   3,-355,20, .015,54],
  [86.97,   6,-427,380,   0,-412,-20,.021,57],
  [87.25,   1,-444,220,   0,-424,-93,.008,62],
  [87.48,   0,-438,-48,   0,-427,-340, 0,68],
  [87.69,   0,-433,-464,  0,-426,-924, 0,69],
  [87.84,   0,-439,-563,  0,-432,-1043,0,67],
  [88.72,-1.7,10.53,71, .6,12.23,48,.078,63],
  [89.72,.34,12.22,56, -.8,11.73,34,-.055,67],
  [90.83,1.85,10.92,42,-1.35,12.49,20,-.107,65],
  [91.8,-.37,9.83,30, .2,11.63,7,.05,66],
  [92.8,-2.77,11.8,21, .26,10.2,5,.103,70],
  [93.95,.99,14.32,13.6, .1,7.74,1,-.05,69],
].map(k=>{
  const [t,x,y,z,u,v,w,roll,lens]=k;
  return t<88?k:[t,x*scale,apron+(y-deck)*scale,doorZ+(z-92)*scale,
    u*scale,apron+(v-deck)*scale,doorZ+(w-92)*scale,roll,lens];
});

const path=new T.CubicInterpolant(entrance.map(k=>k[0]),entrance.flatMap(k=>k.slice(1)),8);
export function hallView(t:number){
  const [x,y,z,u,v,w,roll,lens]=path.evaluate(t);
  return [x/scale,deck+(y-apron)/scale,92+(z-doorZ)/scale,
    u/scale,deck+(v-apron)/scale,92+(w-doorZ)/scale,roll,lens];
}
