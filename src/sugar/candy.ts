import type { Ctx } from '../draw';
import { ease, hash2 } from '../util';
import { dot, mod, paper, path, pose, ramp, ray, ring, sin, cos, star, tau, PI, type Sound } from './design';

export const berry='#73315e', milk='#fffdf3', blush='#ff619e';
export const pastel=[blush,'#ff9d77','#ffe577','#79e3ac','#5bd5e5','#9392ff','#e99df6'];
const puff=new Path2D('M-118 70 C-196 66 -191 -42 -121 -44 C-115 -94 -58 -111 -22 -90 C17 -157 120 -116 110 -46 C183 -40 192 63 115 70 Q0 86 -118 70Z');
const heart=new Path2D('M0 46 C-111 -17 -36 -83 0 -40 C38 -83 108 -17 0 46Z');

function face(c:Ctx,t:number) {
  const blink=1-.92*(.5+.5*sin(3*t))**48;
  for(const i of [-1,1]) {
    dot(c,i*58,19,18,'#ff99b6',10);
    dot(c,i*39,-1,8,berry,13*blink);
    if(blink>.48) dot(c,i*39+2,-6,2.8,milk);
  }
  path(c,'M-12 12 Q0 32 12 12',berry,5);
}

export function cloud(c:Ctx,x:number,y:number,z:number,t:number,smile=true,a=0) {
  pose(c,x,y,z,a);
  c.translate(0,9); path(c,puff,'#c08ccd',11); c.translate(0,-9);
  const g=c.createLinearGradient(0,-85,0,75); g.addColorStop(0,milk);g.addColorStop(.7,'#fff7fb');g.addColorStop(1,'#ffd4ed');
  path(c,puff,milk,8);path(c,puff,g);
  if(smile) face(c,t); c.restore();
}

export function mint(c:Ctx,x:number,y:number,r:number,a:number,hue=blush) {
  pose(c,x,y,r/100,a); dot(c,0,0,105,berry);dot(c,0,0,100,milk);
  for(let j=0;j<8;j++) {
    c.rotate(tau/8);path(c,'M0 0 Q-51 -43 0 -96 A96 96 0 0 1 37 -88.6 Q-23 -36 0 0Z',hue);
  }
  c.rotate(-a); path(c,'M-85 -21 Q-64 -74 -18 -81','#ffffffb0',12);
  path(c,'M-89 38 Q-5 164 91 33','#92466e42',13); c.restore();
}

export function sprinkles(c:Ctx,s:Sound,amount=74) {
  for(let i=0;i<amount;i++) {
    const d=hash2(i,2),x=mod(hash2(i,8)*2180-s.t*(32+d*63),2180)-130;
    const y=mod(hash2(i,7)*1300+s.t*(50+d*57),1300)-110;
    pose(c,x,y,.42+d*.74,i+s.t*.91);
    if(i%5===0) path(c,heart,i%2?'#fff8ea':'#ff9cc0');
    else if(i%2) star(c,0,0,24+9*sin(s.t*4+i)+9*s.glint,milk);
    else {c.lineCap='round';ray(c,-12,0,12,0,pastel[i%7],13);}
    c.restore();
  }
}

export function bow(c:Ctx,x:number,y:number,z:number,p:number,a=0) {
  pose(c,x,y,z,a); c.lineCap='round';
  pastel.forEach((color,i)=>{
    const r=551-38*i;
    c.beginPath();c.arc(0,0,r,-PI,-PI*(1-p));c.lineWidth=40;c.strokeStyle=color;c.stroke();
  });
  c.beginPath();c.arc(0,0,558,-PI,-PI*(1-p));c.strokeStyle='#ffffff88';c.lineWidth=6;c.stroke();
  c.restore();
}

function palace(c:Ctx,x:number,y:number,z:number,t:number) {
  pose(c,x,y,z,.04*sin(t));
  for(let j=-2;j<=2;j++) {
    pose(c,j*103,Math.abs(j)*76,1);
    c.fillStyle=j%2?'#ffd4d6':milk; c.fillRect(-58,-115,116,410);
    path(c,'M-76 -107 Q-25 -194 0 -278 Q27 -192 76 -107Z',j%2?'#9c82e6':blush);
    for(let k=-2;k<=2;k++) dot(c,k*30,-108,16,'#ffadc3');
    dot(c,0,-26,19,'#887ed4',36); star(c,0,-282,34,'#ffe558');
    c.restore();
  }
  cloud(c,0,290,2.17,t); c.restore();
}

export function land(c:Ctx,s:Sound,style:number) {
  const t=s.t;
  if(style%2) paper(c,'#fa9abe','#ffd7cd','#fff6c9'); else paper(c,'#70d9f5','#b2ecff','#ffe3f3');
  for(let i=0;i<14;i++) {
    const x=mod(i*194-t*44,2716)-398;
    cloud(c,x,995+sin(i*3+t)*58,1.7,t,false);
  }
  sprinkles(c,s);
  if(style===2) palace(c,1482,488+54*sin(t*1.7),1.04,t);
  else if(style===1) {
    for(const side of [-1,1]) {
      pose(c,960+side*802,633,1,side*.23);
      ray(c,0,0,0,780,berry,49); ray(c,0,0,0,780,milk,36);
      mint(c,0,-15,186+10*s.body,side*t,side===1?'#997ce8':blush); c.restore();
    }
  } else {
    bow(c,960,794,1.45,1,.05*sin(t));
    for(const side of [-1,1]) cloud(c,960+side*652,788+26*sin(t*2+side),1.38,t,true,side*.14);
  }
}

// The same rotating insert remains under the shutter as the camera pulls out.
export function spiral(c:Ctx,r:number,t:number) {
  pose(c,0,0,r/100,t*2.9);
  dot(c,0,0,104,berry); dot(c,0,0,100,milk);
  for(const color of pastel) {
    c.rotate(tau/7);
    path(c,'M0 0 C-28 -8 -44 -57 0 -96 A96 96 0 0 1 66 -69.7 C10 -71 -13 -30 0 0Z',color);
  }
  c.rotate(-t*2.9); ring(c,0,0,95,'#91448742',6);
  path(c,'M-81 -25 Q-64 -70 -19 -82','#ffffffa6',9); c.restore();
}

function glints(c:Ctx,s:Sound,start:number,x:number,y:number) {
  const q=ease.outQuad((s.t-start)/.83);
  if(q<=0||q>=1)return;
  for(let i=0;i<28;i++) {
    const a=i*2.4+q*.28,r=(.4+hash2(i,1))*q*727;
    star(c,x+cos(a)*r,y+sin(a)*r*.74,(26+hash2(i,2)*44)*(1-q),i%2?milk:pastel[i%7],a);
  }
}

export function rainbowProgress(t:number) {
  const u=Math.min(1,Math.max(0,(t-3.205)/1.835));
  return 1-(1-u)**1.56;
}

export function intro(c:Ctx,s:Sound,p:number,mode:number) {
  const t=s.t;
  if(mode!==2) {
    paper(c,'#65c8f6','#b6ebff','#ffe1ed');
    const takeoff=ease.outCubic((t-3.205)/.83), sweep=ramp(4.348,5.46,t), push=ramp(6.94,8.331,t);
    const coil=ramp(1.88,3.205,t), breath=ramp(.08,2,t), x=960-570*takeoff,y=540+184*takeoff;
    sprinkles(c,s,44);
    for(let i=0;i<9;i++)cloud(c,mod(i*332-t*67,2988)-534,1045+sin(t+i)*80,1.8,t,false);
    pose(c,960,540,1+.58*push**3,-.08*breath+.22*sweep-.55*push);c.translate(-960,-540);
    if(t<3.47) {
      c.save();c.lineCap='round';c.globalAlpha=1-ramp(3.18,3.46,t);
      for(let j=0;j<7;j++) {
        const d=ramp(.08+j*.24,1.39+j*.24,t),r=(350+j*64)*(1-.74*coil),a=t*.34+tau*j/7+coil*2.2;
        if(!d)continue;
        c.beginPath();c.arc(960,540,r,a,a+d*2.48);c.lineWidth=25+14*d;c.strokeStyle=pastel[j];c.stroke();
        star(c,960+r*cos(a),540+r*sin(a),46*d,milk,a);
      }
      c.restore();
    }
    const u=rainbowProgress(t);
    if(u>0) {
      const span=1.14+.17*ramp(4.4,5.3,t);
      bow(c,960,724,span,u);
      const bx=960-span*437*cos(PI*u),by=724-span*437*sin(PI*u);
      star(c,bx,by,87+16*s.air,milk,t);glints(c,s,4.348,bx,by);
      if(sweep>0)cloud(c,1530,724,1.45*ease.outBack(sweep),t,true,.18);
      glints(c,s,5.04,1510,690);
    }
    pose(c,x,y,1.23+.46*breath-.37*takeoff,-.15*coil+.27*takeoff);
    const squeeze=.24*(coil-takeoff)-.14*sin(takeoff*PI);
    c.scale(1+squeeze,1-squeeze); cloud(c,0,0,1,t); c.restore();
    glints(c,s,3.205,x,y);
    if(sweep>0){
      const pop=ease.outBack((t-5.35)/.5);
      for(let i=0;i<7;i++) {
        const a=(i-3)*.33-PI/2;
        star(c,960+cos(a)*352,814+sin(a)*345,56*ease.outBack((t-5.46-i*.19)/.38),pastel[i],t);
      }
      if(pop>0)cloud(c,960,765-88*pop,pop*1.02,t,true,.18*sin(t*2));
    }
    c.restore();
    if(t>7.26){
      const pass=ramp(7.26,8.33,t);
      if(pass>.5)ascent(c,s);
      const y=1860-2640*pass;
      for(let j=0;j<5;j++)cloud(c,j*540-120,y+71*sin(j*2),6.65,t,false);
    }
    return;
  }
  if(t<16){ascent(c,s);return;}
  paper(c,'#ff94bf','#ffdec2');
  const travel=p*6.96, bend=ramp(.39,.68,p), twist=ramp(.59,.81,p);
  pose(c,960,540,1+.13*sin(p*PI),-.41+.76*ramp(0,.57,p)+twist*1.7);
  c.lineCap='round';
  for(let i=0;i<7;i++) {
    const line=(v:number)=>{
      const k=(i-3)*53;
      return 163*sin(v/354+travel*2.4)+k*cos(bend*(v*.004+travel))+(i-3)*24*twist;
    };
    c.beginPath();
    for(let j=-1700;j<=1700;j+=10)c.lineTo(j,line(j));
    c.lineWidth=52;c.strokeStyle=pastel[i];c.stroke();
    for(let k=0;k<4;k++) {
      const x=mod(698*k+550*travel+i*124,2792)-1396;
      star(c,x,line(x),23+17*s.air,milk,travel);
    }
  }
  for(let i=0;i<8;i++)cloud(c,mod(i*460-travel*523,3680)-1840,487+92*cos(t+i),1.1+hash2(i,2),t,i%2===0);
  c.restore();sprinkles(c,s,43);
  const rise=ramp(.64,.83,p),zoom=ramp(.84,1,p);
  if(rise>0) {
    pose(c,960,1570-1030*rise);spiral(c,253+886*zoom**3,t);c.restore();
  }
}

// Travel above the cloud deck. The last four accents pull the rainbow off
// the horizon and into the same spiral as the next shot.
function ascent(c:Ctx,s:Sound) {
  const t=s.t, lift=ramp(7.35,9.65,t), bank=ramp(9.31,10.84,t);
  const cues=[10.84,11.24,11.64,12.04];
  const sweep=cues.reduce((sum,at)=>sum+ease.outCubic((t-at+.046)/.37),0)/4;
  const gather=ramp(12,14.19,t), zoom=ramp(14.16,15.291,t);
  const horizon=715-426*lift+201*gather;
  const sunX=960+218*bank-218*sweep;
  paper(c,'#5748aa','#ed7fa8','#ffdeac','#fff7ed');
  pose(c,sunX,horizon,1+.38*lift+.28*gather);
  for(let j=0;j<36;j++) {
    c.rotate(tau/36);path(c,'M0 0 L-67 -2110 H67Z','#fff2bc35');
  }
  dot(c,0,0,178,'#fff7cb');
  for(let i=0;i<3;i++)ring(c,0,0,202+24*i,'#fff7cbb0',i===1?8:3);
  c.restore();
  for(let i=0;i<16;i++) {
    const k=i-7.5, x=sunX+k*(173+56*lift);
    cloud(c,x,horizon+138+70*hash2(i,7)+37*sin(t+i),1.23+hash2(i,3),t,false);
  }
  for(let j=0;j<48;j++) {
    const a=tau*hash2(j,12),d=mod(hash2(j,7)+lift*.5+bank*.26+sweep*.4+t*.07,1);
    star(c,sunX+cos(a)*d*d*1540,horizon+sin(a)*d*d*1080,37*d,milk,a);
  }
  // A continuous perspective fan. Keeping each strip as a filled contour
  // avoids changes in stroke thickness as it comes towards the camera.
  const turn=-.29+.77*bank-1.39*sweep+gather*2.47;
  pose(c,sunX,horizon,1,turn);
  const point=(u:number,lane:number):[number,number]=>{
    const spread=1.85+2.8*sweep*(1-gather),offset=lane*96*u*spread;
    const depth=1580*u;
    const a=.83*sin(u*4.3-.46-t*.83)*(1-gather)+u*4.38*gather+lane*.159*gather;
    const side=offset+284*u*sin(6*u-4*bank)*(1-gather);
    return [cos(a)*side-sin(a)*depth,sin(a)*side+cos(a)*depth];
  };
  for(let i=0;i<7;i++) {
    const band=new Path2D();
    for(let j=0;j<=135;j++)band.lineTo(...point(j/135,i-3.46));
    for(let j=135;j>=0;j--)band.lineTo(...point(j/135,i-2.54));
    band.closePath();path(c,band,pastel[i]);
    for(let j=0;j<6;j++) {
      const u=mod(j/6+(t-7.4)*.29+bank*.21+sweep*.34+i*.038,1);
      star(c,...point(u,i-3),46*u+2,milk,-turn);
    }
  }
  c.restore();
  for(const side of [-1,1])for(let k=0;k<8;k++) {
    const u=mod(k/8+lift*.84+bank*.44+.28*sweep+t*.076,1);
    const x=960+side*(305+307*lift+1320*u**2+hash2(k,5)*152);
    const y=horizon+297+u*491+hash2(k,8)*133;
    cloud(c,x,y,.08+u*2.51,t,false,side*.13);
  }
  for(const at of cues) glints(c,s,at,sunX,horizon);
  const pop=ramp(12.73,14.08,t);
  if(pop>0){pose(c,960,horizon+50*pop);spiral(c,253*pop+886*zoom**3,t);c.restore();}
}
