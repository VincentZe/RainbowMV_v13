import { LINES } from './data';
import { land, rhythm, strike } from './rhythm';
import { Ctx, fillBg } from './draw';
import { W, H, ease, lerp, smooth } from './util';
import { ink, paper, signal, six, spline, tau, type, wheel } from './spectrum';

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
        c.beginPath(); c.ellipse(0,0,w,63+j*7,j*0.079,0,tau*(index===16?1:slide));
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
      c.fillStyle=six[j];c.fillRect(0,1008+split,1920*(1-lift)*(index===16?smooth((a+.17)/.21):1),thickness);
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
