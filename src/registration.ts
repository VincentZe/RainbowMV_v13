import { type Ctx } from './draw';
import { land, rhythm, strike } from './rhythm';
import { cross, ink, micro, paper, six, type } from './spectrum';
import { clamp } from './util';

// The same six-colour test print appears on the good run and the reject bed.
export function swatch(c: Ctx, id: number, missing: boolean, arcs=true, active=6) {
  c.fillStyle = ink; c.fillRect(-646,-416,1292,832);
  c.fillStyle = paper; c.fillRect(-637,-407,1274,814);
  for(const x of [-583,583]) for(const y of [-354,354]) cross(c,x,y,18,ink);
  type(c,'RF',-414,-322,168,89,ink);
  micro(c, `SPECTRUM    /    ${String(id).padStart(3,'0')}`,267,-319,ink,35);
  for(let i=0;i<6;i++) {
    const gap=missing && i===5;
    if(arcs) {
      c.beginPath(); c.arc(0,217,432-i*62,Math.PI,2*Math.PI);
      c.lineWidth=60; c.strokeStyle=gap?'#bcbab2':six[i];
      if(gap) c.setLineDash([9,12]); c.stroke(); c.setLineDash([]);
    }
    c.fillStyle=gap||i>=active?ink:six[i]; c.fillRect(-498+167*i,279,158,77);
    micro(c,gap?'--':`0${i+1}`,-419+167*i,319,gap||i>=active?paper:ink,38);
  }
}

export function copies(c: Ctx,t: number) {
  const { kick, drive, snare }=rhythm(t);
  const b=drive-strike('kick',47.63).travel;
  const enter=land(t-47.771,0.23), launch=land(t-50.85,0.63);
  const z=(0.85+0.056*kick+0.05*snare+launch*2.64)*enter;
  if(z<=0) return;
  c.save(); c.translate(960,540+1580*(1-enter)); c.rotate(-0.1+0.025*b+0.53*launch); c.scale(z,z);
  for(let i=0;i<=Math.ceil(b);i++) {
    const p=clamp(b-i+1);
    c.save(); c.translate(1870*(1-p), (i-b)*11); c.rotate((i-b)*0.046+0.28*(1-p));
    swatch(c,7+i,false);c.restore();
  }
  c.restore();
}
