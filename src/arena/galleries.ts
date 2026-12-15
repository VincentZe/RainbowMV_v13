import * as T from 'three';
import { tau } from '../spectrum';
import { hash2 } from '../util';
import { ramp } from '../sugar/design';
import { Facets, polar } from './geometry';
import { passage } from './passage';
import { catwalk } from './catwalk';

const {cos,sin,PI}=Math;
const pearl='#ffeecc',stone='#be997d',brick='#a06349',night='#1e1a27',gilt='#ffc56a';

// The upper seats are free-standing rings. Gaps in the first wall reveal the
// next loggia, and the outer colonnade breaks on the same axis as the eclipse.
function loggia(parent:T.Group,outer:boolean){
  const masonry=new Facets(),shade=new Facets(),cables:number[]=[];
  const bays=outer?64:50,R=outer?44:31.7,span=tau/bays;
  const lamps:T.Matrix4[]=[],delays:number[]=[];
  const spanWidth=R*span,half=spanWidth/2;
  const height=outer?7.48:5.64,top=height-.72,opening=outer?1.54:1.34;
  const phase=outer?.27:.53,baseHeight=outer?14.57:5.82;
  const stonework=outer?brick:stone;
  const level=(angle:number)=>outer&&Math.abs(angle-3.54)<.32?7.21:baseHeight;
  passage(parent,R,bays,phase,level,top);
  for(let i=0;i<bays;i++){
    const a=span*(i+phase),l=a-span/2,h=a+span/2;
    const angle=Math.abs(Math.atan2(sin(a-3.54),cos(a-3.54)));
    const portal=angle<(outer?.32:.2),tower=i%8===0;
    const light=(outer?.86:1)*(.76+.32*cos(2.1+a)+.09*hash2(i,54));
    const y=level(a);
    const p=(x:number,v:number,d=0)=>polar(a+x/R,R+d,y+v);
    const panel=(x:number,w:number,v:number,H:number,d:number,clr:string,gain=1)=>{
      const u=x-w/2,b=x+w/2;
      masonry.quad(p(u,v,d),p(b,v,d),p(b,v+H,d),p(u,v+H,d),clr,light*gain);
      if(d<0)masonry.quad(p(u,v,d),p(u,v),p(u,v+H),p(u,v+H,d),clr,light*.26);
    };
    // Shadow gallery below the open arches, with a stepped spectator bank.
    // Leave the undercroft open so the lower passages see beyond this ring.
    panel(0,spanWidth,-1.11,1.11,0,stonework,.32);
    panel(half,.57,-12,10.89,0,stonework,.29);
    for(let step=0;step<6;step++){
      const rr=R-4.98+step*.79;
      const seat=y-2.63+.39*step;
      masonry.step(l,h,rr,rr+.84,seat,.4,step%3?stonework:pearl,light*.55);
      if(i%3===1){
        masonry.step(a-.023,a+.023,rr,rr+.8,seat+.405,.025,night);
        masonry.step(a-.017,a+.017,rr+.39,rr+.8,seat+.43,.17,stonework);
        for(const dir of [-1,1]){
          const angle=a+dir*.022;
          masonry.step(angle-.002,angle+.002,rr,rr+.8,seat+.435,.11,step%2?pearl:gilt);
        }
      }
    }
    for(const [v,depth,size,paint,k] of [[-.49,.32,.42,stonework,.8],[-.07,.53,.15,pearl,1.42],
      [top-.11,.31,.32,stonework,1],[top+.21,.56,.13,pearl,1.6],[top+.34,.19,.44,stonework,.69],
      [top+.78,.45,.13,pearl,1.26]] as const){
      masonry.step(l,h,R-depth,R+1.45,y+v,size,paint,k*light);
    }
    const rise=top-opening-.41;
    for(const side of [-1,1]){
      const x=side*opening;
      panel(side*(half+opening)/2,half-opening+.004,0,rise,0,stonework,.7);
      masonry.quad(p(x,0),p(x,rise),p(x,rise,1.36),p(x,0,1.36),stonework,side===1?.34:.15);
    }
    // Continuous voussoirs around the recessed window; a keystone meets the frieze.
    const arch=(j:number,r:number,d:number)=>p(cos(j*PI/11)*r,rise+sin(j*PI/11)*r,d);
    for(let j=0;j<11;j++){
      const fill=(k:number)=>p(half*cos(k*PI/11),top);
      masonry.quad(arch(j,opening,0),arch(j+1,opening,0),fill(j+1),fill(j),stonework,light*.72);
      masonry.quad(arch(j,opening,0),arch(j+1,opening,0),arch(j+1,opening,1.36),arch(j,opening,1.36),night);
      const rad=opening+(j===5?.38:.23);
      masonry.quad(arch(j,opening,-.07),arch(j+1,opening,-.07),arch(j+1,rad,-.07),arch(j,rad,-.07),pearl,light*(j%2?.89:.7));
    }
    for(const side of [-1,1]){
      const x=side*half;
      masonry.quad(p(x,rise),p(side*opening,rise),p(x,top),p(x,top),stonework,.72*light);
    }
    panel(half,.66,0,top,-.22,stonework,.94);
    panel(half,.34,0,top,-.33,pearl,.88);
    panel(half,.89,rise-.18,.18,-.4,pearl,1.17);
    panel(half,.96,top-.51,.34,-.42,pearl,1.15);
    lamps.push(new T.Matrix4().makeRotationY(a).setPosition(p(0,.17,.44)));
    delays.push((a/tau+.04)%1+(outer?.43:.23));
    if(outer&&tower&&!portal){
      panel(0,spanWidth*.91,top+.91,1.14,0,stonework);
      panel(0,1.18,top+1.03,.78,-.06,night);
      masonry.step(l,h,R-.45,R+1.45,y+top+2.05,.17,pearl,light);
    }
    if(!outer&&i%5===1&&!portal){
      // Imperial hanging cloths: gold selvedge and a diamond cut into the tail.
      for(const side of [-1,1]){
        shade.quad(p(0,top,-.65),p(side*1.02,top,-.65),p(side*1.02,-.99,-.69),p(0,-.28,-.69),'#ac231c',side<0?1.18:.9);
        panel(side*.89,.058,-.71,top+.71,-.72,gilt);
      }
      const v=top*.54;
      shade.quad(p(0,v+.89,-.74),p(.54,v,-.74),p(0,v-.89,-.74),p(-.54,v,-.74),pearl);
    }
    if(outer&&!portal){
      // Tensioned velarium panels, folded along the centre. The absence of
      // fabric above the imperial box gives the sun a clean opening.
      const mast=y+top+5+(tower?1:0);
      const tip=(angle:number,x:number)=>polar(angle,R-9.4*x,mast-1.19*x-1.39*sin(PI*x));
      const end=(a:number)=>polar(a,R-13,mast-1.69);
      const wire=(a:T.Vector3,b:T.Vector3)=>cables.push(...a.toArray(),...b.toArray());
      wire(end(l),end(h));
      for(const edge of [l,h]){
        wire(polar(edge,R-.04,y+top),tip(edge,0));
        wire(tip(edge,0),tip(edge,1));wire(tip(edge,1),end(edge));
        if(i%4===1){
          const roof=y+top+.88;
          masonry.step(edge-.0027,edge+.0027,R-.15,R+.13,roof,mast-roof+.31,stone,1.12);
          masonry.step(edge-.004,edge+.004,R-.23,R+.22,mast,.18,gilt,1.55);
          wire(tip(edge,0),polar(edge+.08,R-9.4,mast-1.19));
        }
      }
      if(i%8!==0){
        for(let j=0;j<5;j++){
          const f=j/5,g=(j+1)/5,k=i%4<2?'#af3425':'#db9559';
          for(const side of [-1,1]){
            const edge=a+side*span*.46;
            shade.quad(tip(a,f),tip(a,g),tip(edge,g),tip(edge,f),k,(side>0?.85:1.13)*(.62+.09*j));
          }
        }
        shade.quad(tip(l,1),tip(h,1),polar(h,R-9.4,mast-1.93),polar(l,R-9.4,mast-1.93),i%4<2?brick:pearl);
      }
    }
  }
  const leads=outer?null:catwalk(parent,R,baseHeight+top+.91,bays,false,phase);
  masonry.mesh(parent,outer?'Summa cavea • 64 bays':'Media cavea • 50 bays');
  shade.mesh(parent,outer?'Velarium • silk gores':'Standards');
  if(cables.length){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(cables,3));
    parent.add(new T.LineSegments(g,new T.LineBasicMaterial({color:gilt})));
  }
  const windows=new T.InstancedMesh(new T.BoxGeometry(2*opening-.06,.12,.2),new T.MeshBasicMaterial({side:T.DoubleSide,fog:false}),bays);
  lamps.forEach((m,i)=>windows.setMatrixAt(i,m));parent.add(windows);
  const base=new T.Color('#16131e'),burn=new T.Color(outer?'#ff6434':'#ffb253'),color=new T.Color();
  return (t:number,kick:number)=>{
    leads?.(t,kick);
    const power=(1-ramp(156.59,158.39,t))*(outer?.55:.77);
    for(let i=0;i<bays;i++){
      const time=(t-152.108)*1.48-delays[i];
      const wave=Math.max(0,cos(tau*(time*.78-delays[i]*2)))**8;
      const gain=time<0?0:Math.exp(-3.4*time)+(.12+.52*kick)*wave;
      windows.setColorAt(i,color.copy(base).lerp(burn,power*gain));
    }
    windows.instanceColor!.needsUpdate=true;
  };
}

export function galleries(parent:T.Group){
  const middle=loggia(parent,false),high=loggia(parent,true);
  return (t:number,kick:number)=>{middle(t,kick);high(t,kick)};
}
