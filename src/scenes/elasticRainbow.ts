import type { Ctx } from '../draw';
import { six, tau } from '../spectrum';
import { lerp, mixHex, smooth } from '../util';

export const snap = 22.022, bookStart = 22.56;
export const bridgeX = 856, bridgeY = 803;
export type StrandPoint = (u:number) => [number,number];

// u travels with the material, from the left foot to the right foot. Both
// ends stay stapled to the page while the crown rebounds and carries a wave.
export function archPoint(t:number, u:number, i:number): [number,number] {
  const a = Math.PI*u, pin = Math.sin(a), age = t-bookStart;
  const phase = 3.4*a-4.4*age;
  const ring = Math.exp(-Math.max(0,age)*1.75);
  const bounce = 49*ring*Math.cos(11*age-.52*pin);
  const ripple = (13+23*ring)*Math.sin(phase)+6*Math.sin(phase*1.83+.5);
  const r = 674-i*35+pin*(bounce+ripple);
  return [-r*Math.cos(a), -r*pin];
}

// Sample the moving glints in u, not in dash pixels: compressing a long
// string into a short arc must not send its highlights running backwards.
export function strand(c:Ctx, t:number, i:number, point:StrandPoint, width:number, hit:number, paper:string) {
  const path = new Path2D(), rim = new Path2D(), streak = new Path2D();
  const settle = smooth((t-snap)/.86);
  const color = mixHex(six[i],paper,settle);
  const count = 7-.32*i, phase = (t-18)*(1.97+.085*i)+.37*i;
  const steps = 260;
  let prev = point(0), cur = prev;
  for(let j=0;j<=steps;j++) {
    const u=j/steps, next=j<steps?point((j+1)/steps):cur;
    const dx=next[0]-prev[0], dy=next[1]-prev[1];
    const n=width/Math.max(.01,Math.hypot(dx,dy));
    const [x,y]=cur;
    path.lineTo(x,y);
    rim.lineTo(x+dy*n*.32,y-dx*n*.32);
    prev=cur;cur=next;
  }
  for(let k=Math.floor(-phase);k<=count-phase;k++) {
    const start=(k+phase)/count;
    const size=(.15+.05*Math.cos(k*3.7+i))/count;
    for(const [a,b] of [[start,start+size],[start+size+.009,start+size+.013]]) {
      if(b<=0||a>=1)continue;
      const left=Math.max(0,a),right=Math.min(1,b);
      streak.moveTo(...point(left));
      for(let j=1;j<=6;j++)streak.lineTo(...point(lerp(left,right,j/6)));
    }
  }
  c.save();c.lineCap='round';c.lineJoin='round';c.strokeStyle=color;
  c.save();c.globalAlpha*=.16*(1-settle)+.12*hit;
  c.lineWidth=width+15+hit*36;c.stroke(path);c.restore();
  c.lineWidth=width;c.stroke(path);
  c.strokeStyle='#fffbe49c';c.lineWidth=2.3+settle;c.stroke(rim);
  c.strokeStyle='#fffce5e6';c.lineWidth=3+settle*2+hit*1.8;c.stroke(streak);
  c.restore();
}

// The same wave bows the standing paper in depth, diminishing at the hinge.
export function flexBridge(x:number, y:number, t:number) {
  const age=t-bookStart;
  const u=Math.atan2(Math.max(0,y),-x)/Math.PI;
  return Math.max(0,y)*(.065+.077*Math.exp(-age*1.8))*Math.sin(1.7*tau*u-4.4*age);
}
