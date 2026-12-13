import type { Ctx } from '../draw';
import { LINES } from '../data';
import { ease, lerp } from '../util';
import { pose, ramp, sin, cos, ray, silk, PI, sound } from './design';
import { hall } from './space';
import { bed, black, cyan, orange, rect, white } from './plant';
import { tale } from '../storybook';
import { sight } from '../cloudFlight';
import { compassAngle } from '../cloudsdale';
import { type } from '../spectrum';

export function transfer(c:Ctx,t:number) {
  const s=sound(t),iris=sight(t),open=ramp(36.07,36.26,t);
  const aperture=iris.r*open;
  const ignite=ramp(37.89,38.62,t), launch=ramp(39.08,39.514,t);
  if(aperture<1140){c.save();tale(c,t);c.restore();}
  const rim=iris.r*lerp(.89,1,open);
  if(!open){dial(c,t,iris.x,iris.y,rim);return;}
  c.save();c.beginPath();c.arc(iris.x,iris.y,aperture,0,2*PI);c.clip();
  if(ignite>0)hall(c,s,0,0);
  c.save();c.globalAlpha=1-ignite; bed(c,s); c.restore();
  c.save();c.globalAlpha=1-launch;
  const seat=ramp(36.225,36.77,t);
  const ratio=lerp(.00091*iris.r,.47,ramp(36.17,36.24,t));
  pose(c,960,540+254*seat-220*ignite,ratio+.53*seat+launch**3*2,.05*sin(t)*(1-ignite));
  for(let j=0;j<silk.length;j++) {
    const r=1.45*(551-38*j),theta=PI*(ignite+1-seat);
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
  const release=ramp(36.226,36.52,t);
  if(release<1) {
    pose(c,iris.x,iris.y,Math.min(1.1,iris.r/326),compassAngle(t)+iris.roll+release*1.6);
    c.globalAlpha=1-release;
    for(let j=0;j<8;j++) {
      c.save();c.rotate(j*PI/4);c.translate(0,-390*release);
      c.fillStyle=j%2?cyan:white;c.fill(new Path2D('M-18 -12L0 -114L18 -12Z'));
      c.fillStyle=j%2?orange:'#48849f';c.fill(new Path2D('M0 -114L18 -12L0 0Z'));c.restore();
    }
    c.beginPath();c.arc(0,0,20+11*s.kick,0,PI*2);c.fillStyle=orange;c.fill();c.restore();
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
    type(c,words.slice(a,b).map(w=>w.w).join(' ').toUpperCase(),0,0,1250,147,j===1?black:white);
    c.restore();
  });
  c.restore();c.restore();
  if(rim<1250)dial(c,t,iris.x,iris.y,rim);
}

// The ticks engage while the gilded rim is still visible.
function dial(c:Ctx,t:number,x:number,y:number,r:number) {
  pose(c,x,y,r/440,(t-36.226)*1.6);
  c.globalAlpha=ramp(35.86,36.12,t);
  for(const [i,col] of [black,orange,white,cyan].entries()) {
    c.strokeStyle=col;c.lineWidth=[38,12,4,3][i];
    c.beginPath();c.arc(0,0,[434,443,419,395][i],0,PI*2);c.stroke();
  }
  for(let i=0;i<96;i++) {
    c.rotate(PI/48);ray(c,0,421,0,i%4?410:386,i%4?white:orange,i%4?2:5);
  }
  c.restore();
}
