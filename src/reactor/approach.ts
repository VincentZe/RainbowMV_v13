import * as T from 'three';

// Both sets use this camera, including the tangent on either side of the
// threshold. One plant unit is 21.25 units in the suspended warehouse.
export const deck=6.05, scale=21.25, doorZ=-425.5, apron=-553.5;
export const entrance=[
  [85.04,-116,-357,559, -10,-351,35,-.041,53],
  [85.43, -51,-344,520,  -4,-353,26,-.065,52],
  [85.87,  -9,-386,477, -45,-399,12,-.019,53],
  [86.19,  17,-419,395,  20,-423,0, .037,54],
  [86.63,  24,-449,238,  -5,-423,-163,.061,61],
  [87.16, -12,-426,  4,   0,-427,-244,-.022,63],
  [87.38, -18,-414,-133,  1,-436,-568,-.047,68],
  [87.62,   4,-439,-310, -1,-427,-611,.018,65],
  [87.77,   9,-441,-454,  0,-425,-698,.053,68],
  [87.99,   6,-436,-553,  0,-431,-891,.042,65],
  [88.73,-.78,10.75,73.2, .4,12.31,57,-.06,63],
  [89.32,-.26,11.74,63.4, .1,11.84,47,-.018,61],
  [89.92,.79,12.43,53.6,-.42,11.46,39,.076,68],
  [90.85,.23,10.38,39.6,-.24,12.61,23,.022,64],
  [91.77,-.87,11.25,29.1,.34,12.07,13,-.069,63],
  [92.29,.18,12.11,24.4,-.48,10.89,9,.023,66],
  [92.91,.78,11.89,19.65,-.15,10.5,7,.056,65],
  [93.48,-.25,11.31,15.67,.18,11.85,3,-.031,68],
  [93.95,-.62,12.44,12.66,0,8.77,1,-.049,71],
  [94.187,-1.05,10.63,8.15,.26,7.26,1,.138,65],
  [94.36,-.21,7.68,3.07,0,7.13,1.09,.068,59],
  [94.467,0,7.12,2.07,0,7.12,1.09,0,59],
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
