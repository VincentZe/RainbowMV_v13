import { LINES } from './data';
import { land, rhythm, strike } from './rhythm';
import { Ctx, FONT_MONO, fillBg, font } from './draw';
import { ease, hash2, lerp, smooth } from './util';

export const ink = '#0b1015', paper = '#f5efde', signal = '#ff4726';
export const six = ['#ff4054','#ff7832','#ffd348','#13caa5','#2988f7','#9358ed'];
export const tau = 2 * Math.PI;
const heavy = 'Impact, "Arial Black", sans-serif';

export function dot(c: Ctx, x:number, y:number, r:number, color:string) {
  c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,tau); c.fill();
}

export function micro(c: Ctx, s:string, x:number, y:number, color:string, size=26) {
  c.fillStyle=color; font(c,size,600,FONT_MONO); c.textAlign='center'; c.textBaseline='middle'; c.fillText(s,x,y);
}

// Fit the ink, not the font box. A change of word can then be a match on cap height.
export function type(c: Ctx,s:string,x:number,y:number,w:number,h:number,color:string | CanvasGradient,stroke=0) {
  if(w<=0 || h<=0) return;
  c.save(); c.translate(x,y); c.textBaseline='alphabetic'; c.textAlign='left'; font(c,200,900,heavy);
  const m=c.measureText(s), top=m.actualBoundingBoxAscent, b=m.actualBoundingBoxDescent;
  c.scale(w/(m.actualBoundingBoxLeft+m.actualBoundingBoxRight || m.width || 1),h/(top+b || 1));
  const xx=(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2, yy=(top-b)/2;
  if(stroke) {c.strokeStyle=color; c.lineWidth=stroke; c.strokeText(s,xx,yy);}
  else {c.fillStyle=color; c.fillText(s,xx,yy);}
  c.restore();
}

export function spline(c: Ctx, point:(u:number)=>[number,number], color:string, width:number, n=120) {
  c.beginPath();
  for(let j=0;j<=n;j++) {const [x,y]=point(j/n);c.lineTo(x,y);}
  c.lineJoin='round'; c.strokeStyle=color; c.lineWidth=width; c.stroke();
}

export function cross(c: Ctx,x:number,y:number,r:number,color:string) {
  c.fillStyle=color; c.fillRect(x-r,y-1.5,r*2,3); c.fillRect(x-1.5,y-r,3,r*2);
}

export function wheel(c:Ctx,x:number,y:number,r:number,t:number,n=36) {
  c.save(); c.translate(x,y); c.rotate(0.29*t);
  for(let j=0;j<n;j++) {
    const a=tau*j/n, z=Math.sin(a*3+t*2.52), d=r*(0.43+0.09*z);
    c.save(); c.rotate(a); c.translate(d,0);c.rotate(0.71+z*0.34);
    c.fillStyle=six[Math.floor(j*6/n)]; c.fillRect(0,-r*1.45/n,r*0.61,r*2.9/n);c.restore();
  }
  c.restore();
}

// A sheet of six parallel traces separates into a spectral fan, seen edge on.
export function fan(c:Ctx,t:number) {
  const a=t-38.55, {kick:k, snare, hat, drive, turn, bass}=rhythm(t);
  const open=0.45*land(t-39.129,0.16)+0.55*land(t-39.514,0.15);
  const spin=land(t-41.623,0.37), push=ease.inCubic((t-43.908)/0.79);
  const phase=0.82*(drive-strike('kick',38.4).travel)-0.67*(turn-strike('snare',38.4).travel)+0.39*a;
  fillBg(c,ink);
  c.save(); c.translate(960,540); c.rotate(-0.15+0.26*open-0.44*spin+push*0.68);
  c.scale(1+push*2.5,1+push*2.5);
  for(let i=0;i<6;i++) {
    const y=(i-2.5)*(42+74*open+43*k+22*bass), shift=0.47*Math.sin(phase+i*0.47);
    for(let j=0;j<9;j++) {
      const d=(j-4)*(5.4+2.6*k+1.4*hat);
      spline(c,u=>{
        const focus=smooth((u-0.23)/0.42), wave=(u-0.5)*7.6+phase+shift;
        const bend=(111+102*snare+58*bass)*Math.sin(wave)*open;
        return [-1330+u*2660, lerp(y*0.19+d*0.52,(y+d)*Math.cos(spin*Math.PI)+bend,focus)+spin*Math.sin(u*9+phase+i*0.47)*181];
      },six[i],4.5);
    }
  }
  const gx=-364+598*spin+snare*(spin>0.5?-132:132);
  c.fillStyle=paper; c.fillRect(gx-8,-620,16,1240);
  for(let i=-23;i<=23;i++) c.fillRect(gx-14-(i%4?23:54),i*26,i%4?23:54,3);
  c.restore();
  const take=land(t-39.85,0.31);
  if(take<1) {
    const cue=LINES[3].words;
    type(c,'PEGASUS',1230,127-558*take,1030,154*land(t-cue[8].start,0.15),paper);
    type(c,'DEVICE',1186,311-558*take,926,158*land(t-cue[9].start,0.15),paper);
  }
  const p=take-land(t-40.839,0.17);
  if(p>0) type(c,'SPLIT',269,282,429,(162+76*k)*p,paper);
  const q=land(t-41.623,0.11)-land(t-43.914,0.14);
  if(q>0) {
    c.save();c.globalAlpha=q;
    c.fillStyle=ink;c.fillRect(1368,632,499,275);
    type(c,'BEND',1617,770,450,166+80*k,paper);c.restore();
  }
}

// A modular print. Every corner rotates by a quarter turn in a travelling wave.
export function tile(c:Ctx,x:number,y:number,d:number,id:number,b:number,back:string,locked=false) {
  const tick=locked?b:b+hash2(id,72)*0.48, n=Math.floor(tick), p=locked?tick-n:smooth((tick-n)/0.49);
  const color=six[(Math.abs(id)+Math.floor((n+30)/4))%6];
  c.save(); c.translate(x,y); c.scale(d,d); c.rotate((n+p+id)*Math.PI/2);
  c.beginPath();c.rect(-0.5,-0.5,1,1);c.clip();
  const mode=Math.abs(id)%4;
  if(mode===0) {
    for(let j=0;j<5;j++) dot(c,-0.5,0.5,1-j*0.18,j%2?back:color);
  } else if(mode===1) {
    c.fillStyle=color;c.fillRect(-0.5,-0.5,1,1);dot(c,0.5,0.5,0.82,back);dot(c,0.5,0.5,0.46,color);
  } else if(mode===2) {
    c.fillStyle=color; c.beginPath();c.moveTo(-0.5,0.5);c.lineTo(0.5,-0.5);c.lineTo(0.5,0.5);c.fill();
    dot(c,-0.235,-0.235,0.228,color);
  } else {
    for(let j=0;j<4;j++) { c.fillStyle=color;c.fillRect(-0.5+j/4,-0.5,0.17,1); }
  }
  c.restore();
}

export function modules(c:Ctx,t:number) {
  const a=t-44.7, sweep=land(t-47.771,0.5), rush=ease.inCubic((t-50.068)/0.78);
  const {kick,snare,drive,turn,hat,tick}=rhythm(t);
  const start=strike('kick',44.56).travel, block=drive-start, flip=turn-strike('snare',44.56).travel;
  fillBg(c,paper);
  c.save();c.translate(960,540);c.rotate(-0.31*(1-land(t-45.654,0.72))+rush*Math.PI/2);
  const size=264+131*(1-land(t-45.654,0.72))-48*sweep+635*rush+19*kick;
  for(let i=-6;i<=6;i++) for(let j=-4;j<=4;j++) {
    const x=size*(i+0.5-1.5*sweep+0.065*Math.sin(a*2)+0.21*snare*(j%2?1:-1)), y=size*(j+0.5*sweep);
    if(Math.abs(x)>1240+size || Math.abs(y)>905+size) continue;
    const rotation=(i+j)%2===0?block:flip;
    const inset=(i-j+tick)%4===0?0.16*hat:0;
    tile(c,x,y,size*(1-inset)+0.25,381+i*19+j*7,rotation,paper,true);
  }
  c.restore();
  const z=land(t-46.231,0.16)-land(t-50.068,0.19);
  if(z>0){c.save();c.translate(960,540);c.scale(1,z);c.fillStyle=ink;c.fillRect(-1010,-152,2020,304);
    const span=916, offset=(block*188+flip*102+a*56)%span;
    for(let i=-2;i<=3;i++) type(c,'REPEAT',i*span-offset,0,819,191+70*kick,paper);c.restore();}
}

export function overprint(c:Ctx,t:number) {
  const a=t-50.85, {kick:k,snare,hat,drive,turn}=rhythm(t);
  const b=drive-strike('kick',50.73).travel, click=turn-strike('snare',50.73).travel;
  const converge=0.42*land(t-52.195,0.29)+0.58*land(t-52.379,0.15);
  const open=land(t-54.502,0.41), rush=ease.inCubic((t-56.21)/0.79);
  fillBg(c,paper);
  c.save();c.translate(960,540);c.rotate(0.12*(1-converge)-rush*0.42);c.scale(1+2*rush,1+2*rush);
  c.globalCompositeOperation='multiply';
  for(let i=0;i<3;i++) {
    const col=['#22cff3','#ff2873','#ffdd14'][i],theta=tau*i/3-1.56+0.45*b-0.75*click+0.32*a;
    const orbit=open*309+snare*73+26*k;
    c.save();c.translate((i-1)*(524-493*converge)+Math.cos(theta)*orbit,(1-converge)*92*Math.sin(b*1.25+i)+Math.sin(theta)*orbit*0.83);
    c.rotate((i-1)*(1-converge)*0.23+open*0.89);
    const d=245+49*converge+55*k;
    dot(c,0,0,d,col);
    for(const side of [-1,1]) for(const other of [-1,1]) cross(c,side*(d+18),other*(d+18),23+25*hat,col);
    if(converge<1) {c.globalAlpha=1-converge; micro(c,['CYAN','MAGENTA','YELLOW'][i],0,-d-54,col,41);}
    c.restore();
  }
  c.restore();
  const z=land(t-52.379,0.09)-land(t-54.502,0.34);
  if(z>0) type(c,'MIX',960,540,(377+90*k)*z,(163+61*k)*z,paper);
}

export function cascade(c:Ctx,t:number) {
  const a=t-57, {kick:k,snare,drive,hat,bass}=rhythm(t), b=drive-strike('kick',56.9).travel;
  const turn=land(t-59.297,0.38), fill=land(t-62.951,0.35), rise=land(t-63.55,0.24);
  const peel=[63.55,63.717,63.931,64.122,64.252,64.489];
  fillBg(c,ink);
  c.save(); c.translate(960,540); c.rotate(-0.18+(Math.PI/2+0.18)*turn-1.57*fill);
  for(let j=-22;j<=22;j++) {
    const u=(j+22)/44, x=j*61, q=Math.sin(j*0.29+b*0.92+a*0.48);
    const length=232+130*q+210*bass+187*k+236*fill+hat*(j%2?72:0);
    for(const side of [-1,1]) {
      const channel=(j+24+(side<0?0:3))%6;
      const y=135*(1-fill)+78*Math.sin(5*u+a*2.4)+side*(length/2+104*snare+712*land(t-peel[channel],0.095));
      c.fillStyle=six[channel]; c.fillRect(x-28,y-length/2,56,length);
    }
  }
  c.restore();
  const word=t<60.01?'COLOUR':'CONTROL';
  const amount=1-0.96*Math.exp(-Math.abs(t-60.01)*19);
  const height=(246+132*k+78*fill)*amount;
  c.save();c.translate(960,540-1120*rise); c.transform(1,-0.075+0.075*fill,-0.12,1,0,0);
  c.fillStyle=ink; c.fillRect(-914,-height/2-35,1828,height+70);
  type(c,word,0,0,1690,height,paper); c.restore();
}
