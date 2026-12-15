import { PI } from '../sugar/design';

// Expand the opening without stretching the machined lip or the walkway.
export const mouthRadius=10.66, rimWidth=1.65, grateSpan=6.06;
export const grateInner=mouthRadius+rimWidth, grateOuter=grateInner+grateSpan;
export const grateMid=grateInner+grateSpan/2;
// Access panels at 60 and 300 degrees, on the bisectors between tanks.
export const entryPanel=4, exitPanel=20, panelAngle=(i:number)=>i*PI/12;
export const tankAxis=(i:number)=>PI/6+i*PI/3;
export const tankHeight=-6.2, tankRadius=17.35;
