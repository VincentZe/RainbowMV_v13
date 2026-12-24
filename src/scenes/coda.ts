import { compute } from '../compute';
import { cloudsdale, cityHorizon } from './cloudsdale';
import { cityBank, star } from './storybook';
import { workspace } from './workspace';
import type { Ctx } from '../draw';
import { W,H,hash2 } from '../util';
import { ramp } from '../sugar/design';
import { six } from '../spectrum';

// Reverse the scan at 72s. At the front elevation the two pediments have
// the same span and the compass sits at the same point on both drawings.
function unmask(c:Ctx,t:number){
  const u=ramp(219.66,221.36,t),edge=new Path2D();
  for(let x=-10;x<=1930;x+=10){
    const y=-342+1460*u+Math.abs(x-960)*.28+19*Math.sin(x*.017-t*5)+8*Math.sin(x*.046+t*5);
    edge.lineTo(x,y);
  }
  c.save();
  const dye=c.createLinearGradient(320,0,1600,0);
  six.forEach((color,i)=>dye.addColorStop(i/5,color));
  c.lineWidth=17;c.strokeStyle='#fff6df';c.stroke(edge);
  c.lineWidth=7;c.strokeStyle=dye;c.stroke(edge);c.restore();
  edge.lineTo(1930,-10);edge.lineTo(-10,-10);edge.closePath();c.clip(edge);
}

// Closer layers move faster as the camera descends through the cloud sea.
// Their underside clears the character field from bottom to top.
function throughCloud(c:Ctx,t:number){
  const fall=ramp(221.41,224.93,t),travel=2390+(t-220)*56;
  if(t<223.999){
    c.save();c.translate(0,-1370*fall);
    cityHorizon(c,t,travel,1);
    cloudsdale(c,960,705+5*Math.cos(t*1.91),.886+.061*ramp(221.35,223.3,t),t);
    cityBank(c,t,t-64.686,travel);c.restore();
  }else workspace(c,t);
  // Start covering the lower edge before the sky plate scrolls out.
  for(let layer=0;layer<4;layer++){
    const at=221.48+.21*layer;
    const lift=ramp(at,224.81+.23*layer,t);
    const y=1100+layer*154-((layer+1)*154+1610)*lift;
    const underside=164+1800*(1-ramp(223.86,225.01,t));
    if(y>1470||y+underside< -250)continue;
    c.save();c.translate(0,y);
    const curve=new Path2D();
    for(let i=-1;i<11;i++){
      const x=i*215+35*Math.sin(i+layer+t*.65);
      const v=60*Math.sin(i*2.74+layer)+61*hash2(i,layer)-.000138*(x-960)**2;
      const r=142+hash2(i,layer+64)*99;
      curve.moveTo(x+r,v);curve.ellipse(x,v,r,r*.87,0,0,Math.PI*2);
      const bottom=underside+47*Math.sin(i*2.7+t+layer);
      curve.moveTo(x+r,bottom);curve.ellipse(x,bottom,r,r*.75,0,0,Math.PI*2);
    }
    // The banks have a finite bottom once the lens is underneath them.
    curve.rect(-20,-4,W+40,underside+4);
    const mist=c.createLinearGradient(0,-250,0,336);
    mist.addColorStop(0,['#fff8ea','#fcedf1','#faf6ff','#f5faff'][layer]);
    mist.addColorStop(.48,['#ffe8db','#eee2ff','#e7eeff','#fff'][layer]);
    mist.addColorStop(1,'#fff');
    c.fillStyle=mist;c.fill(curve);
    c.restore();
  }
  if(t>221.69&&t<224.6){
    c.save();c.globalAlpha=ramp(221.69,222.24,t)*(1-ramp(223.1,224.41,t));
    for(let j=0;j<27;j++){
      const x=hash2(j,56)*W,y=1230+hash2(j,72)*1210-2360*fall;
      star(c,x,y,4+hash2(j,35)*15,six[j%6]+'80',.14*Math.sin(t+j));
    }
    c.restore();
  }
}
export function coda(c:Ctx,t:number){
  if(t<221.36)compute(c,t);
  if(t<219.66)return;
  c.save();if(t<221.36)unmask(c,t);
  throughCloud(c,t);c.restore();
}
