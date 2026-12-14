import type { Ctx } from './draw';
import { comet, diamond } from './starFlight';
import { bank, candy, sky, star } from './storybook';
import { six, tau } from './spectrum';
import { W, H, clamp, ease, hash2, lerp, smooth } from './util';
import { popUp } from './popUp';
import { archPoint, bookStart, bridgeX, bridgeY, snap, strand } from './elasticRainbow';

// Guitar attacks in the mix (seconds, string, strength), including the
// upstroke. Contact, displaced string, spark and width accent share a frame.
const guitar = [
  [18.158,0,1], [18.346,1,.61], [18.542,2,.93], [18.916,3,1],
  [19.122,4,.78], [19.302,5,1], [19.514,4,.69], [19.696,3,.90],
  [20.076,2,1], [20.660,3,.72], [21.042,4,1], [21.230,5,.86], [21.420,4,.77],
].map(([onset,lane,force])=>({at:Math.round(onset*30)/30,lane,force}));
export const firstPick=guitar[0].at;
const slideStart=20.315, slideEnd=guitar[9].at;
const lastPick=six.map((_,i)=>guitar.filter(note=>note.lane===i).at(-1));
const dryNotes = [18.38, 18.96, 19.54, 19.96, 20.60, 21.08];
const dry = dryNotes.map((at,lane)=>({at,lane,force:1}));

function fret(time:number, empty:boolean) {
  const score=empty?dry:guitar;
  if(time<score[0].at)return 0;
  for(let j=1;j<score.length;j++) {
    const prev=score[j-1], next=score[j];
    if(time>next.at)continue;
    // Hold the note at 20.08 until the audible downward slide begins.
    const start=!empty&&next.at===slideEnd?slideStart:prev.at;
    const f=clamp((time-start)/(next.at-start));
    return lerp(prev.lane,next.lane,empty?smooth(f):lerp(f,smooth(f),.36));
  }
  return score[score.length-1].lane;
}

function pickX(time:number) { return 805+206*Math.sin((time-18.38)*3.7); }

// The outgoing waves trace outlines of the sweets, hills and towers.
const shapes = [
  'M0 118V16 C-127 40 -137 -164 2 -163 C121 -162 121 11 3 5 C-84 -1 -84 -120 0 -120 C64 -120 63 -38 0 -38 C-30 -38 -30 -83 2 -83',
  'M-122 58L-48 -72H45L122 58Z M-83 -10Q-61 35 -36 -10Q-7 35 20 -10Q48 35 74 -10 M0 -72V-130L66 -110L0 -98',
  'M-130 58Q-118 -4 -81 -5Q-58 -126 0 -126Q66 -126 80 -12Q122 -1 130 58Z M-57 -72Q-40 -45 -18 -74Q8 -45 32 -74Q53 -46 64 -69',
  'M-109 57V-41L-67 -96L-31 -41V-106L0 -166L33 -106V-41L68 -96L109 -41V57H22V21A22 22 0 0 0 -22 21V57Z M0 -166V-205L49 -189L0 -177 M-109 -41H-31 M33 -41H109 M-31 -106H33',
  'M-120 22Q-165 -16 -121 -73Q-95 -110 -55 -84Q-16 -181 63 -118Q84 -103 82 -78Q159 -80 147 -15Q142 30 74 22Z M-68 50L-86 83M0 50L-18 83M68 50L50 83',
  'M0 -150Q6 -37 111 -25Q6 -12 0 105Q-8 -12 -111 -25Q-8 -37 0 -150Z M-81 -132V-83M-105 -108H-57 M83 47V105M54 76H112',
].map(d => new Path2D(d));

function night(c: Ctx, t: number, travel: number, empty=false) {
  const sky = c.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,empty?'#050505':'#100e2d');sky.addColorStop(.6,empty?'#1c1c1c':'#30224f');sky.addColorStop(1,empty?'#343434':'#673453');
  c.fillStyle=sky;c.fillRect(0,0,W,H);
  for(let i=0;i<165;i++) {
    const z=hash2(i,33), x=((hash2(i,87)*2100-travel*(.06+z*z*.49))%2100+2100)%2100-90;
    const y=hash2(i,63)*H+14*Math.sin(i+t*z);
    const r=(.55+.45*Math.sin(t*3+i))*(1+z*z*(i%5?5:18));
    star(c,x,y,r,empty?'#ffffff8f':i%4?'#ffeacbaf':candy[i%6],t*.26+i);
  }
}

// The camera follows the phrase rather than snapping up and down on each pick.
type Landing = { mix:number, point:(u:number,i:number)=>[number,number] };
export function pluck(c: Ctx, t: number, empty = false, landing?:Landing) {
  const score=empty?dry:guitar;
  const open=smooth((t-17.46)/(empty ? .91 : firstPick-17.46));
  const pull=empty?smooth((t-21.23)/.407):smooth((t-21.42)/.46);
  const release=smooth((t-snap)/(bookStart-snap));
  const travel=(t-18.38)*888, drift=lerp(travel,2770,pull);
  const lane=fret(t,empty);
  const follow=empty?lane:(fret(t-.2,false)+2*fret(t-.1,false)+3*lane+2*fret(t+.1,false)+fret(t+.2,false))/9;
  const roll=(.23*Math.cos((t-18.24)*1.9)-.13)*(1-pull);
  const mx=lerp(pickX(t),960,pull);
  const headX=lerp(960,mx,open), pitch=135-49*pull;
  const depth=1.22-.22*pull+.13*Math.cos(t*4)*(1-pull);
  const centre=540-(follow-2.5)*pitch*.71*(1-pull);
  const slide=empty?0:Math.sin(Math.PI*clamp((t-slideStart)/(slideEnd-slideStart)));
  const tension=empty?0:smooth((t-21.60)/.37);
  const hits=score.map(({at,lane,force})=>({lane,force,age:t-at+1e-7,x:pickX(at)-888*(t-at)}));
  const active=six.map((_,i)=>hits.filter(h=>h.lane===i && h.age>=0 && h.age<1.6));
  function point(u:number,i:number):[number,number] {
    const d=(u-.5)*2920, x=960+d, offset=(i-2.5)*pitch;
    let wave=0;
    for(const hit of active[i]) {
      const a=hit.age-Math.abs(x-hit.x)/1550;
      if(a>0) {
        const front=empty?1:smooth(a/.032);
        wave+=front*Math.sin(a*(empty?22:27))*Math.exp(-a*(empty?4.9:6.7)-hit.age*.6)*hit.force*(empty?141:113);
      }
    }
    const bend=75*Math.sin((x+drift)*.0032+i*.36)+41*Math.sin(t*3.1+i*.67);
    const gliss=slide*99*Math.exp(-(((x-headX)/294)**2))*(i===2||i===3?1:.36);
    const echo=empty?0:pull*(40*Math.sin(10*u-5.5*(t-snap)+.11*i)+19*Math.sin(16*u-t*8.7));
    const stretch=tension*125*Math.exp(-((d/478)**2));
    const col=offset*(1-d*.00031*(1-pull))+(wave+bend)*(1-pull)+gliss+echo+stretch;
    const y=centre+col*depth+roll*(x-headX);
    const angle=u*tau*1.53+2.8*(t-17.38)+.039*i;
    const radius=(216+18*i)*(1+.28*u);
    const ix=lerp(960+radius*Math.cos(angle),x,open);
    const iy=lerp(540+radius*Math.sin(angle)+110*(u-.5),y,open);
    if(landing){
      const [px,py]=landing.point(u,i);
      return [lerp(ix,px,landing.mix),lerp(iy,py,landing.mix)];
    }
    if(!release)return [ix,iy];
    const [ax,ay]=archPoint(t,u,i);
    const lag=.105*(u*2-1)**2+i*.009;
    const spring=smooth((t-snap-lag)/(bookStart-snap-.15));
    return [lerp(ix,bridgeX+ax,spring),lerp(iy,bridgeY+ay,spring)];
  }
  const pick=(time:number):[number,number]=>{
    const f=fret(time,empty);
    const i=Math.floor(f),x=lerp(lerp(headX,pickX(time),open),960,pull)-(t-time)*888;
    const u=lerp(.5+(x-960)/2920,.5,release),a=point(u,i),b=point(u,Math.min(i+1,5));
    const arc=empty?Math.sin((f-i)*Math.PI)*(i%2?-143:131)*(1-pull):-92*Math.sin(Math.PI*clamp((time-firstPick+.35)/.35));
    const target=empty&&!landing?540:(point(u,2)[1]+point(u,3)[1])/2;
    return [lerp(a[0],b[0],f-i),lerp(lerp(a[1],b[1],f-i)+arc,target,pull)];
  };
  // Open the four points of the last pick around the projected plasma.
  if(landing){
    c.save();
    const [x,y]=pick(t),r=4080*landing.mix**3;
    c.beginPath();c.rect(0,0,W,H);c.moveTo(x,y-r);
    c.quadraticCurveTo(x+.14*r,y-.14*r,x+r,y);
    c.quadraticCurveTo(x+.14*r,y+.14*r,x,y+r);
    c.quadraticCurveTo(x-.14*r,y+.14*r,x-r,y);
    c.quadraticCurveTo(x-.14*r,y-.14*r,x,y-r);c.closePath();c.clip('evenodd');
  }
  night(c,t,drift,empty);
  if(landing)c.restore();
  c.save();c.lineJoin='round';c.lineCap='round';
  for(const [index,hit] of score.entries()) {
    const i=hit.lane, first=hit.at, a=t-first, age=smooth(a/.45);
    if(a<0)continue;
    // On the return stroke, keep the first drawing rolling offscreen. Only
    // the final impression of each colour takes its place on the page.
    const final=empty||lastPick[i]===hit;
    const side=empty?(i<2?1:-1):(index%2?1:-1);
    const track=empty?pickX(first)-a*888:960-a*1090;
    const x=lerp(track,245+i*286,final?pull:0);
    const y=lerp(540+side*(empty?205+70*age:286+58*age)+roll*(x-headX)*(empty?1:.33),i%2?949:178,final?pull:0);
    if(x< -260)continue;
    c.save();c.globalAlpha*=(1-release)*(final?1:1-pull);c.translate(x,y);c.rotate(roll+.11*Math.sin(t*4+i));
    const size=lerp(.57+(empty ? .88 : .55)*ease.outBack(a/.48),.87,pull);c.scale(size,size);
    c.setLineDash([1430*age,1500]);c.lineWidth=5;c.strokeStyle=empty?'#acacac':candy[i];c.stroke(shapes[i]);
    if(!empty){c.globalAlpha*=.27*age+.72*smooth((t-snap)/.15);c.fillStyle=candy[i];c.fill(shapes[i]);}
    c.restore();
  }
  // Daylight opens under the lifting strings. At bookStart the flat frame
  // and the unrotated page use identical coordinates, colours and wave phase.
  const pageTravel=(t-27.787)*125;
  if(release>0) {
    c.save();c.beginPath();c.moveTo(0,H);
    for(let x=0;x<=W;x+=12) {
      const front=lerp(1420,-540,release)+.00039*(x-bridgeX)**2+47*Math.sin(x*.006-7*release);
      c.lineTo(x,front);
    }
    c.lineTo(W,H);c.clip();sky(c,t,pageTravel);c.restore();
  }
  for(let i=0;i<6;i++) {
    const last=active[i].at(-1);
    const pulse=last?last.force*Math.exp(-last.age*(empty?4.3:10)):0;
    const chord=empty||t<21.61?0:.76*Math.exp(-(t-21.61)*7);
    const bright=Math.max(pulse,chord)*(1-release);
    const width=lerp((7+i*1.6+bright*20)*depth,36,release);
    if(!empty) {
      strand(c,t,i,u=>point(u,i),width,bright,candy[i]);
    } else {
      const path=new Path2D();
      for(let j=0;j<=210;j++)path.lineTo(...point(j/210,i));
      c.strokeStyle='#bfbfbf';c.save();c.globalAlpha*=.15;c.lineWidth=width+15+bright*40;c.stroke(path);c.restore();
      c.lineWidth=width;c.stroke(path);
      c.save();c.translate(0,-width*.32);c.strokeStyle=six[i];c.lineWidth=3.6;c.stroke(path);
      c.translate(0,width*.44);c.lineWidth=3;c.setLineDash([52,22,9,256+i*19]);c.lineDashOffset=-t*(760+i*61);c.stroke(path);c.restore();
    }
  }
  for(const {age,x,lane:i,force} of hits) {
    if(age<0||age>.77)continue;
    const [,y]=point(.5+(x-960)/2920,i);
    const color=empty?'#bfbfbf':six[i];
    c.save();c.globalAlpha*=(1-pull)*force;
    for(let k=0;k<31;k++) {
      const theta=hash2(k,i)*tau,r=age*(180+hash2(k,17)*540);
      diamond(c,x+Math.cos(theta)*r,y+Math.sin(theta)*r+175*age*age,(1-age/.77)*(k%5?6:23),theta+age*3,k%3?color:empty?'#ffffff':'#fff9d6');
    }
    c.restore();
  }
  const contact=empty?0:hits.reduce((v,h)=>Math.max(v,h.age<0?0:h.force*Math.exp(-h.age*16)),0);
  c.save();c.globalAlpha*=1-release;
  for(let j=26;j>0;j--) {
    const [x,y]=pick(t-j*.008);diamond(c,x,y,(27-j)*1.7,t*2,empty?'#ffffff52':'#fff4b752');
  }
  const [x,y]=pick(t);
  const size=(54+(empty?17*Math.sin(lane*Math.PI)**2:33*contact)+42*pull)*(1-release);
  if(empty){
    diamond(c,x,y,size*.7,t+.78,'#aaa');diamond(c,x,y,size*1.42,t,'#fff');
    diamond(c,x,y,size*.92,t,'#181818');
  } else comet(c,x,y,t,size,pull+contact);
  c.restore();
  if(release>0) {
    c.save();c.translate(0,350*(1-smooth((release-.17)/.8)));bank(c,pageTravel,t);c.restore();
  }
  c.restore();
}

const reprise=[149.259,149.64,150.025,150.6,150.799,151.37,151.96];
export function dryPluck(c:Ctx,t:number,landing?:Landing) {
  let i=0;
  while(i+1<reprise.length && t>=reprise[i+1])i++;
  const time=i===6?21.637:lerp(dryNotes[i],dryNotes[i+1]??21.637,(t-reprise[i])/(reprise[i+1]-reprise[i]));
  pluck(c,time,true,landing);
}

export function musicBox(c: Ctx, t: number) {
  if(t<bookStart) pluck(c,t);
  else { night(c,t,2770+(t-snap)*420);popUp(c,t); }
  if(t>=snap&&t<22.32){c.save();c.globalAlpha=.35*(1-smooth((t-snap)/.298));c.fillStyle='#fff9e0';c.fillRect(0,0,W,H);c.restore();}
}
