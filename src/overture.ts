import { type Ctx } from './draw';
import { diamond, fly, impact } from './starFlight';
import { machinery } from './machineType';
import { musicBox } from './scenes/strings';
import { six, tau } from './spectrum';
import { ease, hash2, smooth, W, H } from './util';

export const throughBearing=17.7941;
export const assemblyStart=15.479;

// Each coloured exposure lags the flying type by a different shutter interval.
function rainbow(c:Ctx,t:number) {
  const chars='RAINBOW', width=[242,233,113,226,210,239,298];
  const x0=-width.reduce((n,v)=>n+v,0)/2-30;
  c.save();c.font='256px "Cooper Black", "Arial Black", serif';c.textAlign='left';c.textBaseline='alphabetic';
  c.lineJoin='round';
  for(let layer=6;layer>=0;layer--) {
    let x=x0;
    for(let i=0;i<7;i++) {
      const letter=chars[i], glyph=c.measureText(letter), w=width[i], dx=x+w/2;
      x+=w+10;
      const a=t-impact-.021*Math.abs(i-3)-.024*layer;
      if(a<=0) continue;
      const spring=ease.outBack(a/.416), lift=smooth((a-.237)/.39);
      const angle=dx*.000183, wave=Math.sin(t*5.1+i*.85-layer*.34);
      const h=273+11*wave+Math.abs(dx)*.035;
      const y=485+dx*dx*.000097+wave*8-245*lift+layer*12;
      c.save();c.translate(960+dx*spring-layer*5,540+(y-540)*spring);
      c.rotate(angle+(1-spring)*(i-3)*.29); c.transform(1,0,-.085,1,0,0);
      c.scale(w*spring/(glyph.actualBoundingBoxLeft+glyph.actualBoundingBoxRight),h*spring/(glyph.actualBoundingBoxAscent+glyph.actualBoundingBoxDescent));
      const tx=(glyph.actualBoundingBoxLeft-glyph.actualBoundingBoxRight)*.5, ty=(glyph.actualBoundingBoxAscent-glyph.actualBoundingBoxDescent)*.5;
      if(layer) {
        c.fillStyle=six[layer-1];c.strokeStyle=six[layer-1];c.lineWidth=15;
        c.strokeText(letter,tx,ty);c.fillText(letter,tx,ty);
      } else {
        c.strokeStyle='#251436';c.lineWidth=15;c.strokeText(letter,tx,ty);
        const glaze=c.createLinearGradient(0,-88,0,87);
        glaze.addColorStop(0,'#ffffff');glaze.addColorStop(.35,'#fff8c8');glaze.addColorStop(.7,'#ffe4a4');
        glaze.addColorStop(1,[...six,'#ef76da'][i]);
        c.strokeStyle='#fffbed';c.lineWidth=5;c.strokeText(letter,tx,ty);
        c.fillStyle=glaze;c.fillText(letter,tx,ty);
      }
      c.restore();
    }
  }
  c.restore();
}

function debris(c:Ctx,t:number) {
  const a=t-impact;
  c.save(); c.translate(960,540);
  for(let i=0;i<248;i++) {
    const az=hash2(i,2)*tau, length=hash2(i,51), speed=hash2(i,811);
    const far=(1-Math.exp(-a*(1.84+3*speed)))*(320+991*length)+a*speed*193;
    c.save();c.rotate(az);c.translate(far,0);
    c.globalAlpha=.95-smooth((a-.25)/1.2)*.74;
    const col=i%3?six[i%6]:'#fff5c0';
    if(i%3===0) diamond(c,0,0,3+speed*15,az+a,col);
    else {
      const width=2+speed*9, tail=3+Math.exp(-a*3.6)*(40+length*377);
      c.fillStyle=col;c.beginPath();c.moveTo(-tail,0);c.lineTo(0,-width*.52);c.lineTo(11,0);c.lineTo(0,width*.52);c.fill();
    }
    c.restore();
  }
  c.restore();
}

function sparks(c:Ctx,t:number) {
  c.save();c.globalCompositeOperation='lighter';
  for(let i=0;i<142;i++) {
    const a=t-(i%2?15.936:16.221)-hash2(i,77)*.065;
    if(a<0||a>.54)continue;
    const side=i%3===0?1:-1, v=hash2(i,50)*1080, vx=side*(125+v), vy=hash2(i,93)*1340-835;
    const x=265+(i%7)*228+vx*a,y=790+vy*a+454*a*a;
    c.globalAlpha=1-smooth(a/.54);c.lineWidth=1+3*hash2(i,128);c.strokeStyle=i%4?'#ff832b':'#ffe282';
    c.beginPath();c.moveTo(x,y);c.lineTo(x-.028*vx,y-.028*(vy+908*a));c.stroke();
  }
  for(let i=0;i<12;i++) {
    const a=t-15.655-.14*i;
    if(a<0 || a>.28) continue;
    const x=205+i*137,y=188+hash2(i,32)*204+237*(1-smooth((t-15.63)/.39));
    const r=Math.sin(Math.PI*a/.28)*59;
    diamond(c,x,y,r,a*3.6,'#fff3b5');diamond(c,x,y,r*.42,a*3.6+.79,'#f5ffed');
  }
  c.restore();
}

export function overture(c:Ctx,t:number) {
  if(t<impact) {fly(c,t);return;}
  const a=t-impact, u=smooth((t-17.04)/(throughBearing-17.04));
  const push=(1-Math.exp(-4.11*u))/(1-Math.exp(-4.11));
  const zoom=1/(1-.984*push);
  const sky=c.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,'#0b0b23'); sky.addColorStop(.39,'#251939');sky.addColorStop(.65,'#101827');sky.addColorStop(1,'#050811');
  c.fillStyle=sky;c.fillRect(0,0,W,H);
  c.save();c.translate(960,540);c.scale(zoom,zoom);c.translate(-960-244*push,-540-201*push);
  debris(c,t);if(zoom<4) rainbow(c,t); c.restore();
  if(t>=assemblyStart) {
    const machine=machinery(), port=machine.draw(t,push);
    if(t>17.04) {
      c.save();c.beginPath();c.arc(port.x,port.y,port.r,0,tau);c.clip();
      c.globalAlpha=smooth((t-17.04)/.3);musicBox(c,t);c.restore();
    }
    c.drawImage(machine.gl.domElement,0,0);
  }
  if(t<17.04)sparks(c,t);
  const flash=1-smooth(a/.17);
  if(flash>0) {
    c.save();c.globalAlpha=flash;c.fillStyle='#fff3d2';c.fillRect(0,0,W,H);c.restore();
  }
}
