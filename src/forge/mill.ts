import * as T from 'three';
import { kit, plate, coal, iron, steel, ceramic, ice, warm, white } from '../reactor/works';
import { sin, cos, PI, tau, silk, ramp } from '../sugar/design';
import { indexer, crossSlide, pressGuides, collars } from './drives';
import { lerp } from '../util';

export const bendX=14, glazeX=28, stampX=42;
export const jawStops=[104.654,105.153,106.209] as const;

// The carriages accelerate into the stops. Only their return is eased.
// A unilateral bounce keeps the leading edges from interpenetrating.
function glazeGap(t:number,j:number){
  const hit=jawStops[j],clamp=jawStops[2],age=Math.max(0,t-hit),contact=Math.max(0,t-clamp);
  const enter=ramp(hit-.44,hit+.18,t);
  const catchup=t<hit?enter**2/ramp(hit-.44,hit+.18,hit)**2:1;
  const pull=1.67*ramp(hit+.053,105.72,t);
  const feed=1.86+pull+.204*Math.exp(-age*16)*Math.max(0,sin(48*age));
  const close=Math.min(1,Math.max(0,(t-105.732)/(clamp-105.732)));
  const strike=feed*(1-close**1.87)+.263*Math.exp(-contact*15)*Math.abs(sin(43*contact));
  return lerp(lerp(3.76,strike,catchup),3.76,ramp(clamp+.14,106.92,t));
}
export function group(parent:T.Object3D,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}

function bay(world:T.Object3D){
  const k=kit(world);
  k.box(21,-9,0,96,.35,60,coal);
  for(let i=-4;i<=18;i++){
    const x=i*3.5;
    k.box(x,0,-14,3.47,27,.6,coal);
    for(let j=-3;j<=3;j++){
      k.box(x,j*3.4,-13.5,2.91,2.95,.47,iron);
      k.box(x,j*3.4+1.04,-13.22,1.63,.079,.23,(i+j)%3?steel:ice,true);
    }
    for(const z of [-8.2,-4.5]){
      k.box(x,0,z,.38,23,.56,steel);
      for(const s of [-1,1]){
        k.box(x,s*5.91,z+.54,3.51,.42,.75,iron);
        k.box(x,s*5.9,z+.94,2.78,.059,.083,i%4?ice:warm,true);
        k.box(x,s*4.68,z,.28,4.21,.38,iron,false,0,0,1.04*s);
        for(let j=0;j<6;j++)k.box(x,s*(6.38+j*.4),z,.18,.18,1.16,steel);
      }
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const y=side*(5.28+.32*i);
      k.axle(21,y,-2.67,.131,72,i===2?warm:i===5?ice:steel,i===5);
      for(let j=-1;j<10;j++)k.axle(j*7,y,-2.67,.17,.16,iron);
    }
    for(let i=0;i<4;i++){
      const z=-8+i*5;
      k.box(21,side*9,z,82,.9,.74,iron);
      k.box(21,side*8.5,z,82,.09,.24,white,true);
    }
  }
  k.finish();
}

// A roll has a radial index, recessed end caps and an independent driven rim.
function roll(parent:T.Object3D,y:number,s:number){
  const shaft=group(parent,0,y),k=kit(shaft),col=s>0?warm:ceramic;
  k.axle(0,0,0,1.53,7.48,iron);
  for(let i=0;i<32;i++){
    const a=i*tau/32;
    k.box(0,1.53*cos(a),1.53*sin(a),7.21,.018,i%8?.012:.088,i%8?steel:col,true,0,a);
  }
  for(const v of [-1,1]){
    for(const [x,r,w,c] of [[3.76,1.61,.18,col],[3.89,1.43,.13,coal],[4,1.13,.14,steel],[4.13,.67,.2,iron],[4.32,.42,.7,ceramic]] as const)
      k.axle(x*v,0,0,r,w,c);
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      k.axle(v*4.08,.91*cos(a),.91*sin(a),.07,.08,i%4?coal:ice,true);
    }
  }
  k.finish();collars(shaft);return shaft;
}

function gears(parent:T.Object3D,x:number,y:number,z:number,r:number,count:number){
  const g=group(parent,x,y,z),k=kit(g);g.scale.setScalar(r);
  for(const [radius,depth,color] of [[.93,.27,steel],[.83,.29,iron],[.66,.32,coal],[.35,.37,steel],[.24,.42,iron]] as const)
    k.cylinder(0,0,0,radius,depth,color,false,PI/2);
  for(let i=0;i<count;i++){
    const a=i*tau/count;
    k.box(.94*cos(a),.94*sin(a),0,.17,2.78/count,.25,steel,false,0,0,a);
    k.box(.75*cos(a),.75*sin(a),.157,.082,.022,.01,i%3?white:warm,true,0,0,a);
    if(!(i%3)){
      k.box(.5*cos(a),.5*sin(a),.149,.41,.128,.074,iron,false,0,0,a);
      k.cylinder(.49*cos(a),.49*sin(a),.19,.037,.03,ceramic,false,PI/2);
    }
  }
  k.finish();return g;
}

// Carry the six strands through the nip. The three selected bands arc up
// behind the head, then descend into the first forming block.
function feed(world:T.Object3D){
  const clock={value:0},flutter={value:0};
  silk.forEach((color,i)=>{
    const x=(i-2.5)*.87,h=(i-2.5)*.48;
    const path=[[x,0,19],[x,0,10],[x,0,3],[x,0,0],[x,0,-2.5],[x+.55,2.96,-3.27],
      [2.99,4.46+h,-2.85],[6.57,3.48+h,.06],[9.45,3.78+h,.24]];
    if(i%2)path.push([12,5.9+h,-1.1],[18,6.22+h,-1.67],[33,6.22+h,-1.6],[40,5.79+h,-1.68]);
    else {
      const u=bendX+.44+(1-i/2)*.78;
      path.push([u-.74,3.51+h*.26,.13],[u,2.47,.06],[u,1.76,.02]);
    }
    const curve=new T.CatmullRomCurve3(path.map(point=>new T.Vector3(...point)));
    const geo=new T.TubeGeometry(curve,280,1,12,false);
    const pos=geo.getAttribute('position');
    for(let j=0;j<=280;j++){
      const u=j/280,p=curve.getPointAt(u),tangent=curve.getTangentAt(u);
      const incoming=p.z>0&&p.x<3.5;
      const flat=incoming?ramp(4.7,.56,p.z):1;
      const right=p.z>-2.43&&p.x<3.5&&p.y<1?new T.Vector3(1,0,0):new T.Vector3(-tangent.y,tangent.x,0).normalize();
      const up=new T.Vector3().crossVectors(right,tangent).normalize();
      for(let l=0;l<=12;l++){
        const a=l*tau/12;
        const v=p.clone().addScaledVector(right,cos(a)*lerp(.202,.299,flat)).addScaledVector(up,sin(a)*lerp(.202,.058,flat));
        pos.setXYZ(j*13+l,v.x,v.y,v.z);
      }
    }
    const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{clock,flutter,dye:{value:new T.Color(color)},lane:{value:i},lengthM:{value:curve.getLength()}},
      vertexShader:`uniform float clock,flutter,lane,lengthM; varying vec2 v;
        void main(){v=vec2(uv.x*lengthM,uv.y); vec3 p=position;
          if(p.z>0.&&p.x<3.5){float f=smoothstep(.2,5.,p.z)*smoothstep(.0,.64,flutter); p.y+=f*flutter*sin(v.x*1.13-5.*clock+lane*.44);
            p.x+=f*(.31*sin(v.x-clock)+p.z*.024*(lane-2.5));}
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:`uniform float clock,lane;uniform vec3 dye;varying vec2 v;
        void main(){float stripe=fract(v.x*.31-clock*2.09+lane*.12);
          float g=smoothstep(.69,.97,stripe);float edge=abs(cos(v.y*6.28318));
          vec3 c=dye*(1.27-.59*edge)+vec3(.47)*g+.38*smoothstep(.9,.97,edge);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`});
    world.add(new T.Mesh(geo,mat));
  });
  return (t:number,drive:number,kick:number)=>{clock.value=t+drive*.086;flutter.value=(.54+kick*.29)*ramp(94.47,94.87,t);};
}

function rollers(world:T.Object3D){
  const upper=roll(world,1.64,1),lower=roll(world,-1.64,-1),k=kit(world);
  const wheels=[-1,1].map(s=>{
    k.box(4.95*s,0,0,1.41,8.7,1.87,ceramic);
    k.box(4.95*s,0,1,.97,7.8,.23,coal);
    for(let j=0;j<14;j++)k.box(4.95*s,-3.36+j*.29,1.128,.61,.106,.062,j<11?ice:warm,true);
    k.cylinder(4.95*s,4.94,0,.38,1.18,steel);
    k.box(4.95*s,5.74,0,1.58,.58,1.89,warm);
    plate(world,s<0?'RF':'13',.84,.74,white).position.set(4.95*s,2.49,1.14);
    return gears(world,6.09*s,-1.99,1.08,2.25,36);
  });
  k.finish();
  return (t:number,drive:number)=>{
    upper.position.y=1.62+.82*(1-ramp(95.17,95.433,t));
    upper.rotation.x=-2.35*t-.36*drive;lower.rotation.x=-upper.rotation.x;
    wheels.forEach((g,i)=>g.rotation.z=(i-.5)*upper.rotation.x);
  };
}

function turret(world:T.Object3D,x:number,index:number){
  const mount=group(world,x),k=kit(mount),wheel=group(mount,0,0,-.68),d=kit(wheel);
  const r=index===2?4.76:3.97;
  k.box(0,0,-2.61,11.43,10.28,1.8,iron);
  k.box(0,0,-1.68,10.72,9.8,.12,coal);
  for(const s of [-1,1]){
    k.box(5.55*s,0,-1.35,.53,17,1.55,steel);
    k.box(5.55*s,0,-.53,.12,10,.14,ice,true);
    for(let i=-5;i<=5;i++){
      k.box(4.66*s,i*.76,-1.53,.77,.61,.28,iron);
      k.cylinder(4.76*s,i*.76,-1.32,.099,.23,steel,false,PI/2);
    }
  }
  for(const [size,z,c] of [[r+.24,-.61,steel],[r+.16,-.58,coal],[r,-.55,iron],[r-.22,-.47,coal],[r-.34,-.43,steel],[r-.42,-.37,iron],[r-.61,-.33,coal]] as const)
    d.cylinder(0,0,z,size,.94,c,false,PI/2);
  for(let i=0;i<144;i++){
    const a=i*tau/144;
    const mark=(rad:number,w:number,h:number,z:number,col:string)=>d.box(rad*cos(a),rad*sin(a),z,w,h,.04,col,true,0,0,a);
    mark(r-.12,i%6?.086:.204,.038,-.047,i%6?steel:ice);
    if(i%3)mark(r-.49,.074,.114,.124,i%9?warm:white);
    if(!(i%12)){
      mark(r-.91,.64,.04,.16,steel);
      d.cylinder((r+.09)*cos(a),(r+.09)*sin(a),.018,.064,.1,ceramic,false,PI/2);
    }
  }
  for(let i=-6;i<=6;i++){
    const l=Math.sqrt((r-.87)**2-(i*.44)**2);
    d.box(i*.44,0,.16,.009,2*l,.01,iron,true);
    d.box(0,i*.44,.16,2*l,.009,.01,iron,true);
  }
  k.finish();d.finish();
  const advance=indexer(mount,wheel,r,index);
  const cogs=[-1,1].map(s=>gears(mount,4.47*s,s*3.93,-.69,1.23,24));
  return (t:number)=>{
    wheel.rotation.z=advance(t);
    cogs.forEach(g=>g.rotation.z=-3*wheel.rotation.z);
  };
}

// A carriage carries both the tooling and its painted type. The long rods
// disappear back into the sleeves as the slides separate.
function jaw(parent:T.Object3D,s:number,w:number,y:number,warning?:T.MeshStandardMaterial){
  const g=group(parent,0,y,.49),k=kit(g);
  k.box(0,0,0,w,1.96,.89,iron);
  k.box(0,0,.45,w-.16,1.66,.11,coal);
  k.box(-s*(w/2-.041),0,0,.111,2.06,1.08,ceramic);
  for(const b of [-1,1]){
    if(warning){
      const band=new T.Mesh(new T.BoxGeometry(w,.143,.14),warning);
      band.name='Press | warning rail';band.position.set(0,b*.964,.434);g.add(band);
    }else k.box(0,b*.964,.434,w,.143,.14,warm);
    k.box(0,b*.814,.5,w-.22,.026,.043,ice,true);
    for(let i=0;i<12;i++)k.box((i-5.5)*w/13,b*.975,.518,.085,.151,.03,coal,true,0,0,-.55);
  }
  k.finish();return g;
}

// The feeder crops the blanks above the fold. The three dies reciprocate
// against the same straight ends that were delivered by the top guides.
function cutter(world:T.Object3D){
  const blade=group(world,bendX+.44,1.81,.21),k=kit(blade);
  k.box(0,.04,0,2.93,.49,.48,steel);
  k.box(0,-.19,.246,2.72,.11,.067,ceramic);
  for(let i=-7;i<=7;i++)k.box(i*.18,.064,.25,.089,.224,.031,i%2?warm:coal,true,0,0,-.39);
  for(const s of [-1,1]){
    k.box(1.477*s,0,.02,.34,.74,.76,iron);
    k.cylinder(1.477*s,0,.4,.093,.073,ice,true,PI/2);
  }
  k.finish();
  return (t:number)=>{
    blade.position.y=1.87+.5*(1-ramp(97.06,97.43,t));
    blade.position.z=.21-.13*ramp(97.36,97.53,t);
  };
}

export function mill(world:T.Object3D){
  bay(world);
  const warning=new T.MeshStandardMaterial({name:'Press | warning enamel',color:warm,metalness:.42,roughness:.32});
  const paint=warning.color.clone();
  const wire=feed(world),nip=rollers(world),cut=cutter(world),tables=[bendX,glazeX,stampX].map((x,i)=>turret(world,x,i));
  const stages=[bendX,glazeX,stampX].map((x,i)=>{
    const root=group(world,x);
    const w=i===2?4.42:3.75;
    const slides=[-1,1].map(s=>jaw(root,s,w,i===0?-.64*s-.58:i===1?-.38*s:0,
      i===2&&s>0?warning:undefined));
    const guides=slides.map((slide,j)=>crossSlide(root,slide,j?1:-1,w,slide.position.y));
    return {slides,w,guides};
  });
  const hammer=group(world,stampX),k=kit(hammer);
  k.box(0,0,0,8.46,2.18,2.72,ceramic);
  k.box(0,-1.14,0,8.13,.28,2.13,steel);
  k.box(0,0,1.39,7.94,1.72,.12,coal);
  for(const s of [-1,1]){
    k.cylinder(s*2.67,4.38,0,.44,7.04,steel);
    k.cylinder(s*2.67,2.28,0,.7,2.01,iron);
    k.cylinder(s*2.67,1.45,0,.76,.26,warm);
    k.box(3.91*s,0,1.49,.077,1.67,.08,ice,true);
  }
  pressGuides(world,hammer);
  const die=group(hammer,0,0,1.48);
  const face=kit(die);
  for(const s of [-1,1])for(let i=0;i<7;i++){
    const x=s*(1.68+i*.305);
    for(const b of [-1,1])face.box(x,b*.326,0,.159,.716,.035,(i%3===0)?warm:steel,true,0,0,-b*s*.43);
  }
  face.finish();plate(die,'013',2.35,1.38,white);
  k.finish();
  return {stages,hammer,update(t:number,drive:number,kick:number){
    const dim=ramp(108.225,108.381,t)*(1-ramp(108.78,109.11,t));
    warning.color.copy(paint).multiplyScalar(1-.39*dim);
    wire(t,drive,kick);nip(t,drive);cut(t);tables.forEach(run=>run(t));
    die.visible=t<109.42||t>110.31;
    die.scale.y=1-ramp(109.25,109.42,t)+ramp(110.31,110.435,t);
    const stroke=(a:number,b:number,c:number)=>ramp(a,b,t)*(1-ramp(b+.055,c,t));
    stages.forEach(({slides,w,guides},i)=>slides.forEach((g,j)=>{
      const s=j?1:-1;
      let gap=0;
      if(!i)gap=2.18-1.36*stroke(97.56+.52*j,97.95+.55*j,98.48+.55*j)-.58*stroke(99.06,99.43,99.84);
      else if(i===1)gap=glazeGap(t,j);
      else gap=5.12-2.98*stroke(107.15+.47*j,107.72+.47*j,109.46)-3.14*ramp(109.38,109.86,t)-1.98*ramp(110.31,110.82,t)+2.18*ramp(111.39,111.553,t)+3.02*ramp(112.092,112.248,t);
      // Fold idle jaws back into the side rails so the carriage can pass.
      const park=i===0?ramp(100.14,100.45,t):i===1?1-ramp(100.37,100.67,t)+ramp(106.36,106.75,t):1-ramp(106.97,107.43,t);
      g.visible=park<1;
      g.position.z=.49+.36*ramp(110.26,110.68,t)-2.5*park;
      g.scale.x=1-park;
      gap+=(w+.31)*park;
      g.position.x=s*(w/2+Math.max(.005,gap));
      guides[j]();
    }));
    hammer.position.set(stampX,7.3-2.36*ramp(108.7,109.28,t)-2.67*ramp(109.99,110.239,t)-2.3*ramp(111.11,111.393,t)+7.33*ramp(111.405,111.564,t),2.48+.29*ramp(110.31,110.84,t));
  }};
}
