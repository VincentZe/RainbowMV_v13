import type { Ctx } from '../draw';
import { diamond } from '../starFlight';
import { ramp } from '../sugar/design';
import { hash2,lerp } from '../util';
import type { Rail } from './ribbon';

// Positions are fractions of the travelling FACTORY face, not of the screen.
// Each lane splits behind the letters. One part crests in front and exits
// along a straight ray. The rest of the sheet stays visible in the gaps.
const jets=[
  // across, height from cap, slope, half width at the lens, pigment
  [-.009,.89,-1.87,39,0], [.041,.78,-1.21,55,0],
  [.16,.54,-.86,38,1], [.235,.79,-.83,59,1],
  [.307,.49,-.52,72,2], [.417,.85,-.21,25,2],
  [.484,.47,.15,35,3], [.604,.41,.38,62,3],
  [.748,.54,.72,63,4], [.832,.87,1.04,30,4],
  [.943,.79,1.25,57,5], [.988,.93,1.7,27,5],
] as const;
const hues=['#ff183d','#ff811f','#ffdf37','#26edbc','#358fff','#9e5dff'];
const highlights=['#ff838a','#ffbd69','#fff78a','#9ffff1','#92e1ff','#d1adff'];
const ink='#09081c';

// Local y runs towards the viewer. Both edges of the flare are straight.
function ray(c:Ctx,y:number,end:number,a:number,b:number,tint:string,offset=0){
  c.beginPath();c.moveTo(-a,y);c.quadraticCurveTo(0,y-a*2,a,y);
  c.lineTo(offset+b,end);c.lineTo(offset-b,end);c.fillStyle=tint;c.fill();
}
export function runoff(c:Ctx,r:Rail,face:(u:number,v:number)=>{x:number;y:number}){
  const {t,travel,kick}=r,release=ramp(177.24,177.61,t);
  if(t<176.015||release===1)return;
  jets.forEach(([u,level,slope,width,color],i)=>{
    const f=hash2(i,17),h=hash2(i,37),time=t-176.015-f*.114;
    const press=ramp(0,.148,time)*(1-release);
    if(!press)return;
    const head=level-.066*kick+.044*Math.sin(travel*.73+13*h);
    const pos=face(u,lerp(1.13,head,press));
    const tilt=-Math.atan(slope)-r.ca*.47;
    const length=(535+146*f)/Math.max(.4,Math.cos(tilt)),w=width*press*(1+.16*kick);
    const top=(5+width*.14)*press;
    const tone=hues[color],light=highlights[color];
    c.save();c.translate(pos.x,pos.y);c.rotate(tilt);
    c.globalAlpha=press;
    const edge=Math.max(0,(1-head)*244)/Math.max(.42,Math.cos(tilt));
    // Slits of negative space are the occluded flow behind each foot.
    ray(c,edge,edge+length,top*2.1,w*3.65,ink,(i%2?1:-1)*w*1.1);
    // A thin strand curls away from the straight core as the hit releases.
    const sign=i%2?1:-1,bow=(19+42*f)*(1+.39*Math.sin(travel*.67+h*13));
    c.lineWidth=2+6*h;c.strokeStyle=tone;c.beginPath();c.moveTo(0,edge*.67);
    c.bezierCurveTo(sign*bow,edge*.6,sign*(bow+w),edge+81,sign*3*w,length);c.stroke();
    ray(c,0,length,top,w*1.64,tone);
    ray(c,top*2,length,top*.28,w*(.19+.37*f),light,w*.56);
    const run=(travel*(.14+.052*h)+f)%1;
    ray(c,run*length,length*1.25,top*.31,w*.79,light,-w*.64);
    for(let j=0;j<8;j++){
      const b=hash2(i*17+j,1),k=hash2(i*17+j,5);
      const p=(travel*(.082+.128*b)+k)%1;
      const y=p*length,side=j%2?1:-1,dx=side*(top+w*p*(1.36+2.4*b));
      const dy=length*(.15+.42*k),x=dx+side*dy*w/length*(1.48+1.87*b);
      c.globalAlpha=press*(.4+.6*b)*Math.sin(p*Math.PI)**.4;
      c.lineWidth=1.3+7*k**4;c.strokeStyle=j%3===0?'#fffcea':j%3===1?light:tone;
      c.beginPath();c.moveTo(dx,y);
      c.quadraticCurveTo((x+dx)*.5+side*29*Math.sin(travel*.59+8*f)*k,y+dy*.5,x,y+dy);c.stroke();
      if(j%3===0)diamond(c,dx,y,1.8+4*k,Math.atan2(dy,x-dx),'#fffdee',8+17*b);
    }
    const spark=(travel*(.182+.068*h)+f)%1;
    c.globalAlpha=press*.89;
    diamond(c,0,spark*length,top*.62,Math.PI/2,'#fffbe8',7+spark*12);
    const glint=Math.max(0,Math.cos(travel*.89+f*19))**4;
    c.globalAlpha=press*(.34+.66*glint);
    diamond(c,0,0,top*(.28+glint*.87+kick*.44),-tilt,'#fffcee',1.9);
    c.restore();
  });
}
