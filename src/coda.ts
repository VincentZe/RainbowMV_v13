import { land, rhythm, strike } from './rhythm';
import { Ctx, fillBg } from './draw';
import { W, H, lerp, mixHex, rgba, smooth } from './util';
import { cross, dot, ink, paper, six, spline, tau, type, wheel } from './spectrum';
import { swatch } from './registration';

// A stack of printed rings turns on edge. Each circumference then unrolls
// into a sinusoid: one sample parameter for both shapes keeps the ends joined.
export function coda(c:Ctx,t:number) {
  const a=t-186.1435, {kick:k,snare,hat,bass,drive,turn}=rhythm(t);
  const beat=drive-strike('kick',186.1435).travel, back=turn-strike('snare',186.1435).travel;
  const close=land(t-189.22,0.86), orbit=land(t-192.283,1.12), stack=land(t-195.358,1.48);
  const release=0.28*land(t-197.663,0.83)+0.43*land(t-198.431,0.65)+0.29*land(t-199.97,1.45);
  const invert=land(t-201.508,0.19), surge=land(t-206.136,1.54);
  const calm=smooth((t-209.22)/0.74), dim=smooth((t-228.22)/1.33);
  const end=land(t-216.099,0.68), fade=1-smooth((t-223.18)/2.24);
  const top=land(t-216.099,0.18)*fade, bottom=land(t-216.865,0.19)*fade;
  const last=smooth((t-225.42)/3.96);
  const base=mixHex(paper,ink,invert);
  fillBg(c,base);
  if(a<9.24) {
    c.save(); c.translate(960,540);c.rotate(-0.12+orbit*0.34);
    const size=1+0.48*close-0.68*orbit;
    c.scale(size,size);
    for(let j=-2;j<=2;j++) {
      const x=j*(824+436*close-687*orbit)+118*Math.sin(a*1.36+j);
      const y=166*(1-orbit)*Math.sin(j*1.6+a*1.32);
      const r=(370+92*k+52*bass+92*close-181*orbit)*(1-stack);
      if(r<1) continue;
      const spin=0.57*a+0.48*beat-0.94*back;
      wheel(c,x,y,r,j%2?spin:-spin,36);
      dot(c,x,y,r*(0.26+0.13*snare),ink); dot(c,x,y,r*(0.13+0.06*hat),paper);
    }
    c.restore();
  }
  if(a>6.47) {
    const grow=smooth((a-6.47)/2.29);
    const shutter = 0.24*land(t-212.258,0.06)+0.12*land(t-213.024,0.06)+0.15*land(t-214.377,0.06)
      +0.12*land(t-214.564,0.06)+0.13*land(t-214.756,0.06)+0.24*land(t-215.335,0.06);
    const sweep=1-shutter;
    const amp=(190+114*bass+106*k)*(1-calm*0.54)*sweep;
    const phase=0.78*Math.min(a,23.28)+0.13*Math.max(0,a-23.28)+beat*0.32-back*0.54;
    const proof=surge-smooth((t-208.48)/1.42);
    const sheet=land(t-206.136,0.52)-smooth((t-208.48)/0.53);
    c.save(); c.translate(960,540);c.rotate((0.17*Math.sin(a*1.5)-0.25*surge)*(1-calm)*(1-proof)+0.059*proof);
    const size=1+proof*(0.108+0.033*k); c.scale(size,size);
    if(sheet>0) {
      const checks=[206.136,206.515,206.708,207.091,207.285,207.476];
      c.save();c.translate(0,(1-sheet)*1090);
      swatch(c,13,false,false,checks.filter(at=>t>=at-0.015).length); c.restore();
    }
    for(let j=0;j<36;j++) {
      const d=j-17.5, group=Math.floor(j/6), tone=mixHex(six[group],paper,shutter);
      const mix=smooth((release-0.12*(j/35))/0.88), radius=(358+d*8+70*k)*grow;
      const rot=0.09*d+0.44*a+0.29*beat-0.33*back;
      const lineWidth=lerp(6+4*k+2*hat,3,end);
      spline(c,u=>{
        const theta=tau*u+rot, x=Math.cos(theta)*radius, y=Math.sin(theta)*radius*(0.75+0.22*Math.cos(rot));
        const wave=u*(6.2+surge*4.8)-phase;
        const yy=amp*Math.sin(wave+0.057*d)+d*(9+5.2*Math.cos(wave*1.42)+4*snare)*sweep;
        const xx=(u-0.5)*lerp(2560,1616*(1-last),shutter);
        const r=457-group*62-(j%6)*10, arc=Math.PI*(1+u);
        return [lerp(lerp(x,xx,mix),r*Math.cos(arc),proof),lerp(lerp(y,yy,mix),217+r*Math.sin(arc),proof)];
      },tone,Math.max(0.1,lerp(lineWidth*grow,10.6,proof)),154);
      if(shutter===1) break;
    }
    if(sheet>0 && t>207.48) {
      const pass=land(t-207.862,0.25), stamp=1+(1-pass)*1.28+snare*0.075;
      c.save(); c.translate(0,55+(1-sheet)*1090); c.rotate(-0.26); c.scale(stamp,stamp); c.globalAlpha=pass;
      c.fillStyle=ink;c.fillRect(-448,-120,896,240);
      c.strokeStyle=six[3]; c.lineWidth=9;c.strokeRect(-432,-104,864,208);
      type(c,'PASS',-121,0,520,154,six[3]);type(c,'06/06',270,0,238,86,paper);c.restore();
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
