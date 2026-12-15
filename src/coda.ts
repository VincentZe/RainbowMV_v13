import { land, rhythm, strike } from './rhythm';
import { Ctx, fillBg } from './draw';
import { W, H, lerp, mixHex, rgba, smooth } from './util';
import { cross, ink, paper, six, spline, type } from './spectrum';

// The six arcs on the wafer become 36 strings. Keep the same parameter
// on the wafer and on the wave so their ends never detach.
export function coda(c:Ctx,t:number) {
  const a=t-186.1435, {kick:k,snare,hat,bass,drive,turn}=rhythm(t);
  const beat=drive-strike('kick',186.1435).travel, back=turn-strike('snare',186.1435).travel;
  const calm=smooth((t-209.22)/0.74), dim=smooth((t-228.22)/1.33);
  const end=land(t-216.099,0.68), fade=1-smooth((t-223.18)/2.24);
  const top=land(t-216.099,0.18)*fade, bottom=land(t-216.865,0.19)*fade;
  const last=smooth((t-225.42)/3.96);
  fillBg(c,ink);
  {
    const shutter = 0.24*land(t-212.258,0.06)+0.12*land(t-213.024,0.06)+0.15*land(t-214.377,0.06)
      +0.12*land(t-214.564,0.06)+0.13*land(t-214.756,0.06)+0.24*land(t-215.335,0.06);
    const sweep=1-shutter;
    const amp=(190+114*bass+106*k)*(1-calm*0.54)*sweep;
    const phase=0.78*Math.min(a,23.28)+0.13*Math.max(0,a-23.28)+beat*0.32-back*0.54;
    const arcHold=1-smooth((t-206.136)/3.764);
    c.save(); c.translate(960,540);c.rotate((0.17*Math.sin(a*1.5)-0.25)*(1-calm)*(1-arcHold)+0.059*arcHold);
    const size=1+smooth((t-206.136)/.37)*arcHold*(0.108+0.033*k); c.scale(size,size);
    for(let j=0;j<36;j++) {
      const d=j-17.5, group=Math.floor(j/6), tone=mixHex(six[group],paper,shutter);
      const lineWidth=lerp(6+4*k+2*hat,3,end);
      spline(c,u=>{
        const wave=u*11-phase;
        const yy=amp*Math.sin(wave+0.057*d)+d*(9+5.2*Math.cos(wave*1.42)+4*snare)*sweep;
        const xx=(u-0.5)*lerp(2560,1616*(1-last),shutter);
        const r=457-group*62-(j%6)*10, arc=Math.PI*(1+u);
        return [lerp(xx,r*Math.cos(arc),arcHold),lerp(yy,217+r*Math.sin(arc),arcHold)];
      },tone,Math.max(0.1,lerp(lineWidth,10.6,arcHold)),154);
      if(shutter===1) break;
    }
    c.restore();
  }
  if(top>0) {
    const hit=(1-smooth((t-219)/0.45))*k;
    type(c,'RAINBOW',960,529-top*186,1520+94*hit,top*324,paper);
    type(c,'FACTORY',960,551+bottom*186,1520+94*hit,bottom*324,paper);
    for(let j=0;j<6;j++) {
      const h=fade*(7+11*snare+9*hat)*land(t-217.639+(5-j)*0.035,0.07);
      c.fillStyle=six[j]; c.fillRect(152+269.4*j,540-h,270,2*h);
    }
  }
  if(t>215.335) {
    c.save();c.globalAlpha=end*(1-last);
    for(const x of [70,1850]) for(const y of [70,1010]) cross(c,x,y,16,paper);
    c.restore();
  }
  c.fillStyle=rgba('#000000',dim); c.fillRect(0,0,W,H);
}
