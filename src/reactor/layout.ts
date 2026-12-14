import { PI } from '../sugar/design';

// Expand the opening without stretching the machined lip or the walkway.
export const mouthRadius=10.66, rimWidth=1.65, grateSpan=6.06;
export const grateInner=mouthRadius+rimWidth, grateOuter=grateInner+grateSpan;
export const grateMid=grateInner+grateSpan/2;
export const tankAxis=(i:number)=>PI/6+i*PI/3;
export const tankHeight=-6.2, tankRadius=17.35;
