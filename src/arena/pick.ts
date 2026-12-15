import * as T from 'three';
import type { Ctx } from '../draw';
import { rhythm } from '../rhythm';
import { six, tau } from '../spectrum';
import { diamond } from '../starFlight';
import { ramp } from '../sugar/design';
import { hash2, lerp, smooth, W, H } from '../util';
import { phaseAt, place, project } from './camera';
import { plasma } from './field';
import { flightAngle } from './path';
import { handoff, touches, release } from './reprise';

type Point=[number,number];
const view=new T.PerspectiveCamera(62,W/H,.047,146);
const {sin,cos,PI}=Math;

// A screen-facing pick travelling on the same moving cross section as the
// mesh. Each leap follows the camera around a bend, not a chord through it.
export function pickPosition(t:number,flat?:(time:number)=>Point):Point{
  if(t<handoff.at&&flat)return flat(t);
  const next=touches.findIndex(n=>n.at>t),j=next<0?touches.length-1:next;
  const from=j?touches[j-1]:handoff,to=touches[j];
  const u=Math.min(1,Math.max(0,(t-from.at)/(to.at-from.at)));
  const ride=place(view,t,rhythm(t).kick),phase=phaseAt(t);
  // Ornament notes get short, low skips. The silhouette opens up across rests.
  const arc=(.19+.81*ramp(.12,.69,to.at-from.at))*(.75+.25*from.power);
  const hop=Math.sin(PI*u)*arc,bank=j%2?1:-1;
  const lead=lerp(from.angle-flightAngle(from.at),to.angle-flightAngle(to.at),smooth(u));
  const angle=flightAngle(t)+lead+.058*hop;
  const p=plasma(angle,from.lane,phase,t,ride);
  p.lerp(plasma(angle,to.lane,phase,t,ride),ramp(.05,.74,u));
  p.applyMatrix4(view.matrixWorldInverse);
  // Rebound quickly, hang for the offbeat, then accelerate back to contact.
  const depth=-p.z*Math.tan(view.fov*PI/360);
  p.x+=depth*bank*hop*(.32+.12*cos(u*PI));
  p.y+=depth*hop*(.49+.11*cos(u*PI)+.045*sin(PI*3*u));
  p.applyMatrix4(view.projectionMatrix);
  const x=(1+p.x)*W/2,y=(1-p.y)*H/2;
  if(t>=152.16)return [x,y];
  // Release from the last contact, independent of the string's fast recoil.
  const start=handoff.at;
  place(view,start,rhythm(start).kick);
  const [a,b]=project(plasma(handoff.angle,handoff.lane,phaseAt(start),start),view);
  const blend=ramp(start,152.16,t);
  return [lerp(a,x,blend),lerp(b,y,blend)];
}

export const pickSpin=(t:number)=>t-149.23+(t-handoff.at)*1.34;

export function pickFace(c:Ctx,x:number,y:number,angle:number,size:number,color:string,flash:number){
  const glow=c.createRadialGradient(x,y,0,x,y,size*1.83);
  glow.addColorStop(0,'#ffffeb');glow.addColorStop(.29,color+'a3');glow.addColorStop(1,color+'00');
  c.fillStyle=glow;c.fillRect(x-2*size,y-2*size,4*size,4*size);
  diamond(c,x,y,size*1.46,angle,'#10101dd4');diamond(c,x,y,size*1.29,angle,'#fffef1');
  diamond(c,x,y,size*.8,angle,'#131321');diamond(c,x,y,size*(.29+.24*flash),angle,color);
}

export function starFlight(c:Ctx,t:number,flat?:(time:number)=>Point){
  const note=touches.filter(n=>t>=n.at).at(-1);
  const last=note??handoff,accent=note?.accent??true;
  const age=Math.max(0,t-last.at),flash=last.power*Math.exp(-(accent?17:27)*age);
  const lane=age<.095||!accent?last.lane:Math.max(0,last.lane-1);
  const color=six[note?lane:5];
  c.save();
  const tail:Point[]=[];
  for(let i=0;i<=17;i++)tail.push(pickPosition(t-i*.0075,flat));
  const [x,y]=tail[0];
  c.lineCap='round';
  for(let j=tail.length-1;j>0;j--){
    const f=1-j/tail.length;
    c.beginPath();c.moveTo(...tail[j]);c.lineTo(...tail[j-1]);
    c.lineWidth=31*f;c.strokeStyle=color+'91';c.stroke();
    c.lineWidth=11*f;c.strokeStyle='#fff8d9c9';c.stroke();
    if(j%4===0)diamond(c,...tail[j],24*f,t,'#fff4d38e');
  }
  if(note&&age<(accent?.30:.15)){
    // Leave sparks at the impact while the pick rebounds.
    const [ox,oy]=pickPosition(last.at);
    c.globalAlpha=last.power*(1-ramp(.017,accent?.30:.15,age));
    const reach=(1-(1-age/.30)**2)*(accent?1:.66);
    c.strokeStyle='#fff7da';c.lineWidth=5*(1-reach)+1;
    c.beginPath();c.ellipse(ox,oy,36+175*reach,17+118*reach,-.35,0,tau);c.stroke();
    for(let j=0;j<(accent?32:11);j++){
      const a=hash2(j,last.lane)*tau,d=reach*(68+248*hash2(j,7));
      const ink=j%3?six[last.lane]:'#fff8e2';
      diamond(c,ox+cos(a)*d,oy+sin(a)*d,3+9*hash2(j,4),a,ink,1.1+3.9*(1-reach));
    }
    c.globalAlpha=1;
  }
  const size=57+(accent?49:31)*flash+14*ramp(157.14,release,t);
  pickFace(c,x,y,pickSpin(t),size,color,flash);
  c.restore();
}
