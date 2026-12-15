import type { Ctx } from '../draw';
import { diamond } from '../starFlight';
import { six, tau } from '../spectrum';
import { clamp, hash2, lerp, smooth, W, H } from '../util';
import { ramp } from '../sugar/design';
import { flightAngle } from './path';

// Measured attacks in the reprise, quantised once to the delivery frame.
// A downstroke and two returns, with a smaller contact on the ghost notes.
const phrase=[
  [149.237,0,1],[149.434,1,.84],[149.622,2,.81],[149.814,3,1],
  [150.012,4,.92],[150.202,5,.97],[150.392,4,1],[150.589,3,.84],
  [150.777,2,.95],[150.974,1,.64],[151.181,0,.49],[151.358,1,.94],
  [151.55,2,1],[151.741,3,.82],[151.948,2,.72],
].map(([t,lane,power])=>({at:Math.round(t*30)/30,lane,power}));
const xAt=(t:number)=>887+199*Math.sin((t-149.54)*2.98)+99*Math.sin(t*5.6);
type Point=[number,number];
type Landing=(a:number,i:number)=>Point;

// Unroll a turn of the torus into the pick's coordinate system. The string
// travels left under the pick, so the two fronts have different ground speeds.
const radius=1320/.96, drift=540, speed=2050;
const contacts=phrase.filter(n=>n.at>=151).map(n=>({...n,angle:(xAt(n.at)-960)/radius}));
export const handoff=contacts.at(-1)!;
// Guitar stem, song seconds. An accent releases a colour. The smaller notes
// flex the next live strand, including the descent and turn at 155.4–156.95.
// A longer arc spans the sustained chord and the pull-out to the red rim.
const leadNotes=[
  [152.326,.51],[152.524,1],[152.708,.59],[152.904,.72],[153.087,.43],
  [153.293,.79],[153.485,.67],[153.669,.46],[153.876,1],
  [154.424,.44],[155.018,.54],[155.216,.75],[155.397,1],
  [155.589,.77],[155.796,1],[155.987,.53],[156.183,.46],[156.364,.66],
  [156.556,1],[156.747,.86],[156.944,.76],[157.141,.48],[157.314,.58],
  [157.705,.42],[158.482,1],
];
function score(){
  let lane=5;
  return leadNotes.map(([time,power],i)=>{
    const at=Math.round(time*30)/30,accent=power===1;
    // Lead the climbing camera out of the near bend, clear of the bottom edge.
    const lead=.203+.032*Math.sin(i*1.87)+.027*Math.cos(i*.59)+.31*ramp(157.3,157.7,at);
    const angle=i===leadNotes.length-1?tau:flightAngle(at)+lead;
    const note={at,angle,lane,power,accent};
    if(accent)lane--;
    return note;
  });
}
export const touches=score();
export const strikes=touches.filter(n=>n.accent);
export const release=strikes.at(-1)!.at;
const strokes=Array.from({length:6},(_,i)=>touches.filter(n=>n.lane===i));
const displacement=(lag:number)=>Math.sin(29*lag)*Math.exp(-5.2*lag);
export function waveAt(a:number,lane:number,t:number){
  let y=0,radial=0,crest=0;
  if(t<154.95)for(const n of contacts){
    const age=t-n.at,dist=Math.abs(n.lane-lane);
    if(age<0||age>3.1)continue;
    // Sum both paths when the counter-propagating pulses meet on the far side.
    const u=(a-n.angle+age*drift/radius)/tau;
    const x=(u-Math.floor(u))*tau*radius;
    const power=n.power*(dist===0?1:.52*Math.exp(-.38*(dist-1)))*Math.exp(-.43*age);
    for(const travel of [x,tau*radius-x]){
      const lag=age-travel/speed-.032*dist;
      if(lag<=0||lag>.99)continue;
      const d=power*displacement(lag);
      y-=d;radial+=power*Math.sin(17*lag)*Math.exp(-4.7*lag);
      crest=Math.max(crest,power*Math.exp(-((lag-.056)**2)*135));
    }
  }
  const decay=1-ramp(154.23,154.95,t);
  y=1.03*Math.tanh(1.45*y)*decay;radial=.63*Math.tanh(radial*1.5)*decay;crest*=decay;
  // Load the string under the pick, then propagate a damped recoil to
  // both sides. The neighbouring strings receive no loss of pigment.
  let cut=0;
  for(const hit of strokes[lane]){
    const age=t-hit.at;
    if(age<-.14)break;
    if(!hit.accent&&age>.51)continue;
    const d=Math.abs(a-hit.angle)%tau,distance=Math.min(d,tau-d);
    if(hit.accent)cut=ramp(.008,.113,age-distance*.082);
    const lag=age-distance/2.53,pre=hit.accent?.115:.067;
    if(lag<=-pre||lag>=.51)continue;
    const strength=hit.power*Math.exp(-distance*1.36)*(1-ramp(.26,.51,lag));
    const recoil=lag<=0?ramp(-pre,0,lag):Math.cos(36*lag)*Math.exp(-10*lag);
    y-=(hit.accent?.31:.21)*recoil*strength;
    radial+=(lane%2?1:-1)*.16*recoil*strength;
    crest=Math.max(crest,strength*Math.exp(-((lag-.016)**2)*370));
  }
  return {y,x:radial,crest,cut};
}

export function dryPluck(c:Ctx,t:number,landing?:Landing){
  const age=t-149.23,draw=ramp(151.24,151.99,t),open=ramp(151.63,152.07,t);
  const hits=phrase.filter(h=>t+1e-6>=h.at&&t-h.at<1.1);
  const now=hits.at(-1),strike=now?now.power*Math.exp(-17*(t-now.at)):0;
  const follow=.85*Math.cos((t-149.23)*Math.PI/.97)*(1-draw);
  const lanePoint=(x:number,i:number):Point=>{
    const d=x-960,u=d/1320;
    let y=540+follow*205+(i-2.5)*(132-29*draw)+d*.14*Math.cos(age*2.67);
    y+=67*Math.sin(d*.0036+age*3.8+i*.23)+37*Math.cos(age*4+i*.52);
    for(const hit of hits){
      if(i!==hit.lane)continue;
      const a=t-hit.at,lag=a-Math.abs(x-xAt(hit.at)+drift*a)/speed;
      if(lag>0)y+=hit.power*123*displacement(lag)*Math.exp(-.7*a);
    }
    if(!landing)return [x,y];
    const q=Math.abs(u)<.54?u:Math.sign(u)*(.54+.23*Math.tanh((Math.abs(u)-.54)/.23));
    const [px,py]=landing(q*1320/radius,i);
    // Pull from the pick outwards. Keep the loose ends off-screen until
    // the real 3D strands take over, including during the first camera bank.
    const grip=ramp(151.24+.16*Math.abs(q)+.017*i,151.96+.09*Math.abs(q),t);
    return [lerp(x,px+(u-q)*1450,grip),lerp(y,py,grip)];
  };
  const pick=(time:number):Point=>{
    let j=0;
    while(j+1<phrase.length&&time>=phrase[j+1].at)j++;
    const hit=phrase[j],next=phrase[j+1]??hit;
    const u=next===hit?0:clamp((time-hit.at)/(next.at-hit.at));
    const x=xAt(time)-(t-time)*680;
    const a=lanePoint(x,hit.lane),b=lanePoint(x,next.lane);
    const arc=(j%2?-1:1)*47*Math.sin(Math.PI*u)*(1-draw);
    return [lerp(a[0],b[0],smooth(u)),lerp(a[1],b[1],smooth(u))+arc];
  };
  c.save();c.lineJoin=c.lineCap='round';
  // The gap opens along the vibrating waist of the strings. Its two edges
  // travel out from the last contact, exposing the chamber between them.
  if(open<1){
    c.save();
    if(open>0){
      c.beginPath();c.rect(0,0,W,H);
      for(const sign of [-1,1])for(let k=0;k<=120;k++){
        const x=sign<0?k*16:W-k*16;
        const center=(lanePoint(x,2)[1]+lanePoint(x,3)[1])*.5;
        const m=smooth((open-.26*Math.abs((x-960)/960))/.74);
        const y=center+sign*m*(903+43*Math.sin(.008*x-t*12));
        if(k===0&&sign<0)c.moveTo(x,y);else c.lineTo(x,y);
      }
      c.closePath();c.clip('evenodd');
    }
    const sky=c.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,'#080913');sky.addColorStop(1,'#292333');c.fillStyle=sky;c.fillRect(0,0,W,H);
    for(let i=0;i<158;i++){
      const z=hash2(i,91),x=((hash2(i,44)*2260-(age+1)*(.04+z*z)*432)%2260+2260)%2260-170;
      diamond(c,x,hash2(i,21)*H,1+z*z*(i%7?3:10),.12,'#fffae794',1+draw*2);
    }
    c.restore();
  }
  const fade=1-ramp(151.89,152.07,t);
  const rim=ramp(151.8,152.045,t);
  const dye=(color:string)=>{
    if(!rim)return color;
    const g=c.createLinearGradient(0,0,W,0),edge=Math.round(255*(1-rim)).toString(16).padStart(2,'0');
    g.addColorStop(0,color+edge);g.addColorStop(.29,color+edge);g.addColorStop(.46,color);
    g.addColorStop(.54,color);g.addColorStop(.71,color+edge);g.addColorStop(1,color+edge);return g;
  };
  for(let i=5;i>=0;i--){
    const path=new Path2D(),last=hits.filter(h=>h.lane===i).at(-1);
    const pulse=last?last.power*Math.exp(-9*(t-last.at)):0;
    for(let j=0;j<=240;j++)path.lineTo(...lanePoint(-840+15*j,i));
    const width=9+1.2*i+pulse*18+draw*(i<3?21:2);
    c.save();c.globalAlpha=fade*.17;c.strokeStyle=dye(six[i]);c.lineWidth=width+23+25*pulse;c.stroke(path);
    c.globalAlpha=fade;c.strokeStyle=dye('#bdc4d2');c.lineWidth=width;c.stroke(path);
    c.strokeStyle=dye(six[i]);c.lineWidth=width*(.44+.49*draw);c.stroke(path);
    c.translate(0,-width*.23);c.strokeStyle=dye('#fff9e4');c.lineWidth=2.6+2*draw;
    c.setLineDash([16,12,116,272+i*27]);c.lineDashOffset=-age*(851+i*68)-draw*480;c.stroke(path);
    c.restore();
  }
  for(const hit of hits){
    const a=Math.max(0,t-hit.at);
    if(a>.51)continue;
    const [x,y]=lanePoint(xAt(hit.at)-drift*a,hit.lane);
    c.globalAlpha=fade*(1-a/.51)*hit.power;
    for(let k=0;k<19;k++){
      const v=hash2(k,hit.lane)*tau,r=a*(120+hash2(k,76)*600);
      diamond(c,x+Math.cos(v)*r,y+Math.sin(v)*r+a*a*219,k%5?5:14,v+a*3,k%2?six[hit.lane]:'#fff');
    }
  }
  if(t>=handoff.at-1e-6){c.restore();return pick}
  c.globalAlpha=fade;
  for(let j=16;j>0;j--)diamond(c,...pick(t-j*.006),(17-j)*2.7,t,'#fff1cf54');
  const [x,y]=pick(t),size=46+39*strike+12*draw;
  diamond(c,x,y,size*1.29,age,'#fff');diamond(c,x,y,size*.8,age,'#131321');
  diamond(c,x,y,size*(.22+strike*.36),age,now?six[now.lane]:'#fff');c.restore();
}
