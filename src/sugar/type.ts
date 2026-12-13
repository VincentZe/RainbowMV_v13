import type { Ctx } from '../draw';
import { LINES } from '../data';
import { ease } from '../util';
import { pose, ramp, sin, cos, ray, silk, PI, type Sound } from './design';
import { hall } from './space';
import { berry, blush, land, milk, pastel } from './candy';
import { bed, black, cyan, label, orange, rect, white } from './plant';

// Each phrase has its own hierarchy: lead-in, subject and punchline.
const breaks=[[2,4],[6,7],[2,4],[5,8],[2,4],[4,5],[3,5],[2,4],[3,5],[2,5],[3,7],[3,6]];
const pickups=[27.348,30.1,33.14,36.4,64.56,67.34,69.82,72.986,76.403,79.78,82.617,85.677];
const chorusStarts=[88.27,95.02,101.61,107.32,162.86,168.84,174.92,180.77];

function fit(c:Ctx,txt:string,size:number,width:number,face:string){
  c.font=`${size}px ${face}`;
  const f=Math.min(1,width/c.measureText(txt).width);
  c.font=`${size*f}px ${face}`; c.textAlign='center'; c.textBaseline='middle';
  return size*f;
}

export function jelly(c:Ctx,s:Sound,txt:string,x:number,y:number,size:number,width:number,start:number,bend=0,color=blush,wire=false) {
  if(s.t<start-.14)return;
  pose(c,x,y);
  const h=fit(c,txt,size,width,'Cooper Black, Georgia, serif');
  const letters=Array.from(txt), widths=letters.map(ch=>c.measureText(ch).width);
  const total=widths.reduce((v,w)=>v+w,0); let pen=-total/2; c.lineJoin='round';
  for(let j=0;j<letters.length;j++) {
    const u=(pen+widths[j]/2)/total, d=s.t-start-.15*(u+.5)+.14;
    const amount=ease.outBack(d/.29);
    const wave=sin(j*.65+s.t*4)*h*.037;
    if(amount>0) {
      pose(c,pen+widths[j]/2,4*u*u*bend+wave+(1-amount)*88,amount,Math.atan(8*u*bend/total));
      c.scale(1+.08*(1-amount),1+.036*s.body);
      const ch=letters[j];
      if(wire){
        c.lineWidth=2.6;c.strokeStyle=white;c.strokeText(ch,0,0);
      } else {
        c.lineWidth=h*.126; c.strokeStyle=berry;c.strokeText(ch,0,h*.048);
        c.lineWidth=h*.082;c.strokeStyle=milk;c.strokeText(ch,0,0);
        c.fillStyle=color==='rainbow'?pastel[j%7]:color;c.fillText(ch,0,0);
      }
      c.restore();
    }
    pen+=widths[j];
  }
  c.restore();
}

export function block(c:Ctx,txt:string,x:number,y:number,h:number,w:number,color:string,outline=false) {
  const text=txt.toUpperCase(); fit(c,text,h,w,'Impact, Bahnschrift, sans-serif');
  if(outline){c.lineWidth=3;c.strokeStyle=color;c.strokeText(text,x,y);}
  else {c.fillStyle=color;c.fillText(text,x,y);}
}

export function verse(c:Ctx,s:Sound,p:number,i:number,wire=false) {
  const t=s.t,words=LINES[i].words, [a,b]=breaks[i];
  const text=(u:number,v?:number)=>words.slice(u,v).map(w=>w.w).join(' ');
  const parts=[text(0,a),text(a,b),text(b)];
  const times=[pickups[i],Math.min(words[a].start,LINES[i].end-1.02),Math.min(words[b].start,LINES[i].end-.61)];
  if(i<3 || (i>=4 && i<=7)) {
    const town=i===5||i===6, mint=i===1||i===7;
    if(!wire)land(c,s,town?2:mint?1:0);
    const x=town?660:960,w=town?1120:mint?1180:1280;
    pose(c,x,520+sin(t*(town?1.7:2))*(town?54:19),.96+.055*p,(i%2?1:-1)*.073*sin(t*1.71));
    jelly(c,s,parts[0],0,-227,121,w,times[0],12,'#a781ee',wire);
    jelly(c,s,parts[1],0,-50,215,w,times[1]-.08,town||i===1?12:65,i%2?blush:'rainbow',wire);
    jelly(c,s,parts[2],0,192,181,w,times[2]-.1,-24,i%2?'rainbow':'#fb678b',wire);
    c.restore();
  } else {
    const light=i%2===1, fg=light?black:white;
    bed(c,s,light);
    const settle=i===9?ramp(80.4,81.68,t):1;
    pose(c,960,540,1,(1-settle)*.28*sin(t*6));
    if(i===10){
      block(c,'?',549,28,921,542,orange);
      for(let j=0;j<3;j++) {
        const q=ease.outCubic((t-times[j]+.14)/.32);
        block(c,parts[j],-252-(1-q)*1850,(j-1)*263,j===2?290:194,1040,j===2?orange:fg);
      }
      c.restore();return;
    }
    for(let j=0;j<3;j++) {
      const enter=ease.outCubic((t-times[j]+.14)/.36),offset=(1-enter)*(j===1?1:-1);
      const y=j*260-260;
      pose(c,offset*1980,y);
      if(j===1)rect(c,-1250,-118,2500,236,orange);
      else ray(c,-826,113,826,113,fg,2);
      block(c,parts[j],0,-3,j===2?242:202,1550,j===1?black:fg);
      c.restore();
    }
    c.restore();
    const scan=1850*ease.inOutCubic(p);
    ray(c,scan,119,scan,970,light?black:cyan,5);rect(c,scan-21,111,42,18,orange);
  }
}

export function transfer(c:Ctx,s:Sound) {
  const t=s.t,scan=ramp(35.62,36.64,t), x=2120*scan-100;
  const ignite=ramp(37.89,38.62,t), launch=ramp(39.08,39.514,t);
  const q=Math.min(1,(t-33.14)/2.48);
  if(scan<1)verse(c,s,q,2);
  c.save();c.beginPath();c.rect(0,0,x,1080);c.clip();
  if(ignite>0)hall(c,s,0,0);
  c.save();c.globalAlpha=1-ignite; bed(c,s); c.restore();
  c.save();c.globalAlpha=1-launch;
  pose(c,960,794-220*ignite,1+launch**3*2,.05*sin(t)*(1-ignite));
  for(let j=0;j<7;j++) {
    const r=1.45*(551-38*j),theta=PI*ignite;
    c.beginPath();c.arc(0,0,r,-PI,theta);
    c.strokeStyle=silk[j];c.lineWidth=3;c.stroke();
    c.save();c.setLineDash([41,136]);c.lineDashOffset=t*273+j*57;
    c.lineWidth=10;c.stroke();c.restore();
  }
  for(let i=0;i<=64;i++){
    const a=-PI+i*PI/64;
    ray(c,839*cos(a),839*sin(a),i%4?861*cos(a):894*cos(a),i%4?861*sin(a):894*sin(a),white,2);
  }
  c.restore();c.restore();
  if(t<36.53) {
    c.save();c.globalAlpha=1-ramp(36.12,36.53,t);
    verse(c,s,q,2,true);
    c.restore();
  }
  const words=LINES[3].words;
  pose(c,960,540,1+launch**3*1.8+.11*(ramp(38.45,38.552,t)-ramp(38.552,38.91,t)));
  c.globalAlpha=1-launch;
  [[0,5],[5,8],[8,10]].forEach(([a,b],j)=>{
    const q=ease.outCubic((t-words[a].start+.09)/.34);
    if(q<=0)return;
    pose(c,0,194*(j-1));
    c.beginPath();c.rect(-676,-87,q*1352,174);c.clip();
    rect(c,-676,-87,1352,174,j===1?orange:black);
    block(c,words.slice(a,b).map(w=>w.w).join(' '),0,0,157,1250,j===1?black:white);
    c.restore();
  });
  c.restore();c.restore();
  ray(c,x,0,x,1080,cyan,7);
}

export function title(c:Ctx,s:Sound,p:number) {
  const t=s.t,exit=ramp(25.36,27.18,t);
  bed(c,s,true);
  pose(c,960,540,1+.052*s.kick+.45*exit,-.039+.05*p);
  const slide=1-ease.outBack((t-21.94)/.39);
  rect(c,-1400,0,2800,368,black);
  jelly(c,s,'Rainbow',-2200*exit,-225,338,1570,21.637,54,'rainbow');
  block(c,'FACTORY',2150*(slide+exit),177,385,1504,white);
  for(let i=0;i<7;i++)rect(c,-1170+(1-ramp(22.04+i*.06,22.99+i*.06,t))*2430,364+i*13,2340,13,silk[i]);
  c.restore();
}

export function refrain(c:Ctx,s:Sound,p:number,i:number) {
  const t=s.t, words=LINES[i].words, start=chorusStarts[i-12];
  const stop=words[5].start-.25, fear=i%2===0, quiet=i===16||i===17;
  const light=i===13||i===14||i===19, fg=light?black:white;
  const accent=quiet?cyan:orange;
  bed(c,s,light);
  const x=1660-1480*ramp(start-.35,stop,t);
  if(t<stop) {
    const arrival=Math.max(start-.18,words[2].start-.34), lock=ramp(arrival,words[3].start+.17,t);
    pose(c,960,540,1+.018*s.body);
    for(let k=0;k<7;k++) {
      const q=ramp(arrival-.66+k*.039,arrival+.29+k*.039,t);
      rect(c,-980,339+k*12,1960*q,11,quiet?cyan:silk[k]);
    }
    block(c,'IN THE',-600,-314,123,548,accent);
    for(let j=0;j<7;j++) {
      const q=ease.outCubic((t-arrival-.05*j+.18)/.43);
      const dy=(1-q)*(j%2?-1100:1100);
      const xx=(j-3)*237;
      const outline=i>=16;
      if(!outline)rect(c,xx-111,dy-238,222,296,silk[j]);
      block(c,'RAINBOW'[j],xx,dy-91,287,207,outline?accent:black,outline);
      if(outline){
        const scan=ramp(arrival+.085*j,arrival+.085*j+.39,t);
        c.save();c.beginPath();c.rect(xx-111,dy-245,222,310*scan);c.clip();
        block(c,'RAINBOW'[j],xx,dy-91,287,207,quiet?cyan:silk[j]);c.restore();
        ray(c,xx-104,dy-245+310*scan,xx+104,dy-245+310*scan,accent,4);
      }
    }
    const y=201;
    c.save();c.beginPath();c.rect(-931,65,1862,273);c.clip();
    block(c,'FACTORY',0,y+324*(1-lock),294,1550,fg);c.restore();
    c.restore();
    rect(c,x,151,5,838,accent);label(c,x+11,177,'R / '+String(i-11).padStart(2,'0'),28,accent);
  } else if(fear) {
    const warning=ramp(words[7].start-.26,words[7].start+.06,t);
    const danger=ramp(words[9].start-.18,words[9].start+.08,t);
    const resolve=ramp(words[10].start-.09,words[10].start+.09,t);
    block(c,'WHERE ALL YOUR',960,201,115,1550,fg);
    pose(c,960,468,1+.025*s.kick,-.055*warning);
    rect(c,-1300,-166,2600,322,accent);
    block(c,'FEARS',-314-(1-warning)*1560,0,319,969,black);
    block(c,'AND',463,0,195,460,black,true);c.restore();
    if(danger>0)for(let j=-1;j<=1;j++) {
      c.save();c.beginPath();c.rect(0,659+(j+1)*96,1920,96);c.clip();
      block(c,'HORRORS',960+(1-danger)*j*1110+s.glint*j*17,789,297,1600,fg); c.restore();
    }
    if(resolve>0){rect(c,0,582,1920,422,black);block(c,'COME TRUE',960,784,313*resolve,1660,accent);}
  } else {
    const close=ramp(words[9].start-.24,words[10].start+.28,t);
    const soul=ramp(words[8].start-.23,words[8].start+.07,t);
    block(c,'WHERE NOT A SINGLE',960,214,143,1560,fg);
    block(c,'SOUL',960,509,461,1350,accent,!soul);
    if(close>0)block(c,'GETS THROUGH',960,862,202,1630,fg);
    for(const side of [-1,1]) {
      pose(c,960+side*(911-908*close),516); c.scale(side,1);
      rect(c,0,-211,970,422,fg);rect(c,0,-211,31,422,accent);
      for(let j=0;j<8;j++)ray(c,66+j*95,-201,158+j*95,201,light?white:black,44);
      c.restore();
    }
  }
}
