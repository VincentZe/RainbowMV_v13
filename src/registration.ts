import { type Ctx, fillBg } from './draw';
import { land, rhythm, strike } from './rhythm';
import { cross, ink, micro, paper, signal, six, spline, type } from './spectrum';
import { clamp, ease, lerp } from './util';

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

export function inspection(c: Ctx,t: number) {
  const {kick,drive,hat,snare}=rhythm(t);
  const b=drive-strike('kick',118.35).travel;
  const scan=land(t-120.029,1.37), fail=land(t-121.564,0.27);
  const release=land(t-123.12,0.89), rush=ease.inCubic((t-123.65)/1);
  fillBg(c,ink);
  c.save(); c.translate(960,540); c.rotate(0.1-0.19*scan+0.08*fail-0.4*rush);
  const z=1+0.033*kick+0.49*scan-0.48*fail+0.3*rush;
  c.scale(z,z); c.translate(-342*scan*(1-fail),-198*scan*(1-fail)-1600*release);
  for(const s of [-1,1]) {
    c.fillStyle='#344454'; c.fillRect(-2500,s*470-41,5000,82);
    for(let i=-30;i<30;i++) {
      c.fillStyle=paper; c.fillRect(i*102-((t*103+b*41)%102),s*470-18,54,36);
    }
  }
  for (const i of [-1,0,1]) {
    c.save(); c.translate(i*1402+1402*(1-land(t-119.083,0.52)),0); swatch(c,13+i,i===0); c.restore();
  }
  if (scan<1) {
    c.fillStyle='#181d2c'; c.fillRect(-593+995*scan,-586,55,1172);
    c.fillStyle='#6effef'; c.fillRect(-581+995*scan,-586,9+12*hat,1172);
  } else {
    c.strokeStyle=signal; c.lineWidth=9+6*kick; c.strokeRect(327,267,184,100);
    const hit=land(t-120.029,0.09)*(1-fail);
    c.save(); c.globalAlpha=hit;
    c.fillStyle=ink; c.fillRect(165,27,385,194*hit);
    type(c,'05/06',358,124,329,119*hit,signal);
    c.fillStyle=signal; c.fillRect(411,217,15,50); c.restore();
  }
  if(fail>0) {
    c.save(); c.rotate(-0.29+snare*0.04); const stamp=1+1.6*(1-fail)+0.083*kick; c.scale(stamp,stamp);
    c.globalAlpha=fail;
    c.fillStyle=signal;c.fillRect(-619,-183,1238,366);
    c.strokeStyle=ink;c.lineWidth=11;c.strokeRect(-597,-164,1194,328);
    type(c,'REJECT',0,0,1103,245,ink);c.restore();
  }
  c.restore();

  // The loose sixth strip pulls across the failed plate, then turns lengthwise
  // to match the direction of the film on the next conveyor.
  if(t>122) {
    const lead=land(t-122.927,0.89), align=land(t-124.637,1.15);
    c.save(); c.translate(960,540); c.rotate(-0.94*align);
    const width=84+33*kick+68*release+990*rush;
    const curve=(u:number,d:number):[number,number]=>{
      const q=u*lead;
      return [lerp(1460,-1460,q), (1-release)*319+(167+226*release)*Math.sin(8*q-t*4.6-b*0.3)*(1-align)+d*width];
    };
    spline(c,u=>curve(u,0),six[5],width); spline(c,u=>curve(u,0.36),'#d8acff',width*0.035);
    spline(c,u=>curve(u,-0.32),'#5b2aca',width*0.087); c.restore();
  }
}
