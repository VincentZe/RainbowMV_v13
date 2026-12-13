import type { Ctx } from '../draw';
import { A, pulse } from '../data';
import { ease } from '../util';
import { path, pose, ramp, ray, ring } from './design';
import { black, metal, rect, white } from './plant';

// A short preload before contact and a longer release. Events are evaluated
// by song time, so seeking lands on the same press stroke as offline rendering.
export function strike(t:number,at:number) {
  const dt=t-at;
  if(dt<-.13||dt>.38)return 0;
  return dt<0?ramp(-.13,0,dt)**2:1-ease.outCubic(dt/.38);
}

export function rhythm(t:number){
  let drive=0,turn=0,backbeat=0;
  const banks=[0,0,0];
  let i=0;
  for(const [at,power] of A.onsets.kick){
    if(at<41.6||power<.46)continue;
    if(at>t+.14)break;
    const stroke=strike(t,at);
    drive=Math.max(drive,stroke);
    const bank=[1,0,2,1,2,0][i++%6];
    banks[bank]=Math.max(banks[bank],stroke);
    turn+=ease.outCubic((t-at+.018)/.18);
  }
  for(const [at,power] of A.onsets.snare){
    if(at>t+.14)break;
    if(at<t-.4||power<.45)continue;
    backbeat=Math.max(backbeat,strike(t,at));
  }
  return {drive,turn,banks,backbeat,hat:pulse('hat',t,17,.55)};
}
export type Rhythm=ReturnType<typeof rhythm>;

export function hammer(c:Ctx,x:number,y:number,w:number,side:number,color:string,lit:number) {
  pose(c,x,y);c.scale(side*w/200,side);
  rect(c,-64,-890,128,839,metal);rect(c,-36,-890,79,839,black);
  for(const dx of [-76,-48,48,76])ray(c,dx,-890,dx,-65,white,2);
  for(let i=0;i<19;i++)rect(c,-21,-128-i*30,42,9,i<lit*16?color:metal);
  const cap='M-96 0 V-79 L-72 -108 H72 L96 -79 V0Z';
  path(c,cap,black);path(c,cap,white,2);
  for(const dx of [-61,61]){ring(c,dx,-63,13,white,2);ray(c,dx-7,-63,dx+7,-63,color,3);}
  rect(c,-91,-32,182,24,color);c.restore();
}
