import * as T from 'three';
import { hash2 } from '../util';
import { cos, sin, tau, PI, ramp } from './design';

export const ink='#080f18';
const panel='#101d29', iron='#1d303e', shadow='#344c59', steel='#77939e';
export const ivory='#fff2d5', ice='#c3e5e5', orange='#ff6230', mint='#1bd7b5';
type Point=[number,number,number];

// Opaque facets hide the far edges. Bake the outlines separately so the
// drawing keeps a one-pixel pen even when a column passes very close by.
class Drawing {
  private faces:number[]=[];private fills:number[]=[];
  private edges:number[]=[];private pens:number[]=[];
  private col=new T.Color();
  line(a:Point,b:Point,pen=steel){
    this.edges.push(...a,...b);const {r,g,b:blue}=this.col.set(pen);
    this.pens.push(r,g,blue,r,g,blue);
  }
  face(points:Point[],fill:string,pen=''){
    const {r,g,b}=this.col.set(fill);
    for(let i=2;i<points.length;i++){
      this.faces.push(...points[0],...points[i-1],...points[i]);
      for(let j=0;j<3;j++)this.fills.push(r,g,b);
    }
    if(pen)points.forEach((p,i)=>this.line(p,points[(i+1)%points.length],pen));
  }
  prism(front:Point[],shift:Point,fill:string,pen:string,side=ink,stride=1){
    const back:Point[]=front.map(([x,y,z])=>[x+shift[0],y+shift[1],z+shift[2]]);
    this.face(front,fill,pen);this.face(back,side,pen);
    front.forEach((p,i)=>{
      const j=(i+1)%front.length;
      this.face([p,back[i],back[j],front[j]],side);
      if(pen&&i%stride===0)this.line(p,back[i],pen);
    });
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,fill=panel,pen=steel,a=0){
    const pt=(u:number,v:number):Point=>[x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),z+d/2];
    this.prism([pt(-w/2,-h/2),pt(w/2,-h/2),pt(w/2,h/2),pt(-w/2,h/2)],
      [0,0,-d],fill,pen,fill===panel?ink:fill);
  }
  drum(x:number,y:number,z:number,r:number,d:number,fill:string,pen:string,vertical=false,n=48){
    const pts=Array.from({length:n},(_,i):Point=>{
      const a=tau*i/n;
      return vertical?[x+r*cos(a),y+d/2,z+r*sin(a)]:[x+r*cos(a),y+r*sin(a),z+d/2];
    });
    this.prism(pts,vertical?[0,-d,0]:[0,0,-d],fill,pen,vertical?fill:panel,vertical?2:6);
  }
  ticks(x:number,y:number,z:number,r:number,n:number,step:number,col:string,major=orange){
    for(let i=0;i<n;i++){
      const a=i*tau/n,s=sin(a),c=cos(a),end=r*(i%step?1.033:1.11);
      this.line([x+r*c,y+r*s,z],[x+end*c,y+end*s,z],i%step?col:major);
    }
  }
  add(parent:T.Object3D){
    const geometry=(xyz:number[],colors:number[])=>{
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));return geo;
    };
    if(this.faces.length)parent.add(new T.Mesh(geometry(this.faces,this.fills),new T.MeshBasicMaterial({
      vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2})));
    const lines=new T.LineSegments(geometry(this.edges,this.pens),new T.LineBasicMaterial({vertexColors:true}));
    parent.add(lines);return lines;
  }
}

// The return shot looks back down the machine aisle through the cella.
// Work in the original elevation: y=109 is the top step, z=-434 the
// junction with the last pair of cabinets. The earlier elevation is sealed.
function sanctuary(parent:T.Object3D,d:Drawing){
  d.box(0,102,-363,270,14,142,panel,shadow);
  d.box(0,294,-371,271,28,128,ink,steel);
  for(let i=0;i<12;i++){
    const z=-15-36*i;
    d.line([-95,109.25,z],[95,109.25,z],shadow);
    for(const x of [-68,-21,21,68])d.line([x,109.25,z],[x,109.25,z-36],shadow);
  }
  const doors=[-1,1].map(s=>{
    const accent=s<0?orange:mint;
    // Stepped jambs, a clear opening between the pilasters and a coffered
    // aisle. The floor inlays follow the same gauge as the server rails.
    d.box(147*s,195,-141,207,172,56,ink,shadow);
    d.box(s*110,194,-302,20,170,265,ink,steel);
    d.box(s*47,190,-110,13,162,13,iron,ice);
    d.box(s*42,190,-102,2.5,160,3,ivory,'');
    d.box(s*50,190,-102,3,166,3,accent,'');
    for(let j=0;j<5;j++){
      const z=-182-55*j,x=s*(58+7*j);
      d.drum(x,192,z,11,154,iron,ice,true,16);
      for(const y of [119,264]){
        d.box(x,y,z,30,13,30,panel,ivory);
        d.drum(x,y+(y<190?9:-9),z,13,3,accent,'',true,16);
      }
      d.box(s*51,275,z,103,11,15,iron,ice);
      d.box(s*28,269,z,47,2,5,ivory,'');
      d.box(s*99,191,z,4,148,41,panel,steel);
      for(let i=0;i<5;i++)d.box(s*96,193,z-14+7*i,1,118,1.5,i===2?accent:shadow,'');
      d.box(x,109.5,z,33,.71,34,ink,steel);
    }
    for(let i=0;i<2;i++){
      const x=s*(69-6*i),u=s*(26-5*i);
      d.box(x,109.46,-327,1.4,.48,214,i?steel:accent,'');
      d.face([[x-1,109.7,-220],[x+1,109.7,-220],[u+1,109.7,-166],[u-1,109.7,-166]],i?steel:accent);
      d.box(u,109.46,-84,1.4,.48,164,i?steel:accent,'');
    }
    const hinge=new T.Group(),leaf=new Drawing();parent.add(hinge);
    hinge.position.set(s*39,189,-110);
    leaf.box(-s*19.5,0,0,39,158,4,panel,ivory);
    leaf.box(-s*19.5,0,2.4,33,151,1,iron,steel);
    for(const y of [-49,49]){
      leaf.box(-s*19.5,y,3.4,26,43,1,panel,ice);
      leaf.box(-s*19.5,y,4,13,13,1,ink,accent,PI/4);
      leaf.drum(-s*19.5,y,5,3,2,ivory,'',false,8);
    }
    // Two half rosettes form one compass when the leaves meet.
    for(let j=0;j<24;j++){
      const at=(k:number,r:number):Point=>[-s*(39-r*sin(k*PI/24)),r*cos(k*PI/24),4.6];
      leaf.face([at(j,18),at(j,25),at(j+1,25),at(j+1,18)],j%2?iron:ink,steel);
      leaf.line(at(j,19),at(j,j%3?21:24),j%3?ivory:accent);
      if(j%6===0)leaf.face([at(j,0),at(j,j%12?10:17),at(j+3,5)],ivory);
      if(j%6===5)leaf.face([at(j,0),at(j-2,5),at(j+1,(j+1)%12?10:17)],accent);
    }
    leaf.add(hinge);return {s,hinge};
  });
  d.box(0,274,-107,118,13,22,iron,ivory);
  d.box(0,266,-101,95,3,9,orange,'');
  return (closed:number)=>{
    for(const {s,hinge} of doors)hinge.rotation.y=-s*PI*.5*(1-closed);
  };
}

function portico(parent:T.Object3D,n:number,open=false){
  const d=new Drawing(),half=39*(n-1),span=half+55;
  const close=open?sanctuary(parent,d):undefined;
  if(!open)d.box(0,188,-168,half*1.84,185,110,ink,shadow);
  for(let i=0;i<n-1;i++){
    const x=(i+.5)*78-half;
    if(open&&x===0)continue;
    d.box(x,197,-111,54,156,3,panel,shadow);
    d.face([[x-18,255,-107],[x+18,255,-107],[x+18,185,-107],[x,174,-107],[x-18,185,-107]],iron,steel);
    d.box(x,202,-105,9,9,2,i%2?mint:orange,'',PI/4);
  }
  if(n===8&&!open){
    d.drum(0,190,-95,43,22,ink,ice);d.ticks(0,190,-82,34,36,6,ice,orange);
    d.box(0,187,-84,61,11,8,ivory,'');
  }
  for(let i=0;i<n;i++){
    const x=i*78-half+(open&&i===3?-13:open&&i===4?13:0);
    for(let j=0;j<4;j++){
      if(j&&i&&i!==n-1)continue;
      const z=-30-74*j;
      d.drum(x,192,z,17,154,iron,ice,true,20);
      for(const y of [116,266]){
        d.box(x,y,z,51,11,51,panel,ivory);
        d.drum(x,y+(y<192?9:-9),z,20,5,orange,'',true,20);
      }
      d.box(x,278,z,56,10,56,iron,ice);
    }
    d.box(x,315,-9,18,42,6,iron,ice);
    for(const dx of [-4,4])d.line([x+dx,296,-5],[x+dx,334,-5],ivory);
  }
  for(let i=0;i<5;i++)d.box(0,102-14*i,-146,span*2-40+26*i,14,290+i*14,i===3?iron:panel,ice);
  d.box(0,313,-151,2*span,58,284,panel,ice);
  for(const y of [286,340]){
    d.box(0,y,-150,2*span+17,8,302,iron,ivory);
    d.box(0,y+4,-150,2*span+18,2,303,orange,'');
  }
  d.prism([[-span-10,347,0],[0,443,0],[span+10,347,0]],[0,0,-307],iron,ivory,panel);
  for(const s of [-1,1]){
    const a=-s*Math.atan2(96,span+10);
    d.box(s*(span+10)/2,396,-153,Math.hypot(span+10,96)+14,11,316,panel,ivory,a);
    d.box(s*span*.43,390,6,span*.92,3,2,orange,'',a);
    for(let j=1;j<=16;j++)d.line([0,449,-18*j],[s*(span+10),353,-18*j],steel);
    for(let j=0;j<6;j++){
      const x=s*span*(.18+.101*j);
      d.line([x,352,1],[x,423-Math.abs(x)/span*90,1],steel);
    }
  }
  d.drum(0,384,9,41,14,ink,ivory);d.ticks(0,384,17,32,48,6,steel,ivory);
  for(let j=0;j<8;j++){
    const a=j*PI/4,pt=(l:number,w:number):Point=>[l*sin(a)+w*cos(a),384+l*cos(a)-w*sin(a),19];
    d.face([pt(0,0),pt(8,-3.31),pt(j%2?20:31,0)],ivory);
    d.face([pt(0,0),pt(8,3.31),pt(j%2?20:31,0)],orange);
  }
  d.add(parent);return close;
}

function motor(parent:T.Object3D,accent:string){
  const d=new Drawing(), rotor=new T.Group(),fan=new Drawing();parent.add(rotor);
  d.drum(0,0,-129,137,230,ink,steel);d.drum(0,0,-11,140,19,iron,ice);
  d.drum(0,0,0,130,10,ink,steel);d.ticks(0,0,6,115,120,5,ice,accent);
  for(let j=0;j<12;j++){
    const a=j*PI/6;
    d.box(135*cos(a),135*sin(a),1,5,14,8,j%3?panel:accent,j%3?ice:'',a);
    const pt=(r:number,b:number):Point=>[r*cos(a+b),r*sin(a+b),9];
    fan.prism([pt(28,0),pt(94,.24),pt(109,.50),pt(74,.56),pt(28,.31)],[0,0,-7],j%3?iron:shadow,ice);
    fan.line(pt(81,.32),pt(105,.49),accent);
  }
  for(const [r,z,col] of [[37,12,panel],[29,15,accent],[22,19,ink],[6,22,ivory]] as const)d.drum(0,0,z,r,5,col,ice);
  const pulse=new Drawing();
  for(let i=0;i<60;i++){
    const a=i*tau/60,pt=(r:number):Point=>[r*cos(a),r*sin(a),35];
    pulse.line(pt(121),pt(i%5?128:146),i%5?ice:accent);
  }
  const wave=pulse.add(parent);wave.material.transparent=true;wave.material.depthWrite=false;
  d.add(parent);fan.add(rotor);return {rotor,wave};
}

function suspension(d:Drawing,s:number){
  const col=s<0?orange:mint;
  // The porticoes are carried by pairs of drop cylinders on the same pitch.
  for(let k=0;k<3;k++){
    const x=s*(575+56*k), len=424-k*84;
    for(const z of [-322,12]){
      d.drum(x,-132-len*.5,z,19,len,iron,steel,true,16);
      for(const y of [-176,-len-91]){
        d.box(x,y,z,48,37,48,panel,steel);d.box(x,y-9,z,49,5,49,col,'');
      }
      d.drum(x,-len-158,z,8,90,panel,steel,true,12);
    }
    for(let j=0;j<10;j++)d.box(x,-215-j*12,32,21,4,2,j<7-k*2?col:shadow,'');
    for(let i=0;i<3;i++){
      const y=-520-52*k-15*i;
      d.line([x+6*i,-len-190,-322],[x+6*i,y-185,-322],steel);
      d.line([x+6*i,y-185,-322],[s*218,y-318,-322],shadow);
    }
  }
  for(const z of [-381,-165,20]){
    d.box(s*415,-174,z,290,43,31,iron,steel);
    d.box(s*420,-514,z,305,32,29,panel,steel);
    for(let j=0;j<3;j++)d.box(s*(335+j*82),-550-j*20,z,58,58+40*j,56,panel,shadow);
    for(let j=0;j<5;j++)d.box(s*(323+50*j),-176,z+17,24,5,3,col,'');
  }
  for(let j=0;j<6;j++){
    const z=-410+77*j;
    d.box(s*277,-350,z,30,412,27,iron,steel);
    d.line([s*293,-516,z],[s*293,-181,z+76],ice);
    d.line([s*293,-181,z],[s*293,-516,z+76],steel);
  }
}

function warehouse(d:Drawing,s:number){
  const col=s<0?orange:mint;
  d.box(s*250,-421,-197,45,345,446,panel,steel);
  d.box(s*253,-420,33,56,335,48,iron,ice);
  d.box(s*235,-420,60,10,301,9,ink,steel);
  for(let j=0;j<29;j++)d.box(s*235,-280-10*j,66,j%5?5:10,2,2,j%5?steel:ivory,'');
  for(const y of [-277,-561]){
    d.box(s*258,y,64,43,42,10,panel,ice);d.drum(s*258,y,71,13,7,ink,steel, false,12);
    d.drum(s*258,y,76,6,6,col,'',false,12);
  }
  for(let i=0;i<7;i++){
    const z=19-i*63;
    d.box(s*228,-420,z,21,283,16,iron,steel);
    d.box(s*216,-420,z,4,243,5,i<2?col:'#ff4654','');
    d.box(s*194,-306,z,72,10,17,panel,ice,-s*PI/4);
    if(s>0){
      d.box(0,-282,z,444,18,16,panel,steel);
      d.box(0,-292,z,132,4,11,ivory,'');
    }
  }
  // Loading apron, depth markers and perforated guard rails.
  d.box(s*34,-549,-409,55,14,24,iron,steel);
  for(let j=0;j<3;j++)d.box(s*(25+j*7),-542,-407,6,5,21,ivory,'');
  for(let j=0;j<4;j++)d.box(s*(70+j*8),-551,-409,5,8,18,j%2?ink:col,'');
  for(const x of [177,203]){
    d.box(s*x,-550,33,4,4,729,col,'');
    const u=s*x,v=s*(x===177?70:86);
    d.face([[u-2,-548,-331],[u+2,-548,-331],[v+2,-548,-400],[v-2,-548,-400]],col);
  }
  d.box(s*224,-535,171,8,7,439,ink,ice);
  for(let i=0;i<16;i++){
    const z=377-i*44;
    d.box(s*190,-550,z,12,2,17,i%3?steel:ivory,'');
    if(i<10)d.box(s*224,-547,z,7,30,6,iron,ice);
  }
  for(let j=0;j<3;j++)d.box(s*(203-23*j),-220,47,11,43,5,col,'',-s*.38);
}

function shutters(world:T.Object3D,s:number){
  const leaf=new T.Group(),d=new Drawing();world.add(leaf);
  d.box(0,0,0,227,279,13,panel,ice);
  for(let i=-6;i<=6;i++){
    d.box(0,i*20,7,216,18,2,i%2?panel:iron,shadow);
    d.line([-108,i*20+7,9],[108,i*20+7,9],steel);
  }
  for(const x of [-106,106])d.box(x,0,10,6,270,8,ink,steel);
  for(const y of [-117,117]){
    d.box(0,y,12,205,19,7,ink,steel);
    for(let i=-7;i<=7;i++)d.box(i*12,y,16,7,12,2,i%3===0?orange:shadow,'',-.46*s);
    for(const x of [-96,96])d.drum(x,y,17,3,2,ivory,'',false,8);
  }
  d.box(-s*111,0,14,4,276,4,orange,'');
  for(const y of [-71,0,71])d.box(s*100,y,13,7,33,9,ice,'');
  d.add(leaf);leaf.position.set(s*113,-421,32);return leaf;
}

function draftingGrid(world:T.Object3D){
  const d=new Drawing();
  for(let j=-17;j<=17;j++){
    const x=j*195;
    for(const y of [-940,910]){
      d.line([x,y,1600],[x,y,-3200],'#1a303c');
      d.line([-3600,y,x],[3600,y,x],'#1a303c');
    }
    for(let k=-13;k<=13;k++){
      const y=k*172;
      d.line([x-8,y,-940],[x+8,y,-940],steel);d.line([x,y-8,-940],[x,y+8,-940],steel);
      d.line([x,y,-940],[x+56,y,-940],'#1a333c');
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const x=s*(886+j*245),z=384-j*370;
      d.line([x,-1400,z],[x,1250,z],shadow);
      for(let i=-34;i<=34;i++)d.line([x,i*32,z],[x+s*(i%5?9:36),i*32,z],i%5?shadow:steel);
    }
    for(let j=0;j<4;j++){
      const r=831+j*28;
      for(let k=0;k<144;k++){
        const pt=(i:number):Point=>[s*r*cos(i*PI/144),r*sin(i*PI/144)-209,-402];
        d.line(pt(k),pt(k+(j%2?.42:1)),j===2?steel:shadow);
      }
    }
  }
  d.ticks(0,-209,-402,894,240,10,steel,orange);
  for(let i=0;i<540;i++){
    const x=(hash2(i,7)-.5)*4600,y=(hash2(i,99)-.5)*2700,z=hash2(i,32)*2700-1600;
    d.line([x,y,z],[x,y,z+7+hash2(i,41)*16],i%6?steel:ivory);
  }
  const grid=d.add(world);grid.material.transparent=true;grid.material.depthWrite=false;
  return grid;
}

// Trace the cloud sea in the same pens as the machinery. Two moving banks
// sit in front of the flywheels, a third drifts behind the suspended deck.
function vapour(world:T.Object3D){
  const banks=[-1,1].flatMap(s=>[0,1,2].map(i=>{
    const d=new Drawing(),bank=new T.Group();world.add(bank);
    const p=new T.Shape();
    p.moveTo(-319,0);p.bezierCurveTo(-302,56,-270,62,-228,54);
    p.bezierCurveTo(-231,125,-144,155,-95,106);p.bezierCurveTo(-43,247,165,165,145,68);
    p.bezierCurveTo(211,103,253,56,260,18);p.lineTo(379,18);p.lineTo(379,-62);
    p.lineTo(-131,-62);p.bezierCurveTo(-176,-112,-286,-85,-292,-36);p.lineTo(-388,-36);
    p.lineTo(-388,0);p.closePath();
    const body=new T.Mesh(new T.ShapeGeometry(p,28),new T.MeshBasicMaterial({color:ink,side:T.DoubleSide}));
    bank.add(body);
    const trace=(curve:T.Path,col:string,dy=0)=>{
      const points=curve.getPoints(28);
      for(let j=1;j<points.length;j++){
        const a=points[j-1],b=points[j];d.line([a.x,a.y+dy,1],[b.x,b.y+dy,1],col);
      }
    };
    trace(p,i===2?steel:ice);trace(p,shadow,-8);
    const curl=new T.Path();curl.moveTo(-268,1);curl.lineTo(-120,1);
    curl.bezierCurveTo(-33,1,-39,84,-88,77);curl.bezierCurveTo(-123,72,-105,24,-81,42);
    trace(curl,steel);
    const roll=new T.Path();roll.moveTo(353,8);roll.lineTo(98,8);
    roll.bezierCurveTo(8,8,39,115,92,95);roll.bezierCurveTo(140,70,83,31,81,67);trace(roll,steel);
    for(let k=0;k<26;k++)d.line([-108+k*16,-55,1],[-99+k*16,-43,1],shadow);
    for(let k=0;k<8;k++){
      const y=-106+hash2(k,i)*103,x=hash2(k,51)*220-339;
      d.line([x,y,1],[x+hash2(k,2)*332,y,1],k===0?mint:steel);
    }
    d.add(bank);const size=[.91,1.26,1.83][i];bank.scale.set(s*size,size,1);
    return {bank,s,i};
  }));
  return (t:number)=>{
    for(const {bank,s,i} of banks){
      const rear=i===2, drift=ramp(74.75+.86*i+.16*s,77.94+.6*i+.22*s,t);
      const lift=ramp(71.98,73.76,t);
      bank.visible=t<82.3;
      const x=rear?1020+90*sin(t*.94+s)+1230*ramp(79.4,82.3,t):
        263+97*i+177*lift+drift*1390;
      const y=rear?-110+131*s+57*sin(t+s):-268-214*i-85*lift-160*drift+27*sin(t*1.9+i+s);
      bank.position.set(s*x,y,rear?-535:269+188*i+173*drift);
    }
  };
}

export function acropolis(world:T.Object3D,open=false){
  const d=new Drawing(),grid=draftingGrid(world),drift=vapour(world),close=portico(world,8,open);
  const sides=[-1,1].map(s=>{
    const wing=new T.Group();world.add(wing);portico(wing,4);
    wing.position.set(s*478,46,-116);wing.scale.setScalar(.64);
    const back=new T.Group();world.add(back);portico(back,6);
    back.position.set(s*359,113,-353);back.scale.setScalar(.68);
    d.box(s*475,41,-246,312,50,366,panel,ice);
    d.box(s*361,83,-438,370,113,183,panel,steel);
    for(let i=0;i<3;i++){
      const x=s*(634+26*i),h=216-51*i;
      d.drum(x,h/2,-164,h*.036,h,iron,ice,true,12);
      d.drum(x,h,-164,8,19,i?orange:mint,'',true,12);
    }
    suspension(d,s);warehouse(d,s);
    const mount=new T.Group();world.add(mount);mount.position.set(s*421,-349,59);
    return {s,...motor(mount,s<0?orange:mint),leaf:shutters(world,s)};
  });
  // Datum shared by the steps, the type truss and the suspended machinery.
  d.box(0,6,-212,1410,38,582,panel,ice);
  d.box(0,-71,-218,1380,115,540,ink,shadow);
  for(const y of [-16,-134]){
    d.box(0,y,-205,1446,13,590,iron,ice);
    d.box(0,y,92,1411,3,3,orange,'');
  }
  for(let i=-13;i<=13;i++){
    const x=i*51;
    d.box(x,-75,59,9,106,10,panel,shadow);
    d.line([x,-121,62],[x+51,-24,62],steel);
    d.line([x,-24,62],[x+51,-121,62],shadow);
    d.box(x,8,82,23,7,4,i%4?steel:mint,'');
  }
  for(const s of [-1,1])for(let i=0;i<10;i++){
    const z=53-i*55;
    d.box(s*693,-75,z,10,106,10,panel,steel);
    d.line([s*696,-121,z],[s*696,-24,z-55],ice);
    d.line([s*696,-24,z],[s*696,-121,z-55],steel);
  }
  d.box(0,-208,-183,561,126,441,panel,ice);
  d.box(0,-218,39,488,83,11,ink,steel);
  d.box(0,-266,48,551,6,14,orange,'');
  d.box(0,-582,-170,586,54,511,panel,ice);
  d.box(0,-567,-17,459,27,817,iron,steel);
  for(let i=0;i<22;i++)d.line([-223,-553,388-i*35],[223,-553,388-i*35],shadow);
  for(let j=-16;j<=16;j++)d.box(j*16,-583,91,8,11,4,j%4?steel:orange,'',-.37);
  for(let j=-5;j<=5;j++){
    const h=48+(5-Math.abs(j))*14;
    d.box(j*49,-611-h/2,-190,40,h,366,iron,steel);
    d.box(j*49,-595-h,-4,33,6,8,j%2?mint:orange,'');
    d.box(j*49,-610-h,-190,32,23,354,panel,steel);
  }
  d.add(world);return {sides,grid,drift,close};
}
