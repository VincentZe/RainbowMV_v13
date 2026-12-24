import { type Ctx, meander, vGradient } from '../draw';
import { hash2, smooth } from '../util';
import { rhythm } from '../rhythm';

// Local origin: the lip of the main spillway. The same pieces are printed on
// the pop-up page, separated in depth for the orbit, then seen as one backdrop.
const ink='#463661', shade='#8776b3', ivory='#fff9e5', gold='#ffbf4e';
const marble='#fffdf4', blue='#367baa', clay='#e2796a';
const colours=['#ff557e','#ff9247','#ffdb4a','#4bdfb2','#44bffa','#9875ec'];
const tau=Math.PI*2;
export const crownY=-466;
export const compassY=-379, compassR=38;
export const compassAngle=(t:number)=>t*.29+rhythm(t).turn*Math.PI/12;

// The paper model settles on this same island in the illustrated sky.
export function distantCity(t:number) {
  const pan=smooth((t-29.87)/.65);
  return {x:1562+101*pan-49*Math.sin((t-27.58)*1.28),
    y:659-195*pan+18*Math.sin((t-27.58)*2.1),s:.46-.155*pan};
}

function path(c:Ctx,d:string,fill:string|CanvasGradient|null,line=ink,w=4) {
  const p=new Path2D(d);
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(w){c.strokeStyle=line;c.lineWidth=w;c.stroke(p);}
}

function dot(c:Ctx,x:number,y:number,r:number,fill:string,w=0,line=ink) {
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill();
  if(w){c.strokeStyle=line;c.lineWidth=w;c.stroke();}
}

function flare(c:Ctx,x:number,y:number,r:number,fill:string,w=0) {
  c.save();c.translate(x,y);c.scale(r,r);
  path(c,'M0 -1 Q.11 -.13 .76 0 Q.11 .13 0 1 Q-.11 .13 -.76 0 Q-.11 -.13 0 -1Z',fill,ink,w/r);
  c.restore();
}

// Rolled, asymmetrical edges give the cloud banks a recognisable silhouette
// even when only the underside of a small island is in frame.
function billow(c:Ctx,x:number,y:number,s:number,mirror=1) {
  c.save();c.translate(x,y);c.scale(s*mirror,s);
  const edge='M-169 6 C-192 -23 -151 -48 -126 -29 C-123 -76 -56 -88 -34 -45 C-7 -112 91 -86 86 -33 C132 -61 180 -22 163 11 C153 33 121 38 100 29 C84 62 24 66 4 45 C-26 72 -86 52 -89 34 Q-147 45 -169 6Z';
  c.translate(0,13);path(c,edge,'#a691dc',shade,3);c.translate(0,-13);
  path(c,edge,vGradient(c,[[0,'#fffefa'],[.53,'#fff9e8'],[1,'#cfddff']],-62,53),shade,2.5);
  path(c,'M-128 -30 C-81 -11 -94 -83 -59 -52 M86 -33 C72 2 35 -10 44 -32 C48 -44 64 -39 58 -30 M-89 34 C-46 30 -45 -15 -70 -6 C-83 -2 -75 12 -66 7 M4 45 Q18 36 17 25',null,'#b7bce7',4);
  path(c,'M-105 -46 Q-92 -65 -72 -59 M-16 -51 C-3 -78 47 -78 61 -57',null,'#fff',7);
  c.restore();
}

// Shaft, echinus and abacus use the same local proportions on every portico.
function column(c:Ctx,x:number,y:number,s:number) {
  c.save();c.translate(x,y);c.scale(s,s);
  path(c,'M-16 16 H16 Q20 102 20 174 H-20 Q-20 102 -16 16Z',ivory,ink,3.6);
  path(c,'M8 18 H15 L18 172 H9Z','#c1b4d5',ink,0);
  path(c,'M-14 22 L-17 170 M-3 28 L-4 170',null,'#fff',4);
  path(c,'M-10 31 L-12 169 M0 31 V169 M10 31 L12 169',null,'#d9baa9',2.6);
  path(c,'M-15 17 H16 V38 L-16 28Z','#66517a48',ink,0);
  path(c,'M-24 7 H24 Q23 20 15 21 H-15 Q-23 19 -24 7Z','#ffdf9e',ink,3);
  path(c,'M-27 -1 H27 V9 H-27Z',marble,ink,3.5);
  path(c,'M-16 25 H16',null,ink,2.6);
  c.restore();
}

function grove(c:Ctx,x:number,y:number,h:number) {
  c.save();c.translate(x,y);c.scale(h/150,h/150);
  path(c,'M0 0 V-54',null,ink,7);
  path(c,'M0 -159 C16 -131 29 -66 19 -39 Q0 -13 -19 -39 C-28 -65 -15 -132 0 -159Z','#43bba8',ink,3.6);
  path(c,'M1 -147 Q11 -75 -10 -34 Q30 -16 14 -106Z','#277d8e',ink,0);
  path(c,'M-11 -73 Q-10 -106 -2 -126',null,'#a5efd2',4);
  c.restore();
}

function portico(c:Ctx,x:number,y:number,s:number,col:string,n=4) {
  c.save();c.translate(x,y);c.scale(s,s);
  const r=(n-1)*36+30;
  path(c,`M${-r+14} -182 H${r-14} V-6 H${-r+14}Z`,vGradient(c,[[0,'#665883'],[1,'#ada4df']],-200,-15));
  for(let j=0;j<n;j++)column(c,72*(j-(n-1)*.5),-184,1);
  path(c,`M${-r} -14 H${r} L${r+14} 6 H${-r-14}Z`,ivory);
  path(c,`M${-r} -218 H${r} V-184 H${-r}Z`,ivory);
  path(c,`M${-r} -211 H${r}`,null,gold,9);
  path(c,`M${-r-20} -218 L0 ${-226-r*.35} L${r+20} -218Z`,col,ink,6);
  path(c,`M${-r+39} -226 L0 ${-215-r*.35} L${r-39} -226`,null,ivory,5);
  flare(c,0,-216-r*.16,16,gold,2);c.restore();
}

function skyline(c:Ctx) {
  // Two terraces of the acropolis. The beacon and the lower stoa break symmetry.
  path(c,'M-508 -98 L-299 -152 H318 L493 -188 V-134 Q383 -146 325 -60 H-293 Q-344 -116 -504 -50Z','#bba8d3');
  path(c,'M-493 -99 L-299 -152 H318 L484 -187',null,ink,19);
  path(c,'M-493 -99 L-299 -152 H318 L484 -187',null,ivory,12);
  grove(c,-515,-127,188);grove(c,-561,-109,118);
  portico(c,-395,-145,.58,blue);portico(c,-465,-92,.47,clay,6);
  billow(c,-462,-74,.96,-1);
  grove(c,341,-160,231);grove(c,535,-148,194);grove(c,568,-155,110);
  portico(c,431,-154,.59,clay);
  path(c,'M431 -315 V-398',null,ink,5);
  billow(c,441,-120,.99);
}

// Keep the small, waving pennant separate from the full-width paper skyline.
function pennant(c:Ctx,t:number) {
  const wave=8*Math.sin(t*4);
  path(c,`M431 -398 C458 -417 479 ${-371+wave} 522 ${-394+wave} Q482 -353 431 -368Z`,'#ff6488');
  dot(c,431,-399,6,gold,3);
}

function sanctuary(c:Ctx) {
  path(c,'M-254 -302 H254 V-82 H-254Z',vGradient(c,[[0,'#413665'],[.5,'#6963aa'],[1,'#84c7da']],-291,-97));
  path(c,'M-107 -98 V-267 H107 V-98Z','#382f68',ink,5);
  path(c,'M-92 -91 V-255 H92 V-91',null,'#ffc26b',8);
  for(const side of [-1,1]) {
    c.save();c.scale(side,1);
    path(c,'M114 -270 H242 V-117 H114Z','#e6d4e0',ink,3);
    path(c,'M122 -263 H234 V-122 H122Z','#6a86aa',ink,3);
    path(c,'M136 -264 H176 V-165 L156 -179 L136 -165Z',side<0?'#ef726e':'#299d9e',ink,3);
    flare(c,156,-217,16,'#ffe39b');
    path(c,'M0 -299 H251 V-189 L0 -252Z','#36245955',ink,0);
    c.restore();
  }
}

function peristyle(c:Ctx,t:number,flat=true) {
  // Keep the source on the same depth plane as the lip of the stair.
  const wave=6*Math.sin(3*t);
  for(let i=0;i<6;i++) {
    const x=12*(i-3), next=x+12.8;
    path(c,`M${x} -101 Q${x*.49+wave} -152 ${x*.16} -206 L${next*.16} -206 Q${next*.49+wave} -152 ${next} -101Z`,colours[i],ink,0);
  }
  flare(c,0,-208,22+6*Math.sin(t*4),ivory);
  if(flat)for(let i=0;i<8;i++)column(c,(i-3.5)*78,-282,1);
  // Continuous architrave, gold metopes and blue triglyphs.
  path(c,'M-311 -343 H311 V-281 H-311Z',ivory,ink,4);
  path(c,'M-311 -301 H311 M-312 -328 H312',null,ink,3);
  for(let j=-7;j<=7;j++) {
    c.save();c.translate(39*j,-315);
    path(c,'M-9 -12 H9 V13 H-9Z',blue,ink,2);
    path(c,'M-3 -10 V9 M3 -10 V9',null,'#afe0de',2);
    if(j<7)flare(c,19.5,1,9,gold);
    c.restore();
  }
  path(c,'M-309 -294 H309',null,'#f1b159',6);
  // A shallow stair that widens towards the viewer.
  for(let j=0;j<4;j++) {
    const w=307+16*j,y=-109+15*j;
    path(c,`M${-w} ${y} H${w} v16 H${-w}Z`,j===2?blue:'#eadbef',ink,3.6);
    path(c,`M${-w+2} ${y+3} H${w-2}`,null,ivory,5);
    if(j===2) meander(c,-w+6,w-6,y+5,10,'#fff1b0');
  }
}

function palmette(c:Ctx,x:number,y:number,s:number) {
  c.save();c.translate(x,y);c.scale(s,s);
  for(const a of [-1,1,-.52,.52,0]) {
    c.save();c.rotate(a);
    path(c,'M0 0 Q-14 -15 0 -33 Q14 -15 0 0Z',gold,ink,3);c.restore();
  }
  dot(c,0,-2,6,ivory,2);c.restore();
}

function pediment(c:Ctx,t:number,age:number) {
  const {snare}=rhythm(t);
  path(c,'M-338 -338 L0 -436 L338 -338Z',marble,ink,6);
  path(c,'M-281 -344 L0 -420 L281 -344Z',vGradient(c,[[0,'#333567'],[1,'#4496b6']],-420,-342),ink,3);
  path(c,'M-335 -345 L0 -442 L335 -345',null,ink,12);
  path(c,'M-335 -345 L0 -442 L335 -345',null,gold,6);
  path(c,'M-331 -340 H331 L321 -328 H-321Z',gold,ink,3.5);
  path(c,'M-325 -337 H325',null,ivory,3);
  for(const side of [-1,1]) {
    c.save();c.scale(side,1);palmette(c,308,-354,.73);
    path(c,'M153 -353 Q204 -360 175 -365 C153 -370 160 -349 193 -352 L222 -352',null,'#ffe39b',3);
    path(c,'M26 -391 Q103 -370 153 -359 Q97 -337 23 -359Z',ivory,ink,3);
    path(c,'M32 -380 Q81 -361 134 -358 M31 -369 Q78 -350 107 -354',null,'#cf9358',3.2);
    c.restore();
  }
  c.save();c.translate(0,compassY);dot(c,0,0,compassR,gold,4);dot(c,0,0,31,'#315879',3);
  c.rotate(compassAngle(t));
  for(let j=0;j<8;j++) {
    path(c,'M-6 -3 L0 -28 L6 -3Z',j%2?'#94ebe4':ivory,ink,1.5);
    path(c,'M0 -28 V-3 H6Z',j%2?'#48a8cb':gold,ink,0);c.rotate(Math.PI/4);
  }
  dot(c,0,0,7+snare*3,'#ff6584',2);c.restore();
  const lag=Math.max(0,age-.04);
  c.save();c.translate(0,-442);c.rotate(.19*Math.exp(-lag*4)*Math.sin(17*lag));
  palmette(c,0,0,1.13);c.restore();
  dot(c,0,crownY,14,ivory,3);flare(c,0,crownY,25,gold,3);
}

function spring(c:Ctx) {
  billow(c,0,27,1.25);
  for(const side of [-1,1]) {
    billow(c,357*side,-19,.78,side);billow(c,209*side,26,1.05,-side);
    billow(c,127*side,35,.42,side);
  }
  path(c,'M-72 -109 H72 L96 1 H-96Z',marble,ink,4);
  path(c,'M-47 -109 H47 L65 -42 H-65Z','#4a4c8c',ink,3);
  for(let i=0;i<6;i++) {
    const x=12*(i-3);
    path(c,`M${x} -109 h13 L${x*1.5+18} -42 H${x*1.5}Z`,colours[i],ink,0);
  }
  for(const s of [-1,1]) {
    c.save();c.scale(s,1);path(c,'M45 -110 H66 L87 -49 H61Z',gold);
    path(c,'M51 -40 H100 V-24 H51Z',ivory);
    path(c,'M58 -45 C57 -75 101 -77 101 -46 C101 -20 65 -24 70 -45 C74 -58 90 -54 86 -43',null,ink,10);
    path(c,'M58 -45 C57 -75 101 -77 101 -46 C101 -20 65 -24 70 -45 C74 -58 90 -54 86 -43',null,gold,5);
    c.restore();
  }
}

// Each strand shares a lip. A disturbance takes time to travel down the
// curtain, including on a backwards seek. Specular dashes ride the flow.
function cascade(c:Ctx,t:number,age:number) {
  const {drive}=rhythm(t);
  function edge(i:number,u:number) {
    const lag=Math.max(0,age-.045-.34*u);
    const ripple=u*(29*Math.sin(7*u-t*3.6)+104*Math.exp(-lag*3.4)*Math.sin(lag*15));
    return [ripple+(i-3)*(18+17*u*u),-42+423*u] as const;
  }
  c.save();
  for(let i=0;i<6;i++) {
    c.beginPath();
    for(let j=0;j<=50;j++) c.lineTo(...edge(i,j/50));
    for(let j=50;j>=0;j--) c.lineTo(...edge(i+1.06,j/50));
    c.closePath();c.fillStyle=vGradient(c,[[0,colours[i]],[.66,colours[i]],[1,colours[i]+'00']],-42,381);c.fill();
    c.beginPath();for(let j=0;j<=50;j++) c.lineTo(...edge(i+.23,j/50));
    c.setLineDash([26+i*4,63+5*i,7,36]);c.lineDashOffset=-374*t-24*drive-i*111;
    c.lineWidth=4;c.strokeStyle=vGradient(c,[[0,'#fff9da'],[.6,'#ffffffa8'],[1,'#ffffff00']],-42,381);c.stroke();
  }
  c.restore();
  path(c,'M-55 -42 Q-47 -55 -26 -47 Q-7 -61 14 -48 Q39 -56 55 -42 Q39 -45 37 -32 Q27 -43 18 -39 Q11 -21 3 -39 Q-13 -42 -21 -31 Q-37 -45 -55 -42Z',ivory,ivory,1);
  for(let i=0;i<22;i++) {
    const u=(t*.74+hash2(i,15))%1, side=i%2?1:-1;
    const [x,y]=edge(side<0?0:6,u);
    const r=(4+hash2(i,5)*10)*Math.sin(Math.PI*u);
    flare(c,x+side*(10+hash2(i,13)*87*u),y,r,i%3?ivory:gold);
  }
}

function charms(c:Ctx,t:number,age:number) {
  for(const side of [-1,1]) for(let j=0;j<3;j++) {
    const lag=Math.max(0,age-.082-.028*j), len=[114,151,92][j];
    c.save();c.translate(side*(174+j*86),[61,42,-6][j]);
    c.rotate(.09*Math.sin(t*2.9+j*2+side)+.58*Math.exp(-3.2*lag)*Math.sin(lag*17));
    path(c,`M0 0 V${len}`,null,ink,3);dot(c,0,len-29,6,gold,2.5);
    flare(c,0,len,24-j*3,j===1?'#ff718e':gold,3);
    c.restore();
  }
}

type Plate = {
  x?:number; y:number; z:number; w:number; h:number; fixed?:boolean;
  paint:(c:Ctx,t:number,age:number)=>void;
};
export const crown:Plate={y:-411,z:0,w:700,h:188,paint:pediment};
export const arcade:Plate={y:-193,z:0,w:728,h:320,paint:(c,t)=>peristyle(c,t)};
export const wrapFrieze=(c:Ctx,t:number)=>peristyle(c,t,false);
export const plates:Plate[]=[
  {y:-222,z:-314,w:1300,h:505,paint:skyline,fixed:true},
  {x:476,y:-384,z:-314,w:120,h:80,paint:pennant},
  {y:-185,z:-92,w:540,h:250,paint:sanctuary,fixed:true},
  arcade,
  crown,
  {y:95,z:3,w:818,h:310,paint:charms},
  {y:8,z:6,w:1030,h:256,paint:spring,fixed:true},
  {y:165,z:7,w:700,h:480,paint:cascade},
];

export function cloudsdale(c:Ctx,x:number,y:number,s:number,t:number) {
  c.save();c.translate(x,y);c.scale(s,s);c.lineJoin=c.lineCap='round';
  for(const p of plates)p.paint(c,t,-1);
  c.restore();
}

export function flyingPorch(c:Ctx,side:number) {
  c.save();c.lineCap=c.lineJoin='round';
  grove(c,104*side,-19,142);grove(c,-96*side,-13,86);
  portico(c,-6*side,-39,side>0 ? .54 : .61,side>0?clay:blue,side>0?6:4);
  billow(c,0,0,1,side);c.restore();
}

// Freestanding markers along the approach, in the same order as the temple.
export function beacon(c:Ctx,side:number) {
  c.save();c.scale(side*3.3,3.3);c.lineJoin='round';
  column(c,0,0,1);billow(c,1,186,.49);
  path(c,'M-30 0 H30 L26 -10 H-26Z',ivory,ink,3);
  path(c,'M-22 -10 L0 -37 L22 -10Z',blue,ink,3);
  flare(c,0,-37,17,gold,2);
  path(c,'M-10 12 H10 V97 L0 84 L-10 97Z',side>0?'#ed707b':'#3cb5b4',ink,1.6);
  flare(c,0,46,7,ivory);c.restore();
}

// A single scalloped contour per depth, so the rear clouds never show
// through their neighbours as the whole horizon scrolls behind the city.
function sea(c:Ctx,t:number,travel:number,front:boolean) {
  const y=front?916:796;
  const offset=travel*(front ? .29 : .16);
  c.beginPath();c.moveTo(-offset-320,1140);
  for(let j=-1;j<=12;j++) {
    const x=j*325-offset;
    const h=y+Math.sin(t*.65+j*4)*51+hash2(j,front?55:15)*65;
    c.quadraticCurveTo(x-88,h-81,x,h-48);
    c.bezierCurveTo(x+10,h-177,x+193,h-163,x+198,h-54);
    c.quadraticCurveTo(x+232,h-72,x+247,h-45);
  }
  c.lineTo(2240,1140);c.closePath();
  c.fillStyle=vGradient(c,[[0,front?'#fff2d9':'#fff5eb'],[1,front?'#f9c9c9':'#d8c8f3']],y-142,y+79);
  c.fill();c.lineWidth=6;c.strokeStyle='#fffaf0';c.stroke();
}

// Fade a whole distant island, not the individual strokes that make it up.
let outpost:Ctx;
export function cityHorizon(c:Ctx,t:number,travel:number,reveal:number) {
  c.save();c.lineJoin=c.lineCap='round';
  c.fillStyle=vGradient(c,[[0,'#8878d5'],[.34,'#72c6ee'],[.7,'#ffdfc2'],[1,'#ffb1af']]);
  c.fillRect(0,0,1920,1080);
  for(let i=0;i<49;i++) {
    const x=(2080+hash2(i,57)*2080-.08*travel)%2080-80;
    const y=hash2(i,81)*910;
    flare(c,x,y,4+(1+Math.cos(t*3+i))*(i%3?4:10),ivory);
  }
  c.save();c.globalAlpha=.62*reveal;
  for(let j=0;j<6;j++) {
    const x=1530-90*Math.cos(.0009*travel), y=684+j*16+26*Math.sin(t*.89);
    const route=`M-300 ${y+165} C400 ${y-268} 1130 ${y+312} ${x} ${y-51} S1850 ${y-421} 2200 ${y-294}`;
    path(c,route,null,colours[j],18);
    c.setLineDash([102,180,35,145]);c.lineDashOffset=-340*t+91*j;
    path(c,route,null,'#ffffffb8',3);c.setLineDash([]);
  }
  c.restore();
  sea(c,t,travel,false);
  if(!outpost) {
    const sheet=document.createElement('canvas');sheet.width=380;sheet.height=352;
    outpost=sheet.getContext('2d')!;outpost.translate(190,266);outpost.lineCap=outpost.lineJoin='round';
  }
  // Scattered outposts in atmospheric perspective.
  for(let k=0;k<5;k++) {
    const x=(k*761+3805-travel*.41)%3805-365;
    const y=696+60*Math.sin(k*4+t*.51);
    if(x< -170||x>2090||!reveal)continue;
    outpost.clearRect(-190,-266,380,352);
    const side=k%2?1:-1;
    grove(outpost,102*side,-27,121);grove(outpost,-96*side,-13,86);
    portico(outpost,-6*side,-39,k%2?.54:.61,k%2?clay:blue,k%2?6:4);
    billow(outpost,0,0,1);
    c.save();c.globalAlpha=.51*reveal;c.translate(x,y);const s=.42+.27*hash2(k,68);c.scale(s,s);
    c.drawImage(outpost.canvas,-190,-266);c.restore();
  }
  sea(c,t,travel,true);
  c.restore();
}
