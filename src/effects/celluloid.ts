import { Ctx, FONT_DISPLAY, FONT_MONO, font } from '../draw';
import { tile, type } from '../spectrum';
import { W, hash2, mixHex, rgba } from '../util';

const ink = '#080f1b', bone = '#ffe7ba';
const tau = 2 * Math.PI;
const stock = ['#48e4eb', '#ff537d', '#ffda46'];

export function print(c: Ctx, s: string, x: number, y: number, h: number, color: string, width = W, mono = false) {
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color;
  font(c, h, mono ? 600 : 900, mono ? FONT_MONO : FONT_DISPLAY, mono ? 'normal' : 'condensed');
  c.fillText(s, x, y, width);
}

export function pool(c: Ctx, x: number, y: number, r: number, color: string, strength: number) {
  const g = c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0, rgba(color, strength)); g.addColorStop(1, rgba(color,0));
  c.fillStyle = g; c.fillRect(x-r,y-r,r*2,r*2);
}

export function mote(c: Ctx, t: number, light: string, count: number) {
  c.save(); c.fillStyle = light;
  for (let i=0; i<count; i++) {
    const r = 1 + hash2(i, 110)*3;
    const x = (hash2(i, 212)*2200 + t*r*7) % 2200 - 140;
    const y = (hash2(i, 35)*1300 + t*r*10) % 1300 - 110;
    c.globalAlpha = 0.16 + 0.26 * (1 + Math.sin(t*1.8+i)); c.fillRect(x,y,r,r);
  }
  c.restore();
}

function disc(c: Ctx, r: number, color: string, x=0, y=0) {
  c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle=color; c.fill();
}

export function reel(c: Ctx, x: number, y: number, r: number, angle: number, accent = bone) {
  c.save(); c.translate(x,y); c.scale(r/280,r/280);
  disc(c,284,'#070d16',10,14); disc(c,281,accent); disc(c,276,'#263547');
  const face=c.createLinearGradient(-205,-208,201,223);
  face.addColorStop(0,'#b3bec7'); face.addColorStop(0.38,'#384d59'); face.addColorStop(0.39,'#384351'); face.addColorStop(1,'#131924');
  c.fillStyle=face; c.beginPath(); c.arc(0,0,265,0,tau); c.fill();
  c.rotate(angle);
  for (let j=0;j<6;j++) {
    c.rotate(tau/6); disc(c,78,accent,0,-166); disc(c,75,'#060c17',0,-169);
    c.save(); c.beginPath(); c.arc(0,-169,75,0,tau); c.clip();
    for(let i=0;i<14;i++) {
      c.beginPath(); c.arc(0,0,93+i*10,0,tau); c.lineWidth=3; c.strokeStyle='#172537'; c.stroke();
    }
    c.restore();
    disc(c,7,'#0a1622',74,-122); disc(c,3,'#d3d7cd',74,-125);
    c.fillStyle=accent; c.fillRect(-2,-275,4,16);
  }
  disc(c,74,ink); disc(c,55,accent); disc(c,37,'#253343'); disc(c,22,ink);
  c.fillStyle=accent; c.fillRect(-7,-9,14,18); c.restore();
}

// Film pitch is fixed in local space. A new exposure enters on each pull-down.
export function strip(c: Ctx,t: number,travel: number,scale: number,negative=false) {
  c.save(); c.scale(scale,scale);
  const pitch=622, start=Math.floor(travel/pitch);
  c.fillStyle='#050c15'; c.fillRect(-5000,-251,10000,502);
  c.fillStyle='#e8c698'; c.fillRect(-5000,-250,10000,3); c.fillRect(-5000,247,10000,3);
  const n=Math.ceil(2210/(pitch*scale));
  for(let j=-n;j<=n+1;j++) {
    const id=start+j, x=id*pitch-travel, tint=stock[((id%3)+3)%3];
    if(Math.abs(x)*scale>2060+310*scale) continue;
    c.save(); c.translate(x,0);
    for (let i=0;i<10;i++) {
      c.fillStyle=negative?tint:bone;
      for(const y of [-219,219]) { c.beginPath(); c.roundRect(-302+i*62.2,y-14,42,28,4); c.fill(); }
    }
    c.beginPath(); c.rect(-296,-183,592,366); c.clip();
    c.fillStyle=negative?'#16223a':mixHex('#ffedd2',tint,0.31); c.fillRect(-296,-183,592,366);
    if(negative) {
      c.strokeStyle=tint; c.lineWidth=2; c.strokeRect(-286,-173,572,346);
      tile(c,-139,0,238,id+31,t*0.9,'#16223a');
      type(c,String((id%99+99)%99).padStart(2,'0'),134,0,212,224,tint);
    } else {
      type(c,['R','A','I','N','B','O','W'][(id%7+7)%7],0,0,253,277,ink);
      for(const side of [-1,1]) tile(c,side*226,0,117,31+id,t*1.2,bone);
    }
    c.restore();
  }
  c.restore();
}
