import * as T from 'three';
import { hash2 } from '../util';
import { tau, paper, type, micro, six } from '../spectrum';
import { ramp } from '../sugar/design';
import type { rhythm } from '../rhythm';

import { Facets, polar } from './geometry';
import { galleries } from './galleries';
import { passage } from './passage';
import { register } from './register';
import { catwalk } from './catwalk';

const {sin,cos,PI}=Math;

// Each window is recessed behind the stonework. Chase the first lap of
// the prism, then send shorter waves through the arches on the downbeats.
function illumination(parent:T.Group,windows:T.Matrix4[],phases:number[]){
  const landings=new T.InstancedMesh(new T.BoxGeometry(.65,.052,.6),new T.MeshBasicMaterial(),40);
  for(let i=0;i<40;i++){
    const a=i*tau/40;
    landings.setMatrixAt(i,new T.Matrix4().makeRotationY(a).setPosition(polar(a,14.87,-3.17)));
  }
  parent.add(landings);
  const apertures=new T.InstancedMesh(new T.BoxGeometry(1.98,.074,.15),new T.MeshBasicMaterial({side:T.DoubleSide,fog:false}),windows.length);
  windows.forEach((m,j)=>apertures.setMatrixAt(j,m));parent.add(apertures);
  const light=new T.Color(),amber=new T.Color('#ff9a45'),base=new T.Color('#120f1a');
  return (t:number,kick:number)=>{
    const start=t-152.108;
    const lap=start*1.48;
    phases.forEach((phase,j)=>{
      const age=lap-phase;
      const trail=Math.max(0,Math.cos(tau*(phase*3-start*1.28)))**6;
      const hit=age<0?0:Math.exp(-age*3.3)+(.09+.41*kick)*trail;
      const v=hit*(1-ramp(156.7,158.5,t));
      apertures.setColorAt(j,light.copy(base).lerp(amber,v*.87));
    });
    for(let i=0;i<40;i++){
      const age=lap-(i/40+.04)%1;
      const pulse=age<0?0:Math.max(0,cos(age*tau))**8;
      const on=(.12+(.57+.36*kick)*pulse)*(1-ramp(157.84,158.52,t));
      landings.setColorAt(i,light.copy(base).lerp(amber,on));
    }
    landings.instanceColor!.needsUpdate=true;
    apertures.instanceColor!.needsUpdate=true;
  };
}

const chalk='#f6e3bf',sand='#d1b691',shadow='#443e43',black='#14151e',brass='#ffaf51';
function arcades(parent:T.Group){
  const f=new Facets(),bays=40,span=tau/bays,R=22.4;
  const windows:T.Matrix4[]=[],phases:number[]=[];
  passage(parent,R,bays,0,()=>-1.93,3.1);
  // Leave the skyline to the two recessed rings.
  for(let i=0;i<bays;i++){
    const a=i*span,lo=a-span/2,hi=a+span/2;

    const light=.41+.26*cos(a+2.08)+.08*hash2(i,5);
    const p=(x:number,y:number,d=0)=>polar(a+x/R,R+d,y);
    const slab=(x:number,w:number,y:number,h:number,d:number,color:string,k=1)=>{
      const l=x-w/2,r=x+w/2;
      f.quad(p(l,y,d),p(r,y,d),p(r,y+h,d),p(l,y+h,d),color,light*k);
      f.quad(p(l,y,d),p(l,y),p(l,y+h),p(l,y+h,d),color,light*.22);
      f.quad(p(r,y,d),p(r,y),p(r,y+h),p(r,y+h,d),color,light*.5);
      f.quad(p(l,y+h,d),p(l,y+h),p(r,y+h),p(r,y+h,d),color,light*1.5);
    };

    const base=-1.93, spring=base+1.91, top=base+3.57,r=1.07;
    const stone='#b6997c';
    for(const side of [-1,1]){
      const x=side*span*R/2;
      slab((x+side*r)/2,Math.abs(x)-r+.006,base,1.91,0,stone,.71);
      f.quad(p(side*r,base),p(side*r,spring),p(side*r,spring,1.44),p(side*r,base,1.44),stone,side<0?.15:.34);
      // Relief columns and imposts, with progressively lighter mouldings.
      slab(side*1.51,.47,base+.39,2.65,-.17,chalk,1.04);
      slab(side*1.62,.16,base+.4,2.64,-.2,sand,.69);
      slab(side*1.51,.63,base,.42,-.28,stone);
      slab(side*1.51,.68,base+3,.17,-.31,chalk,1.35);
      slab(side*1.51,.56,base+2.86,.13,-.23,sand);
      slab(side*1.51,.72,spring-.11,.12,-.25,chalk);
    }
    const arch=(j:number,radius:number,d=0)=>p(radius*cos(j*PI/13),spring+radius*sin(j*PI/13),d);
    for(let j=0;j<13;j++){
      const e=j*PI/13,g=(j+1)*PI/13;
      const at=(q:number)=>p(Math.sign(cos(q))*Math.min(R*span/2,Math.abs((top-spring)/Math.tan(q))),top);
      const corner=(q:number)=>Math.abs(Math.tan(q))<.96?p(Math.sign(cos(q))*span*R/2,spring+Math.abs(Math.tan(q))*span*R/2):at(q);
      f.quad(arch(j,r),arch(j+1,r),corner(g),corner(e),stone,.84*light);
      f.quad(arch(j,r),arch(j+1,r),arch(j+1,r,1.44),arch(j,r,1.44),stone,(.22+.12*cos(e))*light);
      const h=j===6?1.53:1.27;
      f.quad(arch(j+.035,r,-.075),arch(j+.965,r,-.075),arch(j+.965,h,-.075),arch(j+.035,h,-.075),chalk,light*(j===6?1.57:.89+.15*(j%2)));
    }
    for(const [y,w,h,paint] of [[3.19,.24,.28,stone],[3.46,.29,.08,shadow],[3.54,.36,.31,sand],[3.85,.49,.15,chalk],[4,.37,.07,black]] as const){
      f.step(lo,hi,R-w,R+1.4,base+y,h,paint,light*1.62);
    }
    windows.push(new T.Matrix4().makeRotationY(a).setPosition(p(0,base+.105,.62)));
    phases.push((a/tau+.04)%1);
    // The aperture stays open. Only the threshold carries the chase light.
    slab(0,1.87,base,.1,1.42,brass,1.46);
    if(i%4===0){
      const dye=i%8?'#ea392d':'#181821';
      slab(0,1.39,base-1.02,4.86,-.61,dye,2.05);
      for(const s of [-1,1])slab(s*.58,.028,base-.9,4.65,-.63,chalk);
      for(let n=0;n<4;n++){
        const star=(v:number,l:number)=>p(l*sin(v),base+1.46+l*cos(v),-.65);
        const v=n*PI/2;
        f.quad(star(v,0),star(v-.785,.14),star(v,.51),star(v+.785,.14),paper);
      }
    }
    for(let n=0;n<11;n++){
      const rr=14.89+n*.64;
      f.step(lo,hi,rr,rr+.67,-4.69+n*.25,.256,n%4===0?'#7b675b':'#49404a',.77);
      if(n%4===0)f.step(lo,hi,rr-.01,rr+.11,-4.48+n*.25,.054,sand,light);
    }
    // Radial passages interrupt the continuous seats. Half-steps in the
    // central aisle alternate with brass nosings on the wider landings.
    if(i%2===0){
      for(let n=0;n<11;n++){
        const rr=14.89+n*.64,y=-4.43+n*.25;
        f.step(hi-.036,hi+.036,rr,rr+.63,y,.042,shadow,.9);
        f.step(hi-.026,hi+.026,rr+.32,rr+.63,y+.041,.12,'#8b7c70',.7);
        for(const side of [-1,1]){
          const u=hi+side*.033;
          f.step(u-.003,u+.003,rr,rr+.64,y+.044,.11,n%3===0?chalk:shadow,.86);
        }
      }
    }
    for(let n=0;n<3;n++){
      const rr=15.47+n*2.56;
      f.step(a-.011,a+.011,rr,rr+.21,-4.178+n,.038,chalk);
    }
    f.step(lo,hi,14.72,14.9,-4.75,1.35,black);
    f.step(lo,hi,14.67,15.1,-3.47,.099,brass);
    f.step(a-.045,a+.045,14.59,15.15,-3.38,.16,black);
    f.step(a-.024,a+.024,14.58,15.17,-3.22,.042,i%4===0?chalk:sand,.86);
    f.step(lo,hi,21.87,23.2,-2.12,.21,chalk,light);
  }
  const leads=catwalk(parent,R,2.14,bays,true);
  f.mesh(parent,'Cavea • forty bays');
  const chase=illumination(parent,windows,phases);
  return (t:number,kick:number)=>{leads(t,kick);chase(t,kick)};
}

function track(parent:T.Group){
  const f=new Facets();
  for(let i=0;i<160;i++){
    const a=tau*i/160,b=tau*(i+1)/160;
    f.step(a,b,0,15,-5.39,.4,black);
    for(const r of [4.71,5.1,5.93,12.91,13.62,14.33]){
      f.step(a,b,r,r+.055,-4.99,.04,r===5.1||r===13.62?sand:'#524449');
    }
    f.step(a,b-.016,5.2,5.59,-4.99,.09,i%8?'#585461':chalk);
    f.step(a,a+.012,13.8,i%4?13.94:14.22,-4.99,.065,chalk);
    if(i%4===0){
      f.step(a-.024,a+.024,6.26,12.68,-4.96,.25,'#28242d');
      f.step(a-.005,a+.005,6.48,12.44,-4.7,.021,'#816456');
    }
  }
  // Radial service booms and five paired fork supports under the magnets.
  for(let n=0;n<5;n++){
    const a=n*tau/5;
    for(const side of [-1,1]){
      const b=a+side*.081;
      for(const [r,y,w,h,paint] of [[8.71,-4.64,4.11,.56,shadow],[9,-4.08,3.33,.16,sand],[9.2,-3.92,2.88,1.14,'#534955'],[9.08,-2.78,3.14,.11,brass],[9.31,-2.67,2.71,.23,black]] as const){
        f.step(b-.036,b+.036,r,r+w,y,h,paint);
        for(const u of [b-.036,b+.036])f.quad(polar(u,r,y),polar(u,r+w,y),polar(u,r+w,y+h),polar(u,r,y+h),paint,.27);
      }
    }
  }
  f.mesh(parent,'Orchestra • registration drum');
}

// Print a circular plate in the actual floor plane, so it foreshortens with the shot.
function die(parent:T.Group){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d')!,map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const plate=new T.Mesh(new T.CircleGeometry(4.65,128),new T.MeshBasicMaterial({map}));
  plate.rotation.x=-PI/2;plate.position.y=-4.83;parent.add(plate);
  // The dial is below the near coils. The flattened Cycles pass has no
  // depth buffer, so track the lip of the last coil during the pull-out.
  const lip={value:0};
  plate.material.onBeforeCompile=shader=>{
    shader.uniforms.lip=lip;
    shader.fragmentShader='uniform float lip;\n'+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
       if (gl_FragCoord.x + 1080. - gl_FragCoord.y > lip) discard;`);
  };
  const rise=register(plate,parent,c);
  let last='';
  return (dyes:number,t:number,r:ReturnType<typeof rhythm>,cam:T.PerspectiveCamera)=>{
    rise(t,r,cam);
    const exit=t*30-4715;
    plate.visible=exit>0;
    lip.value=exit>=17?3001:985+exit*55+128*ramp(0,3,exit)+930*ramp(11,17,exit);
    if(t>161.386){last='';return}
    const key=`0${dyes}/06`;if(key===last)return;last=key;
    c.fillStyle='#11121b';c.fillRect(0,0,1024,1024);
    c.save();c.translate(512,512);
    for(let i=0;i<120;i++){
      c.rotate(tau/120);c.fillStyle=i%5?'#796f65':paper;c.fillRect(-3,-493,6,i%5?19:43);
    }
    for(const rad of [416,431]){c.beginPath();c.arc(0,0,rad,0,tau);c.strokeStyle=paper;c.lineWidth=3;c.stroke()}
    micro(c,'R F   /   0 1 3',0,-226,paper,42);
    type(c,key,0,0,676,301,paper);
    for(let i=0;i<6;i++){
      c.fillStyle=i<dyes?six[i]:'#56545a';c.fillRect(-234+79*i,191,72,33);
    }
    micro(c,dyes?'S P E C T R U M':'N O   I N K',0,299,paper,40);
    c.restore();map.needsUpdate=true;
  };
}

export function colosseum(scene:T.Scene){
  const house=new T.Group();scene.add(house);track(house);
  const glow=arcades(house),echo=galleries(house);
  const readout=die(house);
  // Behind the upper tier: an eclipsed sun with a fine engraved corona.
  const corona=new T.Group();corona.position.copy(polar(3.54,51,22.25));
  corona.rotation.y=3.54;scene.add(corona);
  for(const [inner,outer,color] of [[0,8.14,'#ed502b'],[8.14,8.34,'#ffcb76'],[8.96,9.03,brass],[9.79,9.84,sand]] as const){
    const hoop=new T.Mesh(new T.RingGeometry(inner,outer,144),new T.MeshBasicMaterial({color,side:T.DoubleSide,fog:false}));
    corona.add(hoop);
  }
  const shadowDisc=new T.Mesh(new T.CircleGeometry(7.6,144),new T.MeshBasicMaterial({color:'#100e18',side:T.DoubleSide,fog:false}));
  shadowDisc.position.set(-.62,.42,-.12);corona.add(shadowDisc);
  const rays:number[]=[];
  for(let i=0;i<120;i++){
    for(const r of [9.46,10+(i%10===0?1.84:.31*hash2(i,211))])rays.push(r*sin(tau*i/120),r*cos(tau*i/120),0);
  }
  const strokes=new T.BufferGeometry();strokes.setAttribute('position',new T.Float32BufferAttribute(rays,3));
  corona.add(new T.LineSegments(strokes,new T.LineBasicMaterial({color:brass,fog:false})));
  const stars=[];
  for(let n=0;n<2100;n++)stars.push(...polar(n*2.39996,66,84*hash2(n,9)).toArray());
  const sky=new T.BufferGeometry();sky.setAttribute('position',new T.Float32BufferAttribute(stars,3));
  scene.add(new T.Points(sky,new T.PointsMaterial({color:paper,size:.135,fog:false})));
  return (t:number,r:ReturnType<typeof rhythm>,dyes:number,cam:T.PerspectiveCamera)=>{
    readout(dyes,t,r,cam);glow(t,r.kick);echo(t,r.kick);house.position.y=-6*(1-ramp(151.62,152.49,t))-.11*r.kick;
  };
}
