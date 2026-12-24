import * as T from 'three';
import type { Ctx } from '../draw';
import type { Plate } from './matchPlates';
import { H, W, clamp, hash2 } from '../util';
import { ramp, silk, tau } from '../sugar/design';
import { strikes, vent } from '../forge';
import { stampX } from '../forge/mill';
import { mechanism } from '../compute';
import { traceLoom, travel } from '../compute/tray';
import { tankAxis, tankHeight, tankRadius } from '../reactor/layout';

// Camera columns are Blender's right, up and back. Match Z is ray range,
// so an off-axis spark must be tested using distance to the pinhole.
function projector({camera,z}:Plate){
  const m=camera.world,f=H*.5/Math.tan(camera.fov*.5);
  return (x:number,y:number,h:number,bias=.035)=>{
    x-=m[0][3];y-=m[1][3];h-=m[2][3];
    const dot=(i:number)=>x*m[0][i]+y*m[1][i]+h*m[2][i];
    const d=-dot(2);
    if(d<camera.clip[0]||d>camera.clip[1])return;
    const scale=f/d,u=W/2+dot(0)*scale,v=H/2-dot(1)*scale;
    if(u<0||u>=W||v<0||v>=H)return;
    const range=z[Math.floor(v/4)*480+Math.floor(u/4)]/80;
    if(Math.hypot(x,y,h)>range+bias)return;
    return {x:u,y:v,scale};
  };
}
type Project = ReturnType<typeof projector>;
type Point = NonNullable<ReturnType<Project>>;

function glow(c:Ctx,p:Point,r:number,color:string,alpha:number){
  c.globalAlpha=clamp(alpha);
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
  g.addColorStop(0,color);g.addColorStop(.19,color+'91');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(p.x-r,p.y-r,r*2,r*2);
}

function trail(c:Ctx,a:Point,b:Point,color:string,size:number,alpha:number){
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
  c.strokeStyle=color;c.lineWidth=size*3.2;c.globalAlpha=clamp(.13*alpha);c.stroke();
  c.lineWidth=size;c.globalAlpha=clamp(alpha);c.stroke();
}

// Two small sprays from the jaw guides, then the larger pair at the anvil.
// Integrate each flight from its musical cue, including when scrubbing back.
function hammer(c:Ctx,plate:Plate,project:Project){
  const {time,camera}=plate;
  const contacts=[
    [4.56,.92,1.12], [3.91,4.17,4.06], [1.99,1.08,3.68],
    [.023,.16,1.57], [2.65,-1.13,3.91],
  ];
  const events=strikes.slice(-contacts.length);
  events.forEach((at,k)=>{
    const age=time-at,final=k===events.length-1;
    if(age<0||age>.57)return;
    const [dx,h,front]=contacts[k];
    if(final&&age<.39){
      // The original quench jet uses the source Y-up coordinate frame.
      const cam=new T.PerspectiveCamera(camera.fov*180/Math.PI,W/H,...camera.clip);
      cam.matrixWorld.fromArray(camera.world.flat()).transpose();
      cam.matrixWorld.premultiply(new T.Matrix4().makeRotationX(-Math.PI/2));
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      vent(c,cam,stampX,age,true);
    }
    for(const side of [-1,1]){
      const px=stampX+side*dx;
      const source=project(px,-front,h,.26);
      if(source)glow(c,source,source.scale*(final?2.65:1.38),'#ff8033',.79*Math.exp(-age*17));
      for(let i=0;i<(final?116:36);i++){
        const id=i+160*(k*2+side),rand=(j:number)=>hash2(id,j+721);
        const t=age-rand(7)*.047,life=.145+rand(6)*(final?.37:.21);
        if(t<=0||t>=life)continue;
        const angle=k===3?(rand(0)-.5)*2.8:(rand(0)-.5)*(final?1.47:2.35);
        const speed=(final?34:19)*(.26+.74*rand(1)),depth=(rand(2)-.34)*.64;
        const atTime=(a:number)=>{
          const reach=speed*(1-Math.exp(-2.3*a))/2.3;
          return project(px+side*Math.cos(angle)*reach,-front-reach*depth,
            h+Math.sin(angle)*reach-12*a*a,.07);
        };
        const p=atTime(t),q=atTime(Math.max(0,t-.009-.017*rand(3)));
        if(!p||!q)continue;
        const fade=1-ramp(life*.17,life,t),size=clamp(p.scale*(.004+.012*rand(4)),.65,3);
        trail(c,q,p,rand(5)<.36?'#ffe3a5':'#ff7021',size,fade);
        if(i%3===0)glow(c,p,4.5*size,'#ff9c30',fade*.5);
      }
    }
  });
}

function charge(c:Ctx,t:number,project:Project){
  const dt=t-132.345;
  if(dt<-.83||dt>1.45)return;
  const flash=Math.exp(-((dt*8)**2));
  const center=project(0,0,-14.41,.23);
  if(center)glow(c,center,215,'#3cbefe',.54*flash);
  for(let i=0;i<6;i++){
    const a=tankAxis(i);
    for(let j=0;j<25;j++){
      const age=(dt+.7-hash2(i,j)*.25)/.64;
      if(age<0||age>1)continue;
      const r=tankRadius+3.51-14.6*age,offset=(hash2(i+5,j)-.5)*.95;
      const point=(d:number)=>project(Math.sin(a)*d+Math.cos(a)*offset,
        -Math.cos(a)*d+Math.sin(a)*offset,tankHeight-2.72-.54*hash2(j,47));
      const p=point(r),q=point(r+.24+.47*hash2(j,13));
      if(p&&q)trail(c,p,q,j%3?silk[i]:'#ccefff',1.96,Math.sin(Math.PI*age));
    }
  }
}

const loom:{curve:T.CatmullRomCurve3;start:number;color:string;length:number}[]=[];
function dataPulse(c:Ctx,t:number,project:Project){
  if(t<209.18||t>=212.258)return;
  const clock=mechanism(t),shift=travel*ramp(214.68,215.335,clock);
  if(!loom.length)traceLoom((i,points,_,start)=>{
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    loom.push({curve,start,color:silk[i],length:curve.getLength()});
  });
  for(const [i,{curve,start,color,length}] of loom.entries()){
    const age=clock-212.245-(i%6)*.007;
    if(age<0)continue;
    const head=age%.766/.044-start;
    const point=(s:number)=>{
      const p=curve.getPointAt(clamp(s/length));
      return project(p.x,p.y+shift,p.z+.035,.089);
    };
    if(head<0||head>length+.84)continue;
    const p=point(head);
    if(p&&head<=length)glow(c,p,12,color,.62);
    for(let j=0;j<10;j++){
      const s=head-j*.082;
      if(s<0||s>length)continue;
      const a=point(s),b=point(s-.085);
      if(a&&b)trail(c,a,b,j<2?'#fffde3':color,clamp(a.scale*.036,1.3,3.6),1-j/10);
    }
  }
}

function dust(c:Ctx,plate:Plate,project:Project){
  const t=plate.time,room=plate.take.shot==='compute';
  const strength=room?ramp(207.1,207.86,t):1;
  if(!strength)return;
  const speed=room?ramp(212.3,213.9,t):0;
  for(let i=0;i<(room?1350:1900);i++){
    const x=(hash2(i,18)-.5)*(room?23:46)+.23*Math.sin(t*1.2+i);
    const y=room?22-115*hash2(i,11):46*(hash2(i,11)-.5);
    const h=(hash2(i,49)-.5)*(room?34:67)+.28*Math.cos(.7*t+i);
    const p=project(x,y,h);
    if(!p)continue;
    const alpha=strength*(.08+.34*hash2(i,6))*(.72+.28*Math.sin(4*t+i));
    const size=clamp(p.scale*.023,.66,3.6);
    const q=speed?project(x,y+speed*(.11+hash2(i,3)*.72),h):undefined;
    if(q)trail(c,p,q,'#b9e2ff',size*.7,alpha);
    else {
      c.globalAlpha=alpha;c.fillStyle=i%7?'#ccedff':'#ffcb8c';
      c.beginPath();c.arc(p.x,p.y,size*.66,0,tau);c.fill();
    }
  }
}

export function drawPlate(c:Ctx,plate:Plate){
  const project=projector(plate),shot=plate.take.shot;
  c.save();c.drawImage(plate.image,0,0);
  c.globalCompositeOperation='lighter';c.lineCap='round';
  if(shot==='forge')hammer(c,plate,project);
  else {
    dust(c,plate,project);
    if(shot==='reactor')charge(c,plate.time,project);
    else dataPulse(c,plate.time,project);
  }
  c.restore();
}
