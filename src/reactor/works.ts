import * as T from 'three';
import { deck, scale } from './approach';
import { grateInner, grateOuter, mouthRadius } from './layout';
import { pigment } from '../colourLoss';
import { type } from '../spectrum';
import { PI, cos, sin, tau, silk } from '../sugar/design';

export const coal='#08131b',iron='#243741',steel='#587380',ceramic='#d7ddd5',
  warm='#ff5422',ice='#79f4f6',white='#fff2d7';

// Freeze the architecture by shape and finish; a full bank of bolts takes
// one draw call. Moving rings and hatch leaves keep their own local pivots.
export function kit(parent:T.Object3D){
  const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,32),
    sleeve=new T.CylinderGeometry(1,1,1,96,1,true),cap=new T.SphereGeometry(1,32,16);
  const enamel=new T.MeshPhongMaterial({specular:0x99a9b0,shininess:38,side:T.DoubleSide});
  const light=new T.MeshBasicMaterial({side:T.DoubleSide});
  const batches=new Map<T.BufferGeometry,{m:T.Matrix4,col:T.Color,lit:boolean}[]>();
  const part=new T.Object3D();
  function put(g:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,
    col:string,lit:boolean,ry=0,rx=0,rz=0){
    part.position.set(x,y,z);part.rotation.set(rx,ry,rz,'YXZ');part.scale.set(w,h,d);part.updateMatrix();
    if(!batches.has(g))batches.set(g,[]);
    batches.get(g)!.push({m:part.matrix.clone(),col:new T.Color(col),lit});
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,col:string,lit=false,ry=0,rx=0,rz=0){
    put(cube,x,y,z,w,h,d,col,lit,ry,rx,rz);
  }
  function radial(a:number,r:number,y:number,w:number,h:number,d:number,col:string,lit=false,rz=0){
    box(sin(a)*r,y,cos(a)*r,w,h,d,col,lit,a,0,rz);
  }
  function cylinder(x:number,y:number,z:number,r:number,h:number,col:string,lit=false,rx=0,ry=0){
    put(rod,x,y,z,r,h,r,col,lit,ry,rx);
  }
  function axle(x:number,y:number,z:number,r:number,w:number,col:string,lit=false){
    put(rod,x,y,z,r,w,r,col,lit,0,0,PI/2);
  }
  function drum(y:number,r:number,h:number,col:string,lit=false){put(sleeve,0,y,0,r,h,r,col,lit);}
  function dome(x:number,y:number,z:number,r:number,h:number,col:string){put(cap,x,y,z,r,h,r,col,false);}
  function finish(){
    for(const [geo,parts] of batches)for(const lit of [true,false]){
      const items=parts.filter(p=>p.lit===lit);if(!items.length)continue;
      const mesh=new T.InstancedMesh(geo,lit?light:enamel,items.length);
      items.forEach(({m,col},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,col);});parent.add(mesh);
    }
    batches.clear();
  }
  return {box,radial,cylinder,axle,drum,dome,finish};
}

export function plate(parent:T.Object3D,word:string,w:number,h:number,col:string,bg=coal){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024*h/w);
  const g=canvas.getContext('2d')!,y=canvas.height/2;
  g.fillStyle=bg;g.fillRect(0,0,1024,y*2);type(g,word,512,y,934,y*1.55,col);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));parent.add(mesh);return mesh;
}

type Point=[number,number,number];
// Coloured sight glasses carry a chain of glints along arc length, not Z.
export function pipework(world:T.Object3D){
  const clock={value:0},pulse={value:0},signal={value:0};
  const metal=new T.MeshPhongMaterial({color:steel,specular:0xb0dee6,shininess:47});
  function pipe(points:Point[],r:number,colour?:string,phase=0,riser=false){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const tube=new T.TubeGeometry(path,Math.max(48,points.length*10),r,12,false);
    const mat=colour?new T.ShaderMaterial({uniforms:{clock,pulse,signal,riser:{value:riser},phase:{value:phase},
      dye:{value:new T.Color(colour)},count:{value:Math.max(3,path.getLength()/3.6)}},
      vertexShader:`varying vec2 v;varying vec3 n;void main(){v=uv;n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float clock,pulse,phase,count,signal;uniform bool riser;uniform vec3 dye;varying vec2 v;varying vec3 n;
        void main(){float u=fract(v.x*count-clock+phase);
          float head=smoothstep(.79,.99,u);float shine=pow(max(0.,dot(normalize(n),vec3(-.3,.65,.7))),14.);
          vec3 c=dye*(.4+.68*abs(n.z)+.32*pulse)+vec3(.9)*head+shine*.33;
          if(riser){
            float wave=signal-v.x-.055*phase;
            float wake=smoothstep(-.035,0.,wave)*(1.-smoothstep(.05,.61,wave));
            c=dye*(.095+wake*2.)+vec3(1.2)*exp(-abs(wave)*45.)+.29*shine;
          }
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`}):metal;
    world.add(new T.Mesh(tube,mat));
  }
  return {pipe,update(t:number,drive:number,kick:number){
    clock.value=t*1.72+drive*.21;pulse.value=kick;signal.value=(t-132.345)/1.47;
  }};
}
export type Pipe=ReturnType<typeof pipework>['pipe'];

// Reload cassettes along the approach. Local zero is the top of the apron.
export function feedX(i:number){return (i<3?-1:1)*(25+7*(Math.abs(i-2.5)-.5))/scale;}

export function bufferHall(world:T.Object3D,pipe:Pipe){
  const parent=new T.Group();world.add(parent);parent.position.y=deck;
  const {box,finish}=kit(parent);
  box(0,-.325,58.5,22,.65,67,iron);box(0,13.15,59,28,.45,66,coal);
  for(const s of [-1,1]){
    box(s*11,6.5,59,1,13,66,iron);
    for(let i=0;i<4;i++){
      box(s*(3+i*.36),11.94,59,.28,.27,66,i===2?ice:steel,i===2);
      box(s*(3.35+i*.19),.025,59,.08,.06,66,i===2?warm:ceramic,true);
    }
    for(let i=0;i<6;i++){
      const z=32.5+i*10,x=s*7.5,lane=s===1?5-i:i,col=silk[lane];
      box(x,5.55,z,3.9,11.1,7.8,coal);
      for(const y of [.65,8.3,10.1]){
        box(x,y,z,4.55,.73,7.95,steel);box(x,y+.28,z,4.58,.085,8.04,col,true);
      }
      for(let k=-2;k<=2;k++){
        const u=z+1.45*k;
        box(s*5.5,4.49,u,.72,6.94,1.29,iron);
        box(s*5.12,4.49,u,.1,6.25,.87,col,true);
        box(s*5.05,4.49,u,.06,6.77,.135,white,true);
        for(const h of [1.62,6.8,7.16])box(s*5.05,h,u,.36,.21,1.39,steel);
      }
      const id=plate(parent,`${s<0?'A':'B'} / 0${lane+1}`,3.35,1.16,white);
      id.position.set(x-s*2.32,9.2,z+2.91);id.rotation.y=-s*1.15;
    }
    for(let i=0;i<27;i++){
      const z=26+i*2.44;
      box(s*4.23,.07,z,.31,.08,1.23,i%4?white:warm,true);
      box(s*4.67,.55,z,.14,1.18,.16,steel);
      box(s*4.67,1.1,z,.16,.12,2.46,ceramic);
    }
  }
  for(let i=0;i<7;i++){
    const z=27.5+i*10;
    for(const s of [-1,1]){
      box(s*5.72,6,z,.84,12,.8,iron);box(s*5.29,5.5,z,.12,10.51,.22,i%3?ice:warm,true);
      box(s*4.57,10.5,z,.64,3.42,.85,steel,false,0,0,s*.77);
      for(let k=0;k<7;k++)box(s*5.72,1.82+.31*k,z+.412,.62,.12,.08,k%3?ceramic:warm,true,0,0,-.28);
    }
    box(0,12.12,z,12.15,1.15,.86,steel);box(0,11.43,z,5.24,.15,.53,white,true);
    box(0,.04,z,10.5,.08,.24,coal);
  }
  for(let i=0;i<6;i++){
    const j=Math.abs(i-2.5)-.5,x=feedX(i),y=deck+3.3/scale;
    pipe([[x,y,92],[x,y,61],[x,y,31],[x,y,grateOuter+3.18],[x*.93,y,grateInner+2.24],
      [x*.82,y,grateInner-.08],[x*.81,deck-.7,grateInner-.49]],3.1/scale,silk[i],j*.17);
  }
  finish();
}

export function containment(world:T.Scene){
  const {drum,radial,cylinder,finish}=kit(world);
  cylinder(0,-37,0,42,.55,coal);cylinder(0,37.5,0,42,.57,iron);
  for(const y of [-32,-23,-15,-9.7,4.6,21,26.2]){
    drum(y,33,1.4,iron);drum(y+.68,32.94,.085,ice,true);
    drum(y-.69,32.91,.11,steel);
  }
  for(let i=0;i<48;i++){
    const a=tau*i/48,opening=i<3||i>45;
    radial(a,35,opening?-16:-3,4.64,opening?42:66,.7,coal);
    radial(a,32.5,opening?-16:-3,.58,opening?42:66,.75,steel);
    for(let j=0;j<12;j++){
      const y=23-j*5;if(opening&&y>5)continue;
      radial(a,32,y,1.06,1.17,1,iron);
      radial(a,31.44,y,.82,.17,.22,(i+j)%5?ice:warm,true);
    }
    radial(a,23,29.66,4.85,.31,23.2,coal);
    radial(a,20,-36.6,.23,.09,24,steel);
  }
  finish();
}

export function vessel(parent:T.Group){
  const {drum,radial,cylinder,box,finish}=kit(parent);
  // The wide deck opening tapers back down to the original print bed.
  drum(-5.9,6.95,14.4,coal);cylinder(0,-11,0,7.45,3,iron);
  drum(-4.21,7.15,10.7,steel);
  const top=mouthRadius+.1,foot=6.89,rise=2.49,angle=Math.atan2(top-foot,rise);
  const liner=new T.Mesh(new T.CylinderGeometry(top,foot,rise,128,1,true),
    new T.MeshPhongMaterial({color:iron,side:T.DoubleSide}));
  liner.position.y=2.39;parent.add(liner);
  // A dark slot between the upper lintel and the lower support ring receives
  // the three tiers of rigid shutter plates, below the grating stringers.
  drum(5.57,top,.96,coal);drum(5.13,top-.04,.085,steel);
  drum(3.44,top,.42,iron);drum(3.58,top-.04,.06,warm,true);
  for(let j=0;j<6;j++){
    const u=(j+.5)/6;
    drum(1.145+rise*u,foot+(top-foot)*u-.05,.065,j%3?steel:ice,j%3===0);
  }
  function rib(a:number,offset:number,w:number,len:number,d:number,col:string,lit=false){
    const r=(top+foot)/2+offset;
    box(sin(a)*r,2.39,cos(a)*r,w,len,d,col,lit,a,angle);
  }
  for(const y of [-10,-8.75,-2.9,1.56]){
    drum(y,7.86,.69,iron);drum(y+.35,7.92,.09,ceramic);drum(y-.25,7.95,.09,y>0?warm:ice,true);
  }
  for(let j=0;j<48;j++){
    const a=j*tau/48;
    radial(a,7.27,-5.62,.8,4.8,.32,iron);
    radial(a,7.46,-5.62,.18,4.53,.06,silk[Math.floor(j/8)],true);
    radial(a,7.43,-.73,.94,3.6,.45,j%8===4?warm:ceramic);
    radial(a,7.68,.76,.73,.24,.05,coal);
    rib(a,.57,.93,Math.hypot(top-foot,rise),.47,iron);
    rib(a,1.03,.63,1.6,.07,j%4===0?warm:steel,j%4===0);
    radial(a,mouthRadius+.52,3.27,1.33,.68,.81,steel);
  }
  for(let j=0;j<16;j++){
    const a=j*tau/16;
    radial(a,7.81,-5.67,.27,5.4,.77,steel);
    rib(a,1.14,.37,2.72,.19,ceramic);
    for(let k=0;k<5;k++)radial(a,6.76,.4-k*1.1,.65,.31,.23,(j+k)%3?steel:ice,(j+k)%3===0);
  }
  for(let k=4;k<10;k++){
    drum(5.55-k*1.06,6.68,.105,k%3?steel:ice,k%3===0);
    drum(5.44-k*1.06,6.715,.095,iron);
  }
  function band(word:string,col:string,offset:number){
    const group=new T.Group();parent.add(group);
    const first=plate(group,word,2.16,.63,col);
    for(let j=0;j<6;j++){
      const a=(j*2+offset+.5)*tau/12,panel=j?first.clone():first;
      panel.position.set(6.5*sin(a),-1.34,6.5*cos(a));panel.rotation.y=a+PI;
      if(j)group.add(panel);
    }
    return group;
  }
  const counts=[0,1,2,3].map(n=>band(`0${n} / 06`,warm,0));
  const state=['DRAIN','FADE'].map(word=>band(word,white,1));
  const bars=[0,1,2].map(()=>new T.Group());
  const indicators=bars.map(group=>kit(group));parent.add(...bars);
  for(let j=0;j<12;j++){
    const a=(j+.5)*tau/12;
    for(let i=0;i<12;i++){
      const angle=a+(i-5.5)*.038;
      radial(angle,6.63,-1.92,.058,i%3?.128:.25,.08,i%3?steel:white,true);
      radial(angle,6.61,-.74,.185,.056,.072,steel,true);
      if(i<6)indicators[i>>1].radial(angle,6.56,-.74,.185,.056,.045,warm,true);
    }
  }
  indicators.forEach(k=>k.finish());
  const readout=(t:number)=>{
    const remaining=[0,1,2].filter(i=>pigment(i,t)>.5).length;
    counts.forEach((label,i)=>label.visible=i===remaining);
    state.forEach((label,i)=>label.visible=i===(t<154?0:1));
    bars.forEach((bar,i)=>bar.visible=i<remaining);
  };
  const name=plate(parent,'RF   /   13',5.63,2.3,white);
  name.position.set(0,-.89,8.02);
  finish();
  const ring=new T.Group(),ticks=kit(ring);parent.add(ring);
  for(let j=0;j<96;j++){
    const a=j*tau/96;
    ticks.radial(a,grateInner-.73,3.31,.62,.65,.38,j%8?iron:ceramic);
    ticks.radial(a,grateInner-.52,3.34,.42,j%4?.14:.48,.08,j%4?white:warm,true);
  }
  ticks.finish();
  return {ring,readout};
}
