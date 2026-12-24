import type { Ctx } from '../draw';
import { LINES } from '../data';
import { ease, hash2, lerp } from '../util';
import { dot, pose, ramp, sin, cos, ray, ring, silk, PI, tau, sound, type Sound } from './design';
import { hall, hallProgress } from './space';
import { black, cyan, orange, rect, white } from './plant';
import { tale } from '../scenes/storybook';
import { sight } from '../cloudFlight';
import { compassAngle } from '../scenes/cloudsdale';
import { wakePoint } from '../characters/pegasus';
import { type } from '../spectrum';

const steel='#637f90',coal='#09131b',brass='#ffcb69';
type Point={x:number;y:number};
type Iris=ReturnType<typeof sight>;

// Wind the loose strands from the last visible length of the wake through
// the aperture. Sample the same curves for sparks, filaments and their glints.
function intake(c:Ctx,t:number,eye:Point) {
  if(t>=37.43)return;
  const wind=ramp(35.88,36.24,t),release=ramp(36.46,37.43,t);
  const radius=1240+740*release;
  c.save();c.lineCap='round';c.lineJoin='round';
  for(const [j,col] of silk.entries()) {
    const attach=wakePoint(Math.min(35.93,t),.46+.063*j);
    const a=-1.77-(j-2.5)*(.046+.19*wind)-.31*wind-1.27*release;
    const startX=lerp(attach.x,eye.x+radius*cos(a),wind);
    const startY=lerp(attach.y,eye.y+radius*sin(a),wind);
    function filament(u:number,loose:number) {
      const theta=-u*(1.54+wind*2.93+.075*j)+loose*.116*sin(PI*u);
      const d=(1-u)**1.44*(1+loose*.076*sin(PI*u));
      const dx=(startX-eye.x)*d,dy=(startY-eye.y)*d;
      return {x:eye.x+dx*cos(theta)-dy*sin(theta),y:eye.y+dx*sin(theta)+dy*cos(theta)};
    }
    const fade=ramp(35.82+.013*j,35.97+.013*j,t)*(1-release);
    const length=ramp(35.82+.014*j,36.12+.014*j,t);
    for(let k=0;k<3;k++) {
      c.beginPath();
      for(let i=0;i<=65;i++) {
        const v=filament(length*i/65,k-1);c.lineTo(v.x,v.y);
      }
      c.globalAlpha=fade*(k===1?1:.73);c.strokeStyle=col;
      c.lineWidth=k===1?6+wind*4:1.7;c.stroke();
      if(k===1){
        c.save();c.strokeStyle='#fff8ce';c.setLineDash([31,72,7,95]);
        c.lineWidth=2.2;c.lineDashOffset=-1100*t+j*27;c.stroke();c.restore();
      }
    }
    for(let i=0;i<38;i++) {
      const u=(hash2(i,410+j)+(t-35.8)*(.91+.88*hash2(i,551)))%1;
      if(u>length)continue;
      const n=(hash2(i,170+j)-.5)*5;
      const v=filament(u,n),b=filament(Math.max(0,u-.034),n);
      const r=(i%8===0?6:2.8)*sin(PI*u);
      c.globalAlpha=fade*sin(PI*u);ray(c,b.x,b.y,v.x,v.y,col,r);
      dot(c,v.x,v.y,r,'#fff9d3');
      if(i%8===0){ray(c,v.x-r*2.2,v.y,v.x+r*2.2,v.y,white,1.6);ray(c,v.x,v.y-r*2.2,v.x,v.y+r*2.2,white,1.6);}
    }
  }
  c.restore();
}

// The eight painted points uncouple and turn into the shutter blades.
function shutter(c:Ctx,t:number,iris:Iris,open:number) {
  if(iris.r>1500)return;
  const engage=ramp(35.86,36.05,t);
  pose(c,iris.x,iris.y,iris.r/440,compassAngle(t)+iris.roll);
  c.globalAlpha=engage;
  const bore=440*open*.94;
  if(bore<381){
    c.beginPath();c.arc(0,0,381,0,tau);c.moveTo(bore,0);c.arc(0,0,bore,0,tau);
    c.fillStyle='#193247';c.fill('evenodd');
  }
  ring(c,0,0,405,coal,55);ring(c,0,0,425,brass,7);ring(c,0,0,379,cyan,3);
  for(let j=0;j<8;j++) {
    c.rotate(PI/4);
    for(let k=0;k<12;k++){
      pose(c,0,0,1,k*PI/48);ray(c,0,-387,0,k%3?-398:-414,k%3?white:orange,k%3?2:5);c.restore();
    }
    pose(c,0,-open*435,1,.74*open);
    c.beginPath();c.moveTo(0,-13);c.lineTo(-78,-274);c.lineTo(0,-346);c.lineTo(78,-274);c.closePath();
    c.fillStyle=j%2?'#80ebe4':'#fff7dd';c.fill();c.strokeStyle=coal;c.lineWidth=6;c.stroke();
    c.beginPath();c.moveTo(0,-13);c.lineTo(0,-346);c.lineTo(78,-274);c.fillStyle=j%2?'#3886a1':brass;c.fill();
    dot(c,0,-286,12,coal);dot(c,0,-286,6,white);c.restore();
  }
  c.restore();
}

// Coaxial hardware at three distinct distances. The gate behind each one
// keeps moving even while covered, all the way into the production gantry.
function bearing(c:Ctx,s:Sound,eye:Point,layer:number) {
  const t=s.t,left=[36.78,37.54,38.65][layer]-t;
  if(left<=0)return;
  const r=[266,358,473][layer]/left;
  if(r>2050)return;
  const size=r/470,orbit=(layer%2?-1:1)*(.27*t+.34*s.beat);
  pose(c,lerp(eye.x,960,size*.62),lerp(eye.y,540,size*.62),size,orbit);
  if(layer===0){
    ring(c,0,0,485,coal,203);ring(c,0,0,574,steel,9);ring(c,0,0,386,brass,6);
    for(let j=0;j<16;j++) {
      c.rotate(PI/8);
      const plate=new Path2D('M-86 -552L67 -552L109 -421L52 -395L-49 -415Z');
      c.fillStyle='#243645';c.fill(plate);c.strokeStyle=steel;c.lineWidth=3;c.stroke(plate);
      ray(c,-54,-529,48,-529,j%4?white:orange,10);
      dot(c,-29,-464,13,coal);ring(c,-29,-464,11,steel,3);
      ray(c,-39,-457,-19,-471,white,3);
      for(let k=0;k<4;k++)ray(c,8+k*13,-496,28+k*13,-443,black,6);
    }
  }else if(layer===1){
    ring(c,0,0,472,coal,99);
    for(let j=0;j<6;j++){
      ring(c,0,0,433+15*j,silk[j],8);
      c.save();c.setLineDash([30,111+j*21]);c.lineDashOffset=-462*t+71*j;ring(c,0,0,433+15*j,white,4);c.restore();
      c.rotate(PI/3);rect(c,-20,-536,40,129,coal);rect(c,-5,-529,10,115,steel);
      dot(c,0,-422,12,silk[j]);
    }
  }else{
    ring(c,0,0,475,coal,77);ring(c,0,0,508,steel,3);ring(c,0,0,442,white,3);
    for(let j=0;j<84;j++) {
      c.rotate(tau/84);ray(c,0,-453,0,j%7?-476:-497,j%7?steel:orange,j%7?4:14);
      if(j%7===0){ray(c,0,-564,0,-517,cyan,5);dot(c,0,-572,6,white);}
    }
  }
  c.restore();
}

// Words are attached to successive moving assemblies, with independent
// sung onsets. The last two plates clear the camera in opposite directions.
function lyrics(c:Ctx,s:Sound,eye:Point) {
  const t=s.t,words=LINES[3].words;
  const beat=(i:number)=>ease.outCubic((t-words[i].start+.073)/.17);
  function word(i:number,x:number,y:number,w:number,h:number,col:string|CanvasGradient) {
    const f=beat(i);if(!f)return;
    const text=words[i].w.toUpperCase();
    pose(c,x,y+(1-f)*h*.44,1);c.scale(1,f);
    type(c,text,7,10,w,h,coal,20);type(c,text,0,0,w,h,coal,14);type(c,text,0,0,w,h,col);
    c.restore();
  }
  if(t<37.78) {
    const a=t-36.32,exit=ramp(37.32,37.7,t);
    pose(c,960+96*sin(a*3),545-1120*exit,.65+.32*a+.43*exit,-.113+.12*a);
    const lift=beat(2);
    word(0,-162,-204*lift,313,107,white);word(1,155,-204*lift,252,107,white);
    word(2,0,0,804,257,'#ffcf6a');
    word(3,-147,204,179,107,white);word(4,105,204,253,107,white);
    for(const side of [-1,1]){
      pose(c,side*(412+65*a),0);c.scale(side,1);
      ray(c,0,-124,0,124,orange,10);ray(c,11,0,630,0,steel,4);
      for(let j=-4;j<=4;j++)ray(c,15,j*22,j%2?41:76,j*22,white,4);c.restore();
    }
    c.restore();
  }
  if(t>=37.48&&t<38.52) {
    const a=t-37.48,exit=ramp(38.17,38.52,t),down=beat(6);
    const z=.72+.37*a+.93*exit;
    pose(c,925+84*a,540-81*down-1080*exit,z,.09-.18*a);
    const g=c.createLinearGradient(-243,0,243,0);
    silk.forEach((col,i)=>{g.addColorStop(i/6,col);g.addColorStop((i+.99)/6,col);});
    word(5,0,0,1080,304,g);word(6,-65,253,182,112,white);word(7,98,253,100,112,white);
    c.restore();
  }
  if(t<38.3)return;
  const a=t-38.3, gap=ramp(39.125,39.505,t),lower=beat(9);
  const z=.68+.35*a+gap**2*.85;
  pose(c,lerp(960,eye.x,.18),lerp(540,eye.y,.17),z,-.068+.067*a);
  const split=141*lower+465*gap;
  pose(c,0,-split);
  const f=beat(8);
  for(const side of [-1,1]) {
    pose(c,619*side,0);c.scale(side*f,1);
    for(let i=0;i<4;i++){
      const y=47*i-71;
      c.beginPath();c.moveTo(0,y);c.lineTo(0,y-29);c.lineTo(438-77*i,y-113);c.lineTo(326-61*i,y-53);
      c.fillStyle=i===0?orange:white;c.fill();
    }c.restore();
  }
  word(8,0,0,1170,218,white);c.restore();
  if(lower>0){
    pose(c,0,split);c.scale(1,lower);
    rect(c,-620,-128,1240,256,orange);
    type(c,words[9].w.toUpperCase(),0,0,1132,211,coal);
    for(const side of [-1,1])for(let k=-1;k<=1;k++)dot(c,side*595,k*95,7,coal);
    c.restore();
  }
  c.restore();
}

export function transfer(c:Ctx,t:number) {
  const s=sound(t),iris=sight(t),open=ramp(35.98,36.27,t);
  const aperture=iris.r*open*.94;
  if(aperture<1110){c.save();tale(c,t);c.restore();}
  let eye:Point=iris;
  if(aperture>0) {
    c.save();
    if(aperture<1110){
      c.beginPath();c.arc(iris.x,iris.y,aperture,0,tau);c.clip();
    }
    const center=hall(c,s,hallProgress(t),0);
    const align=ramp(36.18,36.93,t);
    eye={x:lerp(iris.x,center.x,align),y:lerp(iris.y,center.y,align)};
    c.globalAlpha=.56*(1-ramp(36.44,39.43,t));rect(c,0,0,1920,1080,coal);c.globalAlpha=1;
    for(let layer=2;layer>=0;layer--)bearing(c,s,eye,layer);
    c.restore();
  }
  shutter(c,t,iris,open);
  intake(c,t,eye);
  if(t>36.32)lyrics(c,s,eye);
}
