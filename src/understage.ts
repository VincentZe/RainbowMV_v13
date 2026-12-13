import { Ctx, gear, hazard, vGradient } from './draw';
import { H, W, hash2, lerp, smooth, rgba } from './util';
import { beatPulse, LINES } from './data';
import { land, rhythm, strike } from './rhythm';
import { cloudCity, cloudCutout } from './storybook';
import { mote, pool, print, reel, strip } from './celluloid';
import { casing, tank } from './factoryArt';

const ink='#07111d', steel='#344a5c', flame='#ff6739', ice='#a9ebed';

function towers(c: Ctx, drift: number, near: boolean, t: number) {
  const w=near?126:82;
  for (let i=-15;i<16;i++) {
    const x=i*w+drift, h=110+hash2(i,near?231:93)*(near?371:472);
    if(x>W || x<-w) continue;
    c.fillStyle=near?'#111c30':'#43334b';
    c.fillRect(x,H-h,w+2,h);
    c.fillRect(x+12,H-h-79,17,84); c.fillRect(x+33,H-h-41,8,48);
    c.fillStyle='#ff7952'; c.fillRect(x+13,H-h-86,15,5+beatPulse(t,7)*6);
    c.fillStyle=near?'#c76c57':'#f9a665';
    for(let j=0;j<5;j++) for(let n=0;n<9;n++) {
      if (hash2(i*19+j,n)<0.39) c.fillRect(x+9+w*0.18*j,H-h+23+26*n,w*0.105,7);
    }
  }
}

function pipes(c: Ctx, t: number, sign: number) {
  c.save(); c.scale(sign,1);
  for(let i=0;i<5;i++) {
    const x=557+i*119;
    const path=new Path2D(); path.moveTo(x,-48); path.lineTo(x,291+i*106);
    path.quadraticCurveTo(x,362+i*106,x-72,362+i*106); path.lineTo(166,362+i*106);
    for(const [w,col] of [[67,ink],[58,steel],[38,'#203040'],[7,i%2?ice:flame]] as const) {
      c.lineWidth=w; c.strokeStyle=col; c.stroke(path);
    }
    c.save(); c.strokeStyle='#fff5d0'; c.lineWidth=7; c.setLineDash([36,270]); c.lineDashOffset=-t*358-i*41; c.stroke(path); c.restore();
    c.fillStyle=ink; c.fillRect(x-41,110+i*37,82,43); c.fillStyle=ice; c.fillRect(x-35,119+i*37,70,6);
  }
  for(let i=0;i<7;i++) {
    const x=607+i*104, h=718+hash2(i,34)*450;
    c.strokeStyle=ink; c.lineWidth=11;
    c.beginPath(); c.moveTo(x,555); c.bezierCurveTo(x-106,h,x-20,h+159,x-217,h+194); c.stroke();
    c.fillStyle=steel; c.fillRect(x-220,h+167,28,41);
    c.fillStyle=flame; c.fillRect(x-216,h+189,17,6);
  }
  c.restore();
}

// The city is a painted flat above the sound stage. All the scenery shares
// a single deck at y=0, so we can pull back and dive through it without a cut.
export function backstage(c: Ctx, t: number, hall: (c: Ctx,t: number)=>void) {
  const unveil=smooth((t-75.448)/3.08), swing=smooth((t-78.53)/2.85);
  const descent=smooth((t-80.77)/2.67), arrive=smooth((t-83.12)/2.55);
  const {kick,drive,snare}=rhythm(t), step=drive-strike('kick',75.32).travel;
  const open=0.17*land(t-86.038)+0.16*land(t-86.236)+0.24*land(t-86.597)+0.18*land(t-86.809)+0.25*land(t-86.984);
  const through=0.12*land(t-87.192)+0.14*land(t-87.381)+0.23*land(t-87.577)+0.51*land(t-87.7475,0.145);
  const drift=(Math.sin((t-77.31)*1.21)*173+106)*unveil*(1-arrive);
  const scale=1-0.44*unveil+0.17*swing+0.32*descent+0.27*arrive+1.20*through+0.028*kick*unveil*(1-open);
  const seam=900-523*unveil-151*swing-627*descent-244*arrive;
  const y=lerp(seam,540-762*scale,arrive);
  const day=Math.min(76.2,t);
  if (unveil===0) {cloudCity(c,t);return;}
  c.fillStyle=vGradient(c,[[0,'#654660'],[0.37,'#f78f73'],[0.7,'#cf4a36'],[1,'#0a1b2a']]); c.fillRect(0,0,W,H);
  pool(c,1490-drift*0.25,545,639,'#ffdc91',0.83);
  c.fillStyle='#ffe0ae'; c.beginPath(); c.arc(1490-drift*0.25,545,183,0,Math.PI*2); c.fill();
  towers(c,904+drift*0.24,false,t); towers(c,904+drift*0.5,true,t);
  c.save(); c.translate(960+drift,y); c.rotate(-0.079*Math.sin(unveil*Math.PI)+0.064*swing*(1-arrive)); c.scale(scale,scale);
  for(const side of [-1,1]) {
    c.save(); c.scale(side,1);
    for(let i=0;i<3;i++) {
      const x=917+i*202;
      c.fillStyle=ink; c.fillRect(x,0,106,132+i*87);
      const bottom=371+i*79;
      tank(c,x+52,167+i*87,84,bottom,0.67+0.19*Math.sin(t+i),i===1?'#f45134':'#6bcbe8',t);
      c.fillStyle=ink; c.fillRect(x+46,167+i*87+bottom,14,169);
    }
    c.restore();
    pipes(c,t,side);
  }
  c.fillStyle=ink; c.fillRect(-504,-35,1008,1052);
  for (const side of [-1,1]) {
    const x=636*side;
    const angle=(t*0.19+step*0.34)*side;
    gear(c,x,512,222,26,angle,{fill:ink,stroke:steel,lw:8,hole:0.72});
    reel(c,x,512,197,angle,snare>0.48?ice:flame);
    gear(c,x+side*203,741,75,10,-t*1.4*side,{fill:steel,stroke:ice,lw:3});
    gear(c,side*362,246,118,19,-t*0.85*side,{fill:steel,stroke:'#718ca2',lw:6});
  }
  c.save(); c.translate(0,198); strip(c,t,step*311,0.45,true); c.restore();
  c.fillStyle=ink; c.fillRect(-1430,-28,2860,120);
  hazard(c,-1394,41,2788,35,0,'#feae65','#1a2638');
  c.fillStyle=steel;
  for(let i=-15;i<=15;i++) c.fillRect(i*89,-32,15,87);
  c.fillStyle='#172536'; c.fillRect(-487,333,974,690);
  const signs: [number,number,string][] = [[8,3,'GREAT'],[8,4,'GREAT THINGS'],[8,8,'RESPONSIBILITY'],
    [9,2,'CLOUDSDALE'],[9,4,'WEATHER'],[9,5,'STABILITY'],[10,0,'HOW?'],[10,2,'YOU ASK'],[10,7,'THE TASK'],[11,3,'ANSWER']];
  const sign = signs.reverse().find(([l,w])=>t>=LINES[l].words[w].start-0.055);
  const stamp = sign ? land(t-LINES[sign[0]].words[sign[1]].start,0.06) : 1;
  print(c,sign?.[2] ?? 'THE FACTORY',0,424,Math.max(1,146*stamp),'#f8e3c0',850);
  c.fillStyle=flame; c.fillRect(-427,497,854,9);
  casing(c,-415,512,830,500,34);
  c.save(); c.translate(0,762);
  c.beginPath(); c.rect(-382,-216,764,432); c.clip();
  if(open>0) {
    c.save(); c.scale(764/W,432/H); c.translate(-960,-540); hall(c,t); c.restore();
  }
  for(const side of [-1,1]) {
    c.save(); c.translate(side*open*392,0);
    const left=side<0?-384:0;
    c.fillStyle='#0b1926'; c.fillRect(left,-220,384,440);
    c.fillStyle=steel; c.fillRect(left+14,-208,356,416);
    for(let i=0;i<6;i++) {c.fillStyle='#243748';c.fillRect(left+25,-196+i*65,334,54);}
    const task=t>=LINES[10].words[7].start && t<LINES[11].words[3].start;
    const ask=t>=LINES[10].words[0].start && !task && t<LINES[11].words[3].start;
    const code=task?(side<0?'TA':'SK'):ask?'?':side<0?'1':'3';
    print(c,code,side*187,8,task?253:345,ask?flame:'#cfdee0',317);
    c.fillStyle=flame;c.fillRect(side*6-4,-220,8,440); c.restore();
  }
  c.restore();
  // The poster pulls free from the surrounding sky, exposing its real edges.
  c.save(); c.beginPath(); c.rect(-960,-1100,1920,1100); c.clip(); c.translate(-960,-900); cloudCity(c,day); c.restore();
  c.save(); c.globalAlpha=unveil;
  for(let i=-6;i<=6;i++) cloudCutout(c,i*198,-55+17*Math.cos(i),1.04,'#fff6e6','#deb7ce');
  for(const side of [-1,1]) {
    c.fillStyle=ink; c.fillRect(side*965-13,-1300,26,1300);
    c.fillRect(side*1150-9,-1300,18,1300);
  }
  c.restore(); c.restore();
  if(through<0.95) mote(c,t,'#ffe1a9',58);
  // The lift cables move faster than the distant silhouette.
  for(const side of [-1,1]) {
    const x=960+side*(1260-648*unveil+1020*descent)+drift*1.87;
    c.save(); c.translate(x,540); c.rotate(0.086*side); c.fillStyle=ink; c.fillRect(-16,-800,32,1600);
    for(let j=-4;j<=4;j++) {
      const yy=j*237-((t*158+descent*888)%237);
      c.fillStyle=steel; c.fillRect(-28,yy,56,78); c.fillStyle=flame; c.fillRect(-28,yy+11,56,9);
    }
    c.restore();
  }
  c.fillStyle=rgba('#fff0f4',smooth((t-87.61)/0.1375)*0.33); c.fillRect(0,0,W,H);
}
