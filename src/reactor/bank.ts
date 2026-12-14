import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash2 } from '../util';
import { PI, cos, sin, tau, silk, ramp } from '../sugar/design';
import { mouthRadius, tankAxis, tankHeight, tankRadius } from './layout';
import { ceramic, coal, ice, iron, kit, plate, steel, warm, white, type Pipe } from './works';

type Point=[number,number,number];
function polar(a:number,r:number,y:number,side=0):Point{
  return [sin(a)*r+cos(a)*side,y,cos(a)*r-sin(a)*side];
}

// Bake the cable jackets and service lines together. Only tracer fibres
// use the moving highlights from the six floor runs.
function harness(world:T.Object3D){
  const pieces:T.BufferGeometry[]=[];
  function route(points:Point[],radius:number,finish:string){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const tube=new T.TubeGeometry(path,points.length*5,radius,8,false);
    const tint=new T.Color(finish),rgb=new T.BufferAttribute(new Float32Array(tube.attributes.position.count*3),3);
    for(let j=0;j<rgb.count;j++)rgb.setXYZ(j,tint.r,tint.g,tint.b);
    tube.setAttribute('color',rgb);pieces.push(tube);
  }
  function finish(){
    const mat=new T.MeshPhongMaterial({vertexColors:true,specular:0x748f9e,shininess:48});
    world.add(new T.Mesh(mergeGeometries(pieces),mat));
    pieces.length=0;
  }
  return {route,finish};
}
type Route=ReturnType<typeof harness>['route'];

// Local +Y points away from the hub, +Z faces the floor camera.
function reservoir(world:T.Scene,i:number){
  const a=tankAxis(i),dye=silk[i],body=new T.Group();world.add(body);
  body.position.set(...polar(a,tankRadius,tankHeight));body.rotation.set(PI/2,a,0,'YXZ');
  const {cylinder,box,radial,dome,finish}=kit(body);
  cylinder(0,0,0,2.08,9.6,'#374957');
  for(const s of [-1,1]){
    dome(0,s*4.68,0,2.07,.93,steel);
    cylinder(0,s*4.16,0,2.1,1.12,iron);
    cylinder(0,s*5.41,0,1.53,.4,iron);cylinder(0,s*5.65,0,1.32,.14,coal);
    cylinder(0,s*5.6,0,1.46,.06,dye,true);
    for(const y of [s*4.77,s*3.5]){
      cylinder(0,y,0,2.23,.31,iron);cylinder(0,y+s*.15,0,2.24,.09,steel);
      cylinder(0,y-s*.07,0,2.25,.086,dye,true);
    }
    for(let j=0;j<16;j++)radial(j*tau/16,2.17,s*4.2,.14,.56,.14,j%4?steel:coal);
    // End yokes carry the two longitudinal guard rails clear of the shell.
    box(0,s*5.02,2.23,4.04,.44,.32,white);
    box(0,s*5.02,2.42,2.12,.19,.07,steel);
    for(const side of [-1,1]){
      box(side*2.19,s*5.02,1.74,.34,.45,1.28,white,false,0,-side*.51);
      box(side*2.43,s*5.02,.06,.29,.44,2.36,ceramic);
      box(side*1.95,s*4.93,-.96,1.25,.51,.36,steel);
      cylinder(side*1.73,s*5.02,2.44,.115,.14,iron,false,PI/2);
    }
    box(s*2.39,0,1.16,.16,10.22,.14,ceramic);
    box(s*2.39,0,-.42,.13,10.22,.12,steel);
    box(0,s*3.51,-6.5,1,.4,9.4,iron);box(0,s*3.51,-10.65,1.8,1.3,1,steel);
  }
  for(let j=0;j<16;j++){
    const b=j*tau/16;
    radial(b,2.08,.32,j%4?.05:.28,6.22,.09,j%4?iron:coal);
    if(j%4===0)radial(b,2.14,.34,.11,5.95,.06,dye,true);
    radial(b,2.05,-3.04,.73,.41,.26,ceramic);
  }
  for(const y of [-2.42,-1.92,-1.05,.06,1.48,2.29,2.79]){
    cylinder(0,y,0,2.14,.21,iron);cylinder(0,y,0,2.16,.093,dye,true);
  }
  box(0,.24,2.17,1.38,2.14,.25,iron);
  const id=plate(body,`0${i+1}`,1.88,1.19,coal,ceramic);
  id.position.set(0,.24,2.31);id.rotation.z=sin(a)>0?-PI/2:PI/2;
  finish();
}

function looms(i:number,k:ReturnType<typeof kit>,route:Route,pipe:Pipe){
  const a=tankAxis(i),dye=silk[i];
  // Four independent connector combs per spoke. The two ends are pinned;
  // individual strands fan out and sag between the strain reliefs.
  for(const side of [-1,1])for(const row of [-1,1]){
    const y=-5.24+row*1.96,x=side*1.14,plug=side*.62;
    const sockets=(r:number,h:number,w:number,d:number,col:string,lit=false)=>
      k.box(...polar(a,r,h,x),w,.18,d,col,lit,a);
    k.box(...polar(a,7.58,y,x),1.54,1.34,.74,coal,false,a);
    sockets(7.97,y+.58,1.53,.24,steel);sockets(7.97,y-.58,1.53,.24,steel);
    sockets(8.01,y+.39,1.31,.16,dye,true);
    for(let j=0;j<12;j++){
      const seed=i*48+(side+1)*12+(row+1)*6+j;
      const u=(j%4-1.5)*.3,v=(Math.floor(j/4)-1)*.27;
      const dx=x+u,dy=y+v-.06,end=plug+u*.73,h=tankHeight+row*.56+v*.75;
      const sag=.48+hash2(seed,8)*1.1+(row<0?.83:0),splay=(hash2(seed,9)-.5)*.77;
      const points=[polar(a,11.88,h,end),polar(a,11.37,h,end),
        polar(a,10.73,h-sag*.51,end+.1*side+splay*.43),
        polar(a,9.83,(dy+h)*.5-sag,(dx+end)*.5+splay),
        polar(a,8.78,dy-.65*sag,dx+splay*.5),polar(a,8.2,dy,dx),polar(a,7.7,dy,dx)];
      if(j===2||j===8)pipe(points,.061,dye,hash2(seed,14));
      else route(points,.064+.039*hash2(seed,4),[iron,'#426271',coal,'#112130',steel,dye][j%6]);
      k.box(...polar(a,7.98,dy,dx),.23,.22,.22,j%3?steel:ceramic,false,a);
    }
  }
  for(let j=-2;j<=2;j++){
    const run=[polar(a,22.75,tankHeight,j*.36),polar(a,24.1,tankHeight,j*.36),
      polar(a,25.2,tankHeight+.81,j*.44),polar(a,25.7,-1.5,j*.51),polar(a,26.5,.2,j*.51),polar(a,32,.2,j*.51)];
    if(j===0)pipe(run,.1,dye,i*.22);else route(run,.14,j%2?steel:iron);
  }
}

// Each five-way socket follows the shell. A raised frame leaves a dark
// recess behind the ferrules, visible even when looking along the pipes.
function wallSocket(k:ReturnType<typeof kit>,a:number,side:number){
  const y=-10.86,pitch=.049,width=7.55*pitch;
  for(const s of [-1,1]){
    const end=a+s*2.91*pitch;
    k.radial(end,7.46,y,.29,.94,.32,steel);
    for(const dy of [-.29,.29]){
      k.cylinder(...polar(end,7.64,y+dy),.076,.08,coal,false,PI/2,end);
      k.cylinder(...polar(end,7.69,y+dy),.044,.04,ceramic,false,PI/2,end);
    }
  }
  return (j:number,thick:number,radius:number)=>{
    const b=a+side*(j-2)*pitch;
    k.radial(b,7.4,y,width,.94,.23,coal);
    for(const s of [-1,1])k.radial(b,7.49,y+s*.414,width,.115,.31,steel);
    k.radial(b,7.65,y-.414,.26,.043,.028,j===2?warm:iron,j===2);
    const sleeve=(r:number,w:number,d:number,tint:string)=>
      k.cylinder(...polar(b,r,y),w,d,tint,false,PI/2,b);
    sleeve(7.56,thick+.049,.14,steel);
    sleeve(7.67,thick+.027,.16,coal);
    sleeve(7.751,thick+.045,.065,'#becaca');
    sleeve(7.804,thick+.014,.052,iron);
    return [polar(b,radius,y+.37),polar(b,7.91,y),polar(b,7.43,y)];
  };
}

// Stagger the doglegs in small families so the runs read as installed
// pipework, not independent noise. The upper end stops under the grating.
function wallRuns(k:ReturnType<typeof kit>,route:Route,pipe:Pipe){
  for(let i=0;i<36;i++){
    const a=(i+.44)*tau/36,n=3+Math.floor(hash2(i,71)*3);
    const turn=-22+19*hash2(i,72),bend=(i%2?1:-1)*(.78+hash2(i,73)*1.44);
    k.radial(a,31.82,4.29,4.07,.88,5.39,iron);
    k.radial(a,29.14,4.17,3.78,.24,.16,steel);
    k.radial(a,29.04,4.18,1.43,.094,.08,i%3?ceramic:warm,true);
    for(let j=0;j<n;j++){
      const b=a+(j-(n-1)/2)*.022,r=30.18+hash2(i,74)*1.1-j*.09;
      const h=turn+.53*j,thick=j===0?.36:.115+.131*hash2(j,i);
      route([polar(b,r,4.92),polar(b,r,h+2),polar(b,r-.2,h+.76),polar(b,r-.65,h,bend*.52),
        polar(b,r-.95,h-.6,bend),polar(b,r-.95,h-1.9,bend),polar(b,r-.95,-36.86,bend)],
        thick,[steel,iron,'#465965','#83513c',iron][j]);
      for(const y of [h+3.1,3.71]){
        k.cylinder(...polar(b,r,y),thick+.065,.27,coal);
        k.cylinder(...polar(b,r,y+.11),thick+.076,.053,(i+j)%7?steel:warm,(i+j)%7===0);
      }
    }
  }
  for(let i=0;i<6;i++)for(const side of [-1,1]){
    const a=i*PI/3+side*.171,connect=wallSocket(k,a,side);
    for(let j=0;j<5;j++){
      const b=a+side*(j-2)*.035,r=8.13+.22*hash2(i,j+14);
      const h=-1.8+j*.31+hash2(i,7),offset=side*(.65+.23*hash2(i,22));
      const thick=j===0?.15:.072+.042*hash2(i,j+8);
      const line=[polar(b,mouthRadius+.66,3.54),polar(b,mouthRadius+.66,3.19),
        polar(b,mouthRadius+.15,2.59),polar(b,r,1.05),polar(b,r,h+.55),
        polar(b,r,h,offset*.41),polar(b,r,h-.4,offset),polar(b,r,-7.61+j*.12,offset),
        polar(b,r,-8.09+j*.1,offset*.48),polar(b,r,-8.53,0),polar(b,r,-9.84),...connect(j,thick,r)];
      if(j===2)pipe(line.reverse(),thick,silk[i],side*.45,true);
      else route(line,thick,[steel,iron,coal,ceramic,steel][j]);
      if(j===2){
        for(const y of [-2.38,-6.81])k.box(...polar(b,r+.17,y,offset),1.6,.18,.16,iron,false,b);
        k.radial(b,mouthRadius+.85,3.52,2.03,.18,.23,steel);
        k.radial(b,mouthRadius+.98,3.51,1.02,.069,.06,ice,true);
      }
    }
  }
}

// Two polygonal galleries under the deck. The inner chords leave both
// moving grates clear, even when the camera is banking through the slots.
function galleries(k:ReturnType<typeof kit>){
  const silver='#99a8ac',amber='#ffc47b';
  for(let j=0;j<12;j++){
    const a=j*PI/6;
    for(const [inner,outer,y] of [[16.5,21.6,-2.45],[22.9,27.2,-7.85]]){
      const mid=(inner+outer)/2,span=(outer-inner),width=mid*Math.tan(PI/12);
      for(const r of [inner,outer]){
        const w=2*r*Math.tan(PI/12);
        k.radial(a,r,y,w+.14,1.13,.51,iron);
        k.radial(a,r,y-.62,w+.14,.13,.68,steel);
        k.radial(a,r-.32,y-.4,w,.14,.07,silver);
        for(let n=-4;n<=4;n++)k.box(...polar(a,r,y-.71,n*w/10),.52,.07,.18,coal,false,a);
      }
      k.radial(a+PI/12,mid/cos(PI/12),y,.31,.62,span+.43,steel);
      for(const s of [-1,1]){
        const x=s*width*.5;
        k.box(...polar(a,mid,y-.36,x),.31,.38,Math.hypot(width,span),steel,false,a+s*Math.atan2(width,span));
        k.box(...polar(a,mid,y-.57,x),.12,.07,Math.hypot(width,span),silver,false,a+s*Math.atan2(width,span));
        k.box(...polar(a,outer,y-.78,s*width),1.16,.21,.98,steel,false,a);
        for(const offset of [-.27,.27])k.cylinder(...polar(a,outer,y-.91,s*width+offset),.1,.11,coal);
      }
      k.radial(a,inner,y-.78,1.42,.22,1.05,steel);
      k.radial(a,inner,y-.91,.57,.09,.42,iron);
    }
    // Twin recessed work lights, seen through the webs rather than painted on top.
    k.radial(a,18.7,.46,9.96,1.16,3.24,iron);
    k.radial(a,18.7,-.14,9.31,.21,2.46,coal);
    k.radial(a,18.7,1.05,9.61,.055,2.94,coal,true);
    for(let v=-13;v<=13;v++){
      k.box(...polar(a,18.69,1.1,v*.34),.119,.11,2.58,iron,false,a);
    }
    for(const side of [-1,1]){
      k.box(...polar(a,18.7,-.28,side*2.31),3.68,.15,1.33,j%3?ceramic:amber,true,a);
      for(let n=-2;n<=2;n++)k.box(...polar(a,18.7,-.4,side*2.31+n*.72),.08,.12,1.39,iron,false,a);
      k.box(...polar(a,24.3,-3.58,side*3.71),3.51,.69,1.12,iron,false,a);
      k.box(...polar(a,24.3,-3.95,side*3.71),2.94,.13,.48,amber,true,a);
      k.box(...polar(a,23.2,-3.58,side*3.71),.32,.48,2.67,steel,false,a);
    }
    const b=a+PI/12;
    k.radial(b,22.74,-1.65,.71,12.93,.82,iron);
    k.radial(b,23.17,-1.65,.24,12.93,.14,steel);
    k.box(...polar(b,25.53,-5.47),.48,.54,7.63,steel,false,b,.76);
    k.radial(b,27.95,-8.15,.73,1.24,4.95,iron);
  }

  // Recessed ports on the curved service wall. Leave a chase between
  // cassettes to expose the irregular vertical pipe bundles behind them.
  for(let j=0;j<24;j++){
    const a=j*PI/12;
    k.radial(a,28.25,-12.56,6.57,9.67,.58,iron);
    k.radial(a,27.93,-12.58,5.98,8.99,.19,steel);
    k.radial(a,27.76,-12.58,5.76,8.54,.24,iron);
    k.radial(a,27.96,-17.38,6.72,.41,.95,steel);
    for(const s of [-1,1]){
      k.box(...polar(a,27.84,-12.52,s*3.13),.18,9.42,.4,j%3?'#9c733c':silver,false,a);
      k.box(...polar(a,29.7,-17.24,s*2.37),.52,.62,4.61,iron,false,a);
    }
    for(let row=0;row<4;row++)for(const side of [-1,0,1]){
      const y=-9.6-row*1.98,x=side*1.86;
      const port=(r:number,w:number,h:number,col:string)=>k.cylinder(...polar(a,r,y,x),w,h,col,false,PI/2,a);
      port(27.31,.79,.86,coal);port(26.87,.76,.21,silver);
      port(26.74,.61,.09,coal);port(26.68,.45,.06,'#485862');
    }
  }
}

// The six locking dogs slide over a fixed flange. Only their tapered
// noses move; the pivots and the flexible return lines stay on the casing.
function locks(world:T.Scene,k:ReturnType<typeof kit>,route:Route){
  const alloy='#abb7b9',ivory='#fff1c9';
  k.cylinder(0,-12.65,0,7.64,.44,iron);k.cylinder(0,-12.94,0,7.39,.21,alloy);
  k.cylinder(0,-13.07,0,7.01,.08,iron);
  for(let i=0;i<72;i++){
    const a=i*tau/72;
    k.cylinder(...polar(a,7.21,-13.08),.09,.15,i%3?iron:ceramic);
    if(i%3===0)k.radial(a,7.5,-12.12,.6,1.01,.43,steel);
  }
  const nose=new T.Group(),n=kit(nose);
  const shape=new T.Shape();
  shape.moveTo(-.31,2.36);shape.lineTo(.31,2.36);shape.lineTo(.65,3.34);
  shape.lineTo(.65,4.24);shape.lineTo(-.65,4.24);shape.lineTo(-.65,3.34);shape.closePath();
  const jaw=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.37,bevelSize:.078,bevelThickness:.1,bevelSegments:2}),
    new T.MeshPhongMaterial({color:ivory,specular:0xb8bcc0,shininess:44}));
  jaw.rotation.x=PI/2;jaw.position.y=-14.21;nose.add(jaw);
  n.box(0,-14.44,2.32,.57,.46,.34,steel);
  n.box(0,-14.74,3.41,.34,.14,1.31,ceramic);
  for(const s of [-1,1]){
    n.cylinder(s*.38,-14.37,4.96,.127,2.04,alloy,false,PI/2);
    n.cylinder(s*.44,-14.7,3.97,.086,.12,iron);
  }
  n.finish();
  const sliders:T.Group[]=[];
  for(let i=0;i<6;i++){
    const a=i*PI/3;
    k.radial(a,6.48,-13.32,2.57,.56,3.69,iron);
    k.radial(a,6.43,-13.66,2.26,.26,3.63,alloy);
    k.radial(a,5.37,-13.91,1.72,.36,5.21,coal);
    k.radial(a,6.64,-14.27,1.52,.84,2.38,ivory);
    k.radial(a,7.99,-14.21,.98,.61,.52,steel);
    k.radial(a,6.63,-14.73,.59,.16,1.74,alloy);
    k.radial(a,6.27,-14.87,1.31,.16,.41,ceramic);
    k.radial(a,7.36,-14.86,.67,.12,.17,warm,true);
    for(const s of [-1,1]){
      k.box(...polar(a,5.91,-14.11,s*.86),.19,.24,3.55,alloy,false,a);
      k.box(...polar(a,6.69,-14.55,s*.69),.34,.36,.93,ceramic,false,a);
      for(const r of [5.79,7.48])k.cylinder(...polar(a,r,-14.7,s*.56),.102,.11,iron);
      const run=[polar(a,6.43,-14.4,s*.72),polar(a,6.21,-14.46,s*1.18),
        polar(a,5.28,-14.23,s*1.51),polar(a,4.94,-14.04,s*1.38),polar(a,4.73,-13.82,s*.75)];
      route(run,.064,s>0?iron:'#a0613c');
    }
    const slider=nose.clone();slider.rotation.y=a;world.add(slider);sliders.push(slider);
  }
  return (t:number)=>{
    const close=ramp(132.03,132.345,t)-ramp(132.76,133.15,t);
    sliders.forEach((slider,i)=>slider.position.set(...polar(i*PI/3,1.16*(1-close),0)));
  };
}

export function tankBank(world:T.Scene,pipe:Pipe){
  const k=kit(world),cable=harness(world);
  for(let i=0;i<6;i++){
    reservoir(world,i);looms(i,k,cable.route,pipe);
  }
  const engage=locks(world,k,cable.route);
  galleries(k);wallRuns(k,cable.route,pipe);cable.finish();k.finish();
  return engage;
}
