import * as T from 'three';
import { LINES } from './data';
import type { Ctx } from './draw';
import { paperCity } from './paperCity';
import { camera } from './core/motion';
import { land, rhythm } from './rhythm';
import { type } from './spectrum';
import { flightRenderer, offlineExposure } from './starFlight';
import { cloudCity } from './scenes/storybook';
import { acropolis, ice, ink, ivory, mint, orange } from './sugar/acropolis';
import { cos, mod, ramp, silk, sin } from './sugar/design';
import { H, W } from './util';
import { entrance } from './reactor/approach';
import { warehouseGate } from './reactor/gates';

const cue=(line:number,i:number)=>LINES[line].words[i].start;
// Consonants of GREAT and THINGS precede the transcript's vowel marks.
const rotorHit=(s:number)=>s<0?77.025:77.385;
type Hall=(c:Ctx,t:number)=>void;

// Eye, aim, roll, vertical lens angle, optional speed ramp to the next mark.
// The first pose registers the temple's spillway to the paper city.
const keys=[
  [71.91, 0,200,1226,    0,200,0,       0,49],
  [72.19, -70,230,1130, -51,239,0, .036,48],
  [72.64, 154,267,988,   79,247,0,-.059,47],
  // Skim the pediment, then cross the cornice on ALLURING / DECOR.
  [73.06, 213,454,450, -123,370,26,-.146,39,.32],
  [73.61,  70,387,321, -104,323,12,-.062,41,.86],
  [74.15,  36,283,285,  152,311,12, .096,42,.72],
  [74.84,-453,301,481, -245,224,35, .194,51,.49],
  [75.22,-566,178,334, -362,152,45, .056,45,.82],
  // Dive to the truss and read along it before dropping onto the left rotor.
  [75.64,-538,  3,571,  -97,-65,94,-.127,53,.27],
  [76.04,-187,-94,667,   39,-76,95,-.032,47,.83],
  [76.43,-533,-259,568,-396,-186,224,-.123,44,.25],
  [76.84,-506,-280,582,-306,-204,224,-.051,46,.62],
  [77.115,-518,-373,556,-402,-344,254,-.103,46,.94],
  [77.465, 235,-446,567, 386,-348,254, .121,44,.88],
  [77.85, 238,-371,469,  12,-224,60, .086,44,.53],
  [78.29, 108,-121,585, -48,  5,136,-.082,46,.56],
  // Land the whole word on its downbeat; pull out on the sustained syllables.
  [78.57,  53, -62,857,   0,-55,95,-.033,49,.58],
  [79.12, 315,  51,1374,  0,-75,64, .041,52,.84],
  [79.83, -80, 281,542,-139,228,55,-.092,44,.46],
  [80.36,-288, 153, 712,  4,151,39,-.093,49],
  [80.78,-168,  87, 670, 42,108,53,-.048,50],
  [81.34, 177,-173, 795,-198,-229,127,.106,55],
  [81.78, 349,-311,1025, 73,-309,142,.045,54],
  [82.31, 188,-430,1015,  8,-345,110,-.045,54],
  [82.87,   8,-431, 651,  4,-291,44,-.065,50],
  [83.61,-156,-438, 598,-14,-321,44,.092,50],
  [84.32,-211,-407, 589,-22,-335,41,.064,51],
  ...entrance,
];
const flight=new T.CubicInterpolant(keys.map(k=>k[0]),keys.flatMap(k=>k.slice(1,9)),8);

// Keep a little forward motion on the vowel. Spend the rest of the distance
// between accents, opening the shutter only during that travel.
function track(cam:T.PerspectiveCamera,t:number,kick:number){
  const i=keys.findIndex(k=>k[0]>t)-1;
  const strength=keys[i]?.[9]??0;
  let time=t,span=0;
  if(strength){
    const a=keys[i][0],dt=keys[i+1][0]-a,p=(t-a)/dt;
    const sweep=ramp(.12,.94,p);
    time+=strength*dt*(sweep-p);
    span=.007*strength*4*sweep*(1-sweep);
  }
  const [x,y,z,tx,ty,tz,bank,lens]=flight.evaluate(time);
  cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);cam.rotateZ(bank);
  cam.fov=lens-.45*kick*ramp(73,74,t)*(1-ramp(85.45,85.91,t));cam.updateProjectionMatrix();
  return span;
}

// Three offset impressions slam into register. Crop a single typesetting so
// the travelling slices join without changing kerning, even at an oblique angle.
function lettering(world:T.Scene,sides:ReturnType<typeof acropolis>['sides']){
  const tracks:((t:number)=>void)[]=[];
  function word(parent:T.Object3D,text:string,at:number,until:number,x:number,y:number,z:number,
    w:number,h:number,color:string,back=false){
    const sheet=document.createElement('canvas');sheet.width=Math.ceil(w*2.5);sheet.height=Math.ceil(h*2.5);
    const c=sheet.getContext('2d')!,cx=sheet.width/2,cy=sheet.height/2;
    const accent=color===orange?ivory:color===ivory?orange:ice;
    if(back){
      c.fillStyle=ink;c.fillRect(0,0,2*cx,2*cy);
      c.fillStyle=accent;
      for(const j of [0,1])for(const k of [0,1]){
        c.fillRect(2*cx*j,(2*cy-4)*k,(1-2*j)*cy*.44,4);
        c.fillRect((2*cx-4)*j,2*cy*k,4,(1-2*k)*cy*.44);
      }
    }
    const width=cx*1.89,height=cy*(back?1.62:1.78);
    if(text==='?'){
      // Keep the hook and the square stop separate across the shutter slats.
      const mark=new Path2D('M8 53V45Q8 7 50 7Q92 7 92 43Q92 63 74 76L65 83Q61 86 61 93V99H37V90Q37 74 50 64L60 56Q66 51 66 43Q66 30 50 30Q34 30 34 46V53Z M36 114H62V140H36Z');
      c.scale(cx/50,cy/74);c.lineJoin='round';c.lineWidth=5;c.strokeStyle=ink;c.stroke(mark);
      c.fillStyle=color;c.fill(mark);
    }else{
      type(c,text,cx,cy,width,height,ink,13);type(c,text,cx,cy,width,height,color);
    }
    const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const mat=new T.MeshBasicMaterial({map,alphaTest:.4});
    const board=new T.Group();board.position.set(x,y,z);parent.add(board);
    const slices=[0,1,2].map(i=>{
      const g=new T.PlaneGeometry(w,h/3),uv=g.getAttribute('uv');
      for(let k=0;k<uv.count;k++)uv.setY(k,(uv.getY(k)+i)/3);
      const m=new T.Mesh(g,mat);m.position.y=h*(i-1)/3;board.add(m);return m;
    });
    const dir=x<0?-1:1;
    tracks.push(t=>{
      board.visible=t>at-.134&&t<until;
      if(!board.visible)return;
      const age=t-at,hit=land(age,.126),exit=ramp(until-.115,until,t);
      const recoil=hit*(1-ramp(.005,.183,age));
      board.scale.set(.72+.28*hit+.045*recoil,(.06+.94*hit+.19*recoil)*(1-exit),1);
      board.position.z=z+h*(.55*(1-hit)+.115*recoil);
      slices.forEach((m,i)=>{
        const offset=1-land(age+.011*(i-1),.113)+exit;
        m.position.x=dir*(i===1?-.69:1)*offset*h;
      });
    });
  }
  word(world,'WITH',cue(7,0),73.96,-162,381,26,106,39,ice);
  word(world,'ITS',cue(7,1),73.96,-78,381,26,45,39,orange);
  word(world,'ALLURING',cue(7,2),74.96,-118,313,12,368,54,ivory,true);
  word(world,'DECOR',cue(7,3),74.96,189,313,12,227,54,mint,true);
  word(world,'AND',cue(7,4),75.62,-290,234,27,99,45,orange,true);
  word(world,'SOCIAL',cue(7,5),76.26,-375,151,45,346,99,mint,true);
  word(world,'PSYCHOLOGY',cue(7,6),76.37,31,-74,95,787,99,ivory,true);
  word(world,'BUT',cue(8,0),77.48,-437,-185,224,82,57,ice,true);
  word(world,'WITH',cue(8,1),77.48,-326,-185,224,128,57,ice,true);
  word(world,'ALL',cue(8,2),77.48,-214,-185,224,84,57,ivory,true);
  word(world,'GREAT',rotorHit(-1),77.81,-398,-348,254,307,104,orange);
  word(world,'THINGS',rotorHit(1),77.86,391,-348,254,335,104,ivory);
  word(world,'COMES',cue(8,5),78.47,0,-219,60,282,66,mint);
  word(world,'A',cue(8,6),79.72,-134,44,149,57,72,ivory,true);
  word(world,'GREAT',cue(8,7),79.72,34,44,149,260,72,orange,true);
  word(world,'RESPONSIBILITY',cue(8,8),80.07,0,-74,95,1052,103,ivory,true);
  word(world,'THAT',cue(9,0),80.88,-182,245,55,158,54,ivory,true);
  word(world,'OF',cue(9,1),80.88,-59,245,55,77,54,ice,true);
  word(world,"CLOUDSDALE'S",cue(9,2),81.19,0,151,94,789,112,mint,true);
  word(world,'BEING',cue(9,3),81.91,-182,-75,95,278,88,ivory,true);
  word(world,'WEATHER',cue(9,4),82.56,-391,-344,217,356,95,ice);
  word(world,'STABILITY',cue(9,5),82.56,387,-344,217,367,95,orange);
  const lintel=(s:string,at:number,end:number,w:number,col=ivory)=>word(world,s,at,end,0,-219,50,w,66,col);
  lintel('HOW',82.83,83.06,192,orange);
  word(world,'YOU',83.08,84.04,-80,-219,50,154,66,ivory);
  word(world,'ASK',83.56,84.04,84,-219,50,144,66,orange);
  word(world,'ARE',84.1,84.56,-88,-219,50,129,66,ice);
  word(world,'THEY',84.29,84.56,67,-219,50,162,66,ivory);
  word(world,'UP',84.55,85.74,-115,-219,50,79,66,orange);
  word(world,'TO',84.86,85.74,-25,-219,50,79,66,ivory);
  word(world,'THE',85.04,85.74,87,-219,50,121,66,ivory);
  for(const {s,leaf} of sides){
    word(leaf,s<0?'1':'3',71,82.79,0,0,20,100,156,ice);
    word(leaf,'?',82.83,85.16,0,0,20,109,164,orange);
    word(leaf,s<0?'TA':'SK',85.235,85.77,0,0,20,179,145,ivory);
    word(leaf,s<0?'TO':'WHICH',s<0?85.81:86.02,86.87,0,0,20,s<0?133:192,96,s<0?mint:ivory);
  }
  return (t:number)=>tracks.forEach(update=>update(t));
}

// Three strands wind around each weather turbine. The light packets travel
// in equal increments of arc length, including the turn onto the loading ramp.
function cables(world:T.Scene){
  const lamp=new T.Color(ivory),col=new T.Color(),n=360,ring=6;
  const material=new T.MeshBasicMaterial({vertexColors:true});
  const strands=silk.map((color,i)=>{
    const s=i<3?-1:1,j=Math.abs(i-2.5)-.5;
    const point=(x:number,y:number,z:number)=>new T.Vector3(s*x,y,z);
    const path=[point(6+10*j,187,-119),point(6+10*j,132,8),point(31+16*j,80,81),
      point(177,43+9*j,115),point(391,38+9*j,126),point(544+11*j,-14,123),point(577+9*j,-161,118)];
    for(let k=0;k<=16;k++){
      const a=.52-k*.246,r=153+j*8;
      path.push(point(421+r*cos(a),-349+r*sin(a),112+13*sin(k*.39)));
    }
    path.push(point(293+9*j,-219,151),point(423,-193+9*j,187),point(554+10*j,-334,222),
      point(410,-548-11*j,299),point(176,-534-8*j,380),point(87+10*j,-519,311),
      point(70+10*j,-540,123),point(69+10*j,-544,-82),point(66+10*j,-544,-217),
      point(33+8*j,-544,-345),point(25+7*j,-547,-407),point(25+7*j,-550.2,-425.5));
    const curve=new T.CatmullRomCurve3(path);curve.arcLengthDivisions=900;
    const tube=new T.TubeGeometry(curve,n,3.1,ring,false);
    const rgb=new T.Float32BufferAttribute(new Float32Array(tube.attributes.position.count*3),3);
    rgb.setUsage(T.DynamicDrawUsage);tube.setAttribute('color',rgb);
    world.add(new T.Mesh(tube,material));return {rgb,dye:new T.Color(color)};
  });
  return (t:number,drive:number)=>strands.forEach(({rgb,dye},i)=>{
    for(let k=0;k<=n;k++){
      const u=mod(k-82*t-6*drive+5*i,42+i*2);
      const rush=Math.abs(k-214*(t-77.87)-i*1.52);
      col.copy(dye).lerp(lamp,Math.max(ramp(3.9,.35,u),ramp(22,3,rush)));
      for(let j=0;j<=ring;j++)rgb.setXYZ(k*(ring+1)+j,col.r,col.g,col.b);
    }
    rgb.needsUpdate=true;
  });
}

// Reveal the negative beneath the illustration from the spillway outwards.
function scan(c:Ctx,t:number){
  const age=t-cue(6,5),p=ramp(-.082,1.44,age);
  const edge=new Path2D();
  for(let x=-10;x<=1930;x+=10){
    const y=1090-p*1500+Math.abs(x-960)*.28+19*sin(x*.017-t*5)+8*sin(x*.046+t*5);
    edge.lineTo(x,y);
  }
  c.save();c.strokeStyle=ivory;c.lineWidth=13;c.stroke(edge);
  c.strokeStyle=orange;c.lineWidth=4;c.stroke(edge);c.restore();
  edge.lineTo(1930,1100);edge.lineTo(-10,1100);edge.closePath();c.clip(edge);
}

function build(){
  const world=new T.Scene(),cam=new T.PerspectiveCamera(49,W/H,3,6600),gl=flightRenderer();
  const shutter=cam.clone(),sky=new T.Color(ink);
  const {sides,grid,drift}=acropolis(world),caption=lettering(world,sides),feed=cables(world),lock=warehouseGate(world);
  const pins=sides.map(({leaf,s})=>{
    const bolt=new T.Group();leaf.add(bolt);
    for(const d of [-1,1]){
      const bar=new T.Mesh(new T.BoxGeometry(43,10,7),new T.MeshBasicMaterial({color:ice}));
      bar.position.set(0,64*d,21);bolt.add(bar);
      const cap=new T.Mesh(new T.BoxGeometry(11,14,9),new T.MeshBasicMaterial({color:orange}));
      cap.position.set(-s*14,64*d,21);bolt.add(cap);
    }
    return (t:number)=>{
      const at=s<0?82.945:83.159,stop=s<0?83.907:84.676;
      const stroke=ramp(at-.085,at,t)-ramp(stop-.057,stop+.068,t);
      bolt.visible=t>82.74&&t<85.16;
      bolt.scale.x=.001+.999*ramp(82.74,82.88,t)*(1-ramp(84.83,85.16,t));
      bolt.position.x=-s*(68+22*stroke);
    };
  });
  return (c:Ctx,t:number,hall:Hall)=>{
    pins.forEach(move=>move(t));
    const {drive,kick}=rhythm(t);
    const span=track(cam,t,kick);
    const open=.055*land(t-86.236,.064)+.945*ramp(86.38,86.74,t);
    drift(t);
    for(const {s,rotor,leaf,wave} of sides){
      const hit=rotorHit(s);
      const turn=Math.PI/2*ramp(hit-.06,hit+.34,t);
      rotor.rotation.z=s*(t*.63+drive*.095+turn+1.53*ramp(78.4,78.96,t)+1.32*ramp(81.19,81.72,t));
      const release=ramp(0,.55,t-(t<78.4?hit:t<80?cue(8,8):cue(9,5)));
      const flash=Math.max(...[83.907,84.676].map(hit=>Math.exp(-Math.abs(t-hit)*16)));
      wave.visible=release>0&&release<1||flash>.035;
      wave.scale.setScalar(1+release*.64);wave.material.opacity=Math.max(1-release,flash);
      leaf.position.x=s*(113+227*open);
    }
    grid.visible=t<86;
    grid.material.opacity=1-ramp(85.12,85.96,t);
    caption(t);feed(t,drive);lock(t);
    c.save();
    if(t<73.46){
      const left=ramp(71.93,72.13,t),right=ramp(72.13,72.57,t),settle=ramp(72.58,73.18,t);
      c.save();camera(c,1+.143*left-.081*settle,960-115*left+235*right,449);
      cloudCity(c,t);c.restore();scan(c,t);
    }
    c.fillStyle=ink;c.fillRect(0,0,W,H);
    if(open>0)hall(c,t);
    // Accumulate opaque views of the same word pose. Restore transparency
    // for the hall behind the warehouse doors.
    if(offlineExposure&&span>.0003){
      world.background=sky;
      let weight=0;
      for(let k=4;k>=1;k--)for(const side of [-1,1]){
        track(shutter,t+side*span*k/4,kick);
        gl.render(world,shutter);
        weight+=5-k;c.globalAlpha=(5-k)/weight;c.drawImage(gl.domElement,0,0);
      }
      c.globalAlpha=5/(weight+5);
    }
    gl.render(world,cam);c.drawImage(gl.domElement,0,0);c.restore();
    world.background=null;
  };
}

let render:ReturnType<typeof build>|undefined;
export function backstage(c:Ctx,t:number,hall:Hall){
  if(t<cue(6,5)-.082)return paperCity(c,t);
  (render??=build())(c,t,hall);
}
