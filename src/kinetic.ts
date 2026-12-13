import { LINES } from './data';
import { lattice } from './sugar/plant';
import { dryPluck } from './strings';
import { land, rhythm, strike } from './rhythm';
import { Ctx, fillBg } from './draw';
import { W, H, ease, lerp, smooth } from './util';
import { dot, ink, micro, paper, signal, six, spline, tau, type, wheel } from './spectrum';

// Letter widths trade space like linked pistons; the total measure stays fixed.
function flex(c:Ctx,word:string,x:number,y:number,w:number,h:number,t:number,age:number,color:string,outline=false) {
  const {drive,voice,kick}=rhythm(t);
  const cols=Array.from(word,(_,i)=>0.92+(0.21+0.22*voice)*Math.sin(drive*1.16+age*0.47-i*0.83)+0.15*kick*(i%2));
  const total=cols.reduce((a,b)=>a+b), gap=0.011*w;
  let left=x-w/2;
  for(let i=0;i<word.length;i++) {
    const cw=cols[i]*w/total, p=smooth((age-0.013*i)/0.097);
    const high=p*h;
    type(c,word[i],left+cw/2,y+(i%2?1:-1)*(h-high)/2,cw-gap,high,color,outline?2.2:0);
    left+=cw;
  }
}

function spectrumRule(c:Ctx,x:number,y:number,w:number,h:number,progress:number) {
  for(let i=0;i<6;i++) {
    c.fillStyle=six[i];c.fillRect(x+i*w/6,y,w/6+0.5,h*ease.outCubic((progress-i*0.065)*1.55));
  }
}

// The machine is built of letters: a circular registration head and a conveyor
// of words. At the end of each line the rollers close on the remaining ink.
export function typePress(c:Ctx,t:number) {
  const index=t<100.05?13:t<106.20?14:15;
  const line=LINES[index], a=t-line.start, age=(i:number)=>t-line.words[i].start;
  const {kick:k,snare,hat,drive,voice}=rhythm(t), b=drive-strike('kick',line.start).travel;
  const mirror=index===15, panic=index===14, shift=land(age(4)-0.13,0.27);
  const bg=panic?signal:mirror?paper:ink, fg=panic||mirror?ink:paper;
  fillBg(c,bg);
  const r=290+47*k+55*shift+10*voice, cx=mirror?464:1456;
  c.save(); c.translate(cx,494);c.rotate(-0.12*a-0.37*b);
  for(let j=0;j<96;j++) {
    c.rotate(tau/96); c.fillStyle=j%8?fg:panic?paper:signal;
    c.fillRect(-3,r+17,6,j%8?11+20*hat:48+17*snare);
  }
  for(let i=0;i<6;i++) {
    const a0=i*tau/6;
    c.beginPath(); c.arc(0,0,r-35,a0,a0+0.89); c.lineWidth=54;c.strokeStyle=panic?fg:six[i]; c.stroke();
    c.beginPath(); c.arc(0,0,r-84,a0,a0+0.97); c.lineWidth=4; c.strokeStyle=fg;c.stroke();
  }
  c.restore();
  c.save();c.translate(cx,494);c.rotate(a*0.16+b*0.29);
  for(let i=0;i<12;i++) {
    c.rotate(tau/12);c.fillStyle=panic?paper:fg;
    c.save();c.translate(0,r*0.4); c.rotate(0.15+0.86*voice+0.38*snare); c.fillRect(-16,0,32,r*0.31);c.restore();
  }
  c.restore();
  dot(c,cx,494,124,bg);
  const count=Math.min(99,Math.floor(100*smooth(a/(line.end-line.start))));
  type(c,panic?'!!':String(count).padStart(2,'0'),cx,494,168,121,panic?paper:signal);
  const tx=mirror?1328:590;
  for(let i=0;i<=70;i++) {
    c.fillStyle=i%5?fg:panic?paper:signal; c.fillRect(tx-482+13.7*i,91,3,i%5?15:37);
  }
  const measure=904-122*shift;
  const enter=land(a,0.19);
  const indexWord=age(4)<-0.04?'IN THE':age(5)<-0.04?'WHERE':panic?'ALL YOUR':'NOT A';
  const marker=age(4)<-0.04?a:age(5)<-0.04?age(4):age(5);
  c.fillStyle=bg;c.fillRect(tx-214,70,428,100);
  type(c,indexWord,tx,112,343,75*land(marker,0.08),panic?paper:signal);
  if(!panic) spectrumRule(c,tx-measure/2,841,measure,23,enter);
  const words=panic?['FEARS','HORRORS']:['SINGLE','SOUL'];
  const label=shift<0.5?['RAINBOW','FACTORY']:words;
  const q=0.04+0.96*Math.abs(2*shift-1);
  c.save();c.translate(tx,482);c.transform(1,0,Math.sin(a*1.32)*0.065,1,0,0);
  for(let i=0;i<2;i++) {
    const cue=shift<0.5?age(i+2):age(i===1 && panic?9:i+7);
    const stamp=land(cue,0.055)*(1-smooth(cue/0.29)), hi=cue>=-0.01 && cue<0.48;
    type(c,label[i],0,(i-0.5)*304,measure*enter*(0.96+0.065*stamp+0.018*k),(242+45*stamp+14*voice)*q,hi?(panic?paper:signal):fg,cue<-0.01?2.1:0);
  }
  c.restore();
  const shut=land(age(panic?11:10),0.14);
  if(shut>0) {
    c.save();c.translate(960,476);c.rotate(-0.065*(1-shut));
    c.fillStyle=fg;c.fillRect(-1020,-379*shut,2040,758*shut);
    type(c,panic?'COME':'GETS',0,-271,534,99*shut,bg);
    flex(c,panic?'TRUE':'THROUGH',0,55,1740,(475+50*voice)*shut,t,age(panic?11:10)+0.12,bg);
    c.restore();
  }
}

// The second chorus uses the sung words as the composition. Do not add a
// second karaoke line here: each row is built directly from the same word cues.
export function chorus(c:Ctx,t:number) {
  const index=t<167.741?16:t<174.01?17:t<180.069?18:19;
  const line=LINES[index], a=t-line.start, age=(i:number)=>t-line.words[i].start;
  const loud=index>=18, odd=index%2===1, light=index===17 || index===18;
  const bg=light?paper:ink, fg=light?ink:paper, accent=odd?'#2581f5':signal;
  const {kick:k,snare,voice,drive,turn}=rhythm(t);
  const push=drive-strike('kick',line.start).travel;
  fillBg(c,bg);
  const stage=land(age(4),0.22);
  if(stage<1) {
    c.save();c.translate(0,-stage*H);
    const slide=land(a-0.045,0.14), lift=land(age(1)+0.04,0.21);
    const x=odd?1555:365;
    if(loud) {
      wheel(c,x,485,302+44*k+36*voice,t*0.36+0.57*push+0.21*turn,48);
    } else {
      c.save();c.translate(x,518); c.rotate((odd?1:-1)*(a*0.27+0.29*push+0.42*snare));
      for(let j=0;j<24;j++) {
        const w=239+37*Math.sin(j*0.22+a*2.2)+45*k+39*voice;
        c.beginPath(); c.ellipse(0,0,w,63+j*7,j*0.079,0,tau*slide);
        c.strokeStyle=j===12?accent:fg; c.lineWidth=j===12?11:1.9;c.stroke();
      }
      c.restore();
    }
    const tx=odd?636:1284;
    const small=1-lift*0.77;
    type(c,'IN',tx-446*lift,494-358*lift,(737+112*k*(1-lift))*small,(575+(81*voice+44*snare)*(1-lift))*slide*small,fg);
    const header=ease.outCubic((age(1)+0.045)/0.19);
    type(c,'THE',tx-233,136,196,140*header,fg);
    spectrumRule(c,tx-84,70,639,132,header);
    const thickness=loud?37:4;
    for(let j=0;j<6;j++) {
      const split=(j-2.5)*(loud?45:33)*(1-lift);
      c.fillStyle=six[j];c.fillRect(0,1008+split,1920*(1-lift),thickness);
    }
    if(lift>0) {
      const scale=1+0.072*(land(age(2))-2*land(age(3)))+0.025*k;
      flex(c,'RAINBOW',tx,412,1119,328*scale,t,age(2)+0.1,fg);
      flex(c,'FACTORY',tx,795,1119,328/scale,t,age(3)+0.08,loud?accent:fg);
    }
    c.restore();
  }
  if(stage===0) return;
  c.save();c.translate(0,(1-stage)*H);
  const u=land(age(5)+0.042,0.2), hit=land(age(7),0.118), end=smooth((age(odd?9:10)+0.08)/0.33);
  const big=1-u*0.72;
  type(c,'WHERE',lerp(960,329,u),lerp(515,147,u),1720*big,(577+(86*voice+54*k)*(1-u))*big,fg);
  if(u>0) {
    const t1=odd?'NOT':'ALL',t2=odd?'A':'YOUR';
    type(c,t1,870,147,462,161*ease.outCubic((age(5)+0.04)/0.17),accent);
    type(c,t2,1497,147,odd?169:629,161*ease.outCubic((age(6)+0.09)/0.18),fg);
    const reveal=smooth((u-0.68)/0.32);
    for(let i=0;reveal>0 && i<6;i++) {
      const sway=(i-2.5)*0.81;
      const damp=(1-hit)*0.89;
      spline(c,q=>[81+1758*q,272+4*i+35*i*(1-hit)+303*damp+Math.sin(q*7+a*3+sway)*210*damp],six[i],(4+10*damp)*reveal);
    }
    const top=odd?'SINGLE':'FEARS', bottom=odd?'SOUL':'AND';
    const y=lerp(547,461,smooth((age(8)+0.13)/0.26));
    if(hit>0) {
      const p=1-end*0.89;
      c.save();c.translate(960,640);c.scale(1,p);c.translate(-960,-640);
      flex(c,top,960,y,1739,269,t,age(7)+0.08,fg);
      if(!odd) {
        type(c,bottom,231,812,283,307*ease.outCubic((age(8)+0.1)/0.2),fg);
        flex(c,'HORRORS',1120,812,1416,306,t,age(9)+0.14,accent);
      } else flex(c,bottom,960,812,1739,309,t,age(8)+0.09,accent);
      c.restore();
    }
  }
  c.restore();
  const last=odd?9:10;
  if(age(last)>-0.08) {
    const p=ease.outExpo((age(last)+0.08)/0.31);
    c.save(); c.beginPath(); c.rect(0,0,W*p,H); c.clip();
    fillBg(c,accent);
    type(c,odd?'GETS':'COME',960,258,1750,346*p,ink);
    flex(c,odd?'THROUGH':'TRUE',960,729,1750,435+42*voice+36*k,t,age(last+1)+0.104,paper);
    c.restore();
  }
}

export function compression(c:Ctx,t:number) {
  const a=t-143.1, {kick:k,drive,hat}=rhythm(t), step=drive-strike('kick',143).travel;
  const turn=land(t-144.643,0.29), fold=land(t-146.182,0.24), rush=ease.inCubic((t-148.471)/0.78);
  fillBg(c,ink);
  c.save();c.translate(960,540);c.rotate(-Math.PI/2*(1-turn)+0.12*fold+0.51*rush);
  c.scale(1+1.75*rush,1+1.75*rush);
  const word=fold<0.5?'DRAIN':'FADE';
  for(let j=-6;j<=6;j++) {
    const d=j*182+43*Math.sin(j*0.81+a*1.3+step*0.67);
    const x=(j%2===0?1:-1)*((step*210+a*75)%1000);
    const col=six[(j+6)%6];
    for(let i=-2;i<=2;i++) type(c,word,1000*i+x,d,950,115+42*k,col,j%3?0:3+2*hat);
  }
  c.restore();
  const r=(402+108*k)*fold*(1-rush);
  if(r>0) {dot(c,960,540,r*0.95,ink);wheel(c,960,540,r,a*0.65+0.9*step);dot(c,960,540,r*0.31,paper);dot(c,960,540,r*(0.12+0.1*k),ink);}
}

export function dropout(c:Ctx,t:number) {
  const {drive,kick:k,snare,hat}=rhythm(t),b=drive-strike('kick',149.14).travel;
  const out=0.29*land(t-160.978,0.16)+0.26*land(t-161.172,0.11)+0.45*land(t-161.367,0.1);
  if(t<152.34) dryPluck(c,t);
  else if(t>=158.04) {
    fillBg(c,ink);
    const rise=land(t-159.031,.49), drop=land(t-160.403,.37);
    const h=640+87*k-238*drop;
    for(let i=0;i<16;i++) {
      const slide=(1-rise)*(i%2?1:-1)*550+snare*45*Math.cos(i);
      c.save();c.beginPath();c.rect(0,i*67.5,W,68);c.clip();
      type(c,'00/06',960+slide,540,1680,h,paper,drop>0.5?2:0);c.restore();
    }
    for(let i=0;i<6;i++) {
      const x=80+i*298,y=67+hat*9;
      c.strokeStyle=paper;c.lineWidth=3;c.strokeRect(x,y,263,55);
      micro(c,`0${i+1}   /   --`,x+131,y+28,paper,30);
    }
    micro(c,'RF   013     /     NO INK',960,989,paper,42);
  }
  // The six plates slide apart to expose the same colour order on the lattice.
  if(t>=154.85 && t<158.5) {
    c.save();
    if(t>158.04) {
      c.beginPath();
      for(let j=0;j<16;j++) {
        const width=1920*(1-land(t-158.482+.021*Math.abs(j-7.5),.26));
        c.rect(j%2?1920-width:0,j*67.5,width,68);
      }
      c.clip();
    }
    lattice(c,t);c.restore();
  }
  // One letter per colour channel. Each column passes the frame on a different beat subdivision.
  if(t>151.8 && t<155.45) {
    for(let i=0;i<6;i++) {
      const off=(i%2?1:-1)*H*(1-land(t-152.318+(5-i)*0.052,0.226)-land(t-155.407+(5-i)*0.061,0.231));
      const y=540+65*Math.sin(i*1.42-b*0.93);
      const h=Math.min(823-2*Math.abs(y-540),536+151*Math.cos(b*1.65-i*0.9)+126*k);
      c.save(); c.translate((i+0.5)*320,off);
      c.fillStyle=six[i]; c.fillRect(-161,0,322,H);
      type(c,'COLOUR'[i],0,y,260,h,ink,i>2?2.3:0);
      c.fillStyle=ink; c.fillRect(-130,96,260,5); c.fillRect(-130,979,260,5);
      micro(c,i>2?'--':`0${i+1}`,0,55,ink,40);
      for(let j=0;j<=26;j++) c.fillRect(-130+10*j,1004,3,j%5?17:39);
      c.restore();
    }
  }
  if(out>0) {
    c.fillStyle=ink;
    for(const side of [-1,1]) c.fillRect(0,side<0?0:H-540*out,W,540*out+1);
  }
}
