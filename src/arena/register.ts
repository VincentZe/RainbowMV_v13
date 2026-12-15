import * as T from 'three';
import { vocal } from './vocal';
import type { Ctx } from '../draw';
import { land, type rhythm } from '../rhythm';
import { ink, paper, tau, type, micro } from '../spectrum';
import { ramp } from '../sugar/design';
import { lerp } from '../util';
import { Facets } from './geometry';

// The counter lifts in three detents. Keep the shaft entirely below the
// orchestra floor until the first latch, including on a backwards seek.
export const overRim=(t:number)=>2.74*ramp(165.72,166.52,t)*(1-ramp(167.56,168.32,t));
export function headHeight(t:number){
  return -4.83+1.46*land(t-160.978,.18)+2.31*land(t-161.172,.17)+
    2.29*land(t-161.367,.17)+4*ramp(161.32,161.72,t)+1.64*ramp(164.33,164.89,t)+overRim(t);
}

function title(c:Ctx,t:number,r:ReturnType<typeof rhythm>){
  const word=vocal[0];
  const arrive=(i:number,d=.16)=>land(t-word[i],d);
  const set=arrive(1,.075),contact=ramp(word[0]-.014,word[0]+.065,t);
  c.save();c.translate(512,512);
  c.fillStyle=ink;c.fillRect(-499,-499,998,998);
  // Counter-rotating encoder teeth around the type bed.
  for(let j=0;j<2;j++){
    c.save();c.rotate((t-161)*(.6+j*.21)*(j?-1:1)+.14*r.drive);
    for(let i=0;i<120;i++){
      c.rotate(tau/120);c.fillStyle=i%5?'#888787':paper;
      c.fillRect(-2-j*2,-498+43*j,4+4*j,i%5?12:34);
    }
    c.restore();c.beginPath();c.arc(0,0,459-47*j,0,tau);c.strokeStyle=paper;c.lineWidth=2;c.stroke();
  }
  const swell=(1+.05*r.kick+.07*r.voice)*contact;
  if(contact<.32)type(c,'00/06',0,0,610,290*(1-contact/.32),paper);
  type(c,'IN',-188*set,-228*set,lerp(489*swell,123,set),lerp(436*swell,91,set),paper);
  type(c,'THE',-10,-228,176,91*set,paper);
  for(let j=0;j<6;j++){
    c.fillStyle=`hsl(0 0% ${26+j*13}%)`;
    c.fillRect(113+j*24,-273,21,90*set);
  }
  for(const [row,text] of ['RAINBOW','FACTORY'].entries()){
    const beat=word[2+row];
    for(let j=0;j<text.length;j++){
      const p=land(t-beat+.035-.018*j,.135),y=row?152:-52;
      type(c,text[j],(j-3)*(row?78:91),y+(j%2?-1:1)*90*(1-p),row?72:84,(171+7*r.kick)*p,paper);
    }
  }
  if(set<1)micro(c,'0 1 3   /   0 0',0,-296,paper,31*(1-set));
  micro(c,'R F   /   X I I I',0,302,paper,33);
  c.restore();
}

// Three separately indexed sleeves, printed around the cylindrical surface.
// Each sleeve has its own angular velocity and stops on a sung consonant.
function sleeve(root:T.Group,row:number){
  const canvas=document.createElement('canvas');canvas.width=3072;canvas.height=192;
  const c=canvas.getContext('2d')!,map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const band=new T.Mesh(new T.CylinderGeometry(4.54,4.54,1.57,160,1,true,-Math.PI),new T.MeshBasicMaterial({map}));
  band.name=`Register roll ${row+1}`;band.position.y=-1.2-row*1.79;root.add(band);
  return (t:number,bearing:number)=>{
    const age=(i:number)=>t-vocal[0][i];
    const turn=land(age([4,7,8][row]),row===0?.17:.18);
    const flip=land(age([10,10,11][row]),.18),reverse=land(t-168.32+.046*row,.34);
    const dir=row%2?-1:1;
    band.rotation.y=bearing+dir*(1.86*(1-turn)+Math.PI*(flip-reverse))+.055*Math.sin(6*t+row);
    const pale=(row===1&&turn>.5)||(row===2&&flip>.5)||reverse>.5;
    const bg=pale?paper:'#10111a',fg=pale?ink:paper;
    c.fillStyle=bg;c.fillRect(0,0,3072,192);
    c.save();c.translate(1536,96);
    for(let j=-68;j<=68;j++){
      if(Math.abs(j)<23||(flip>0&&Math.abs(j)>49))continue;
      c.fillStyle=j%5?'#86868b':fg;c.fillRect(j*22,-65,6,j%5?130:66);
    }
    for(let j=-1;j<=1;j++){
      c.save();c.translate(j*1536,0);
      const say=(text:string,x:number,w:number,p=1)=>type(c,text,x,0,w,151*p,fg);
      if(j!==0){
        if(flip===0){c.restore();continue}
        if(row===0)micro(c,'X I I I   /   0 0',0,0,fg,59);
        if(row===1)say('COME',0,762);
        if(row===2)say('TRUE',0,762);
      }else if(turn===0||(row===0&&age(4)<-.013)){
        micro(c,'0 0   /   0 6',0,0,fg,48);
      }else if(reverse>.4){
        for(let i=-11;i<=11;i++){
          c.fillStyle=fg;c.fillRect(i*33,-39,14,78);
        }
      }else if(row===0){
        const u=land(age(5),.105);
        say('WHERE',-244*u,787-448*u,ramp(-.013,.056,age(4)));
        say('ALL',32,159,land(age(5)));say('YOUR',279,269,land(age(6)));
      }else if(row===1)say('FEARS',0,812);
      else {say('AND',-321,193);say('HORRORS',105,602,land(age(9),.14))}
      c.restore();
    }
    c.restore();map.needsUpdate=true;
  };
}

export function register(head:T.Mesh<T.CircleGeometry,T.MeshBasicMaterial>,parent:T.Group,c:Ctx){
  const stack=new T.Group();parent.add(stack);
  const f=new Facets();
  for(let i=0;i<144;i++){
    const a=tau*i/144,b=tau*(i+1)/144;
    f.step(a,b,0,4.45,-13,12.98,ink);
    for(let j=0;j<=3;j++){
      const y=-.27-1.79*j;
      f.step(a,b,4.38,4.64,y-.105,.19,'#7f8692');
      f.step(a,b,4.57,4.66,y+.011,.046,paper);
      f.step(a,b-.008,4.64,i%6?4.68:4.76,y-.07,.03,i%6?'#454452':paper);
    }
    if(i%3===0)f.step(a,b,4.13,4.52,-12.2,6.41,i%6?'#3e3d43':'#a8adb2');
  }
  f.mesh(stack,'Telescoping counter');
  const roll=[0,1,2].map(i=>sleeve(stack,i));
  let blank=false;
  return (t:number,r:ReturnType<typeof rhythm>,view:T.PerspectiveCamera)=>{
    stack.visible=t>160.79;
    const bearing=Math.atan2(view.position.x,view.position.z);
    head.position.y=stack.position.y=headHeight(t);
    head.rotation.order='YXZ';head.rotation.y=bearing*ramp(161.71,162.19,t);
    if(!stack.visible)return;
    stack.rotation.y=.2*r.drive+.44*t;
    if(t>161.386){title(c,t,r);head.material.map!.needsUpdate=true}
    // Once the camera clears the last sleeve, keep a clean indexed face on
    // the far wall of the tunnel. Reset it on backwards scrubs as well.
    const parked=t<=163.7||t>=169.1;
    if(!parked||!blank)roll.forEach(run=>run(parked?163.7:t,parked?0:bearing-stack.rotation.y));
    blank=parked;
  };
}
