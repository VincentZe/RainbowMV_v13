import * as T from 'three';
import { LINES } from './data';
import type { Ctx } from './draw';
import { paperCity } from './paperCity';
import { land, rhythm } from './rhythm';
import { type } from './spectrum';
import { flightRenderer } from './starFlight';
import { cloudCity } from './storybook';
import { acropolis, ice, ink, ivory, mint, orange } from './sugar/acropolis';
import { PI, cos, mod, ramp, silk, sin } from './sugar/design';
import { H, W } from './util';
import { entrance } from './reactor/approach';

const cue=(line:number,i:number)=>LINES[line].words[i].start;
type Hall=(c:Ctx,t:number)=>void;

// Eye, aim, roll, vertical lens angle. The first pose registers the temple's
// spillway to the paper city. The last pose clears the final warehouse rib.
const keys=[
  [71.91, 0,200,1226,    0,200,0,       0,49],
  [72.54, 8,208,1220,    3,205,0,       0,49],
  [73.08, 191,264,1040,  18,214,0,  -.047,48],
  [73.68, 364,396,658,   23,251,0,  -.104,47],
  [74.26, 228,333,537,   12,270,0,  -.053,47],
  [74.78, -57,192,571,   -4,185,0,   .055,51],
  [75.38, -343,44,798, -67,29,55,   .123,53],
  [76.07, -579,-72,945, -67,-38,55, .096,54],
  [77.08, -851,-341,1020,-46,-72,0, .04,54],
  [77.77, -789,-400,1250,-8,-118,0, -.027,54],
  [78.54, -527,-276,1510,0,-130,0, -.065,52],
  [79.44, 82,-118,1416,  9,-141,0,  -.046,53],
  [80.32, 410,-72,978,   59,-200,40,-.126,54],
  [81.32, 558,-210,721, 127,-238,60,-.148,55],
  [81.96, 377,-325,711,  62,-259,46,-.071,54],
  [82.62, 113,-448,771,  18,-339,45, .043,51],
  [83.51,-163,-516,706, -28,-366,44, .106,51],
  [84.27,-231,-470,618, -22,-361,41, .053,52],
  ...entrance,
];
const flight=new T.CubicInterpolant(keys.map(k=>k[0]),keys.flatMap(k=>k.slice(1)),8);

// Cut the ink into hinged vanes. At rest they reassemble the exact typeset
// word, including kerning. The two halves of TASK travel with the actual doors.
function lettering(world:T.Scene,sides:ReturnType<typeof acropolis>['sides']){
  const tracks:((t:number)=>void)[]=[];
  function word(parent:T.Object3D,text:string,at:number,until:number,x:number,y:number,z:number,
    w:number,h:number,color:string,back=false){
    const sheet=document.createElement('canvas');sheet.width=Math.ceil(w*2.25);sheet.height=Math.ceil(h*2.25);
    const c=sheet.getContext('2d')!,cx=sheet.width/2,cy=sheet.height/2;
    if(back){c.fillStyle=ink;c.fillRect(0,0,2*cx,2*cy);}
    type(c,text,cx,cy,1.91*cx,1.78*cy,ink,10);type(c,text,cx,cy,1.91*cx,1.78*cy,color);
    const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const mat=new T.MeshBasicMaterial({map,alphaTest:.4});
    const board=new T.Group();board.position.set(x,y,z);parent.add(board);
    const n=Math.min(20,text.length*2);
    const letters=Array.from({length:n},(_,i)=>{
      const g=new T.PlaneGeometry(w/n,h),uv=g.getAttribute('uv');
      for(let k=0;k<uv.count;k++)uv.setX(k,(uv.getX(k)+i)/n);
      const m=new T.Mesh(g,mat);m.position.x=w*((i+.5)/n-.5);board.add(m);return m;
    });
    tracks.push(t=>{
      board.visible=t>at-.19&&t<until;
      if(!board.visible)return;
      letters.forEach((m,i)=>{
        const stagger=(i/(n-1)-.5)*.15;
        const amount=land(t-at-stagger,.11)-land(t-until+.087-stagger,.1);
        m.visible=amount>.015;
        m.rotation.x=(1-amount)*PI*.5;
        m.position.z=Math.abs(sin(m.rotation.x))*h*.505;
      });
    });
  }
  const decor=cue(7,2),social=cue(7,5),great=cue(8,3),resp=cue(8,8),city=cue(9,2);
  word(world,'ALLURING',decor,74.97,-108,313,12,366,48,ivory,true);
  word(world,'DECOR',cue(7,3),74.97,186,313,12,210,48,mint,true);
  word(world,'SOCIAL',social,76.77,-333,-74,91,337,94,mint,true);
  word(world,'PSYCHOLOGY',cue(7,6),76.77,175,-74,91,668,94,ivory,true);
  word(world,'GREAT',great,78.29,-217,-74,91,404,94,orange,true);
  word(world,'THINGS',cue(8,4),78.29,199,-74,91,429,94,ivory,true);
  word(world,'RESPONSIBILITY',resp,80.1,0,-74,91,1042,98,ivory,true);
  word(world,"CLOUDSDALE'S",city,81.21,0,-74,91,859,96,mint,true);
  word(world,'WEATHER',cue(9,4),82.44,-191,-74,91,360,86,ice,true);
  word(world,'STABILITY',cue(9,5),82.44,204,-74,91,386,86,orange,true);
  const lintel=(s:string,at:number,end:number,w:number,col=ivory)=>word(world,s,at,end,0,-219,50,w,66,col);
  lintel('HOW?',cue(10,0)-.03,83.04,192,orange);
  word(world,'YOU',cue(10,1),84.22,-80,-219,50,154,66,ivory);
  word(world,'ASK',cue(10,2),84.22,84,-219,50,144,66,orange);
  lintel('UP TO THE',cue(10,5),85.85,277);
  lintel('ANSWER',cue(11,3)-.055,87.19,277,orange);
  word(world,'SIMPLE',cue(11,7)-.22,87.82,0,-376,-341,231,64,ivory,true);
  for(const {s,leaf} of sides){
    word(leaf,s<0?'1':'3',71,82.59,0,0,20,100,156,ice);
    word(leaf,'?',82.66,84.89,0,0,20,109,164,orange);
    word(leaf,s<0?'TA':'SK',cue(10,7),87.35,0,0,20,179,145,ivory);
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
  const {sides,grid,drift}=acropolis(world),caption=lettering(world,sides),feed=cables(world);
  return (c:Ctx,t:number,hall:Hall)=>{
    const {drive,kick}=rhythm(t);
    const [x,y,z,tx,ty,tz,bank,lens]=flight.evaluate(t);
    cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);cam.rotateZ(bank);
    cam.fov=lens-.45*kick*ramp(73,74,t)*(1-ramp(85.45,85.91,t));cam.updateProjectionMatrix();
    const open=.17*land(t-86.038)+.16*land(t-86.236)+.24*land(t-86.597)+.18*land(t-86.809)+.25*land(t-86.984);
    drift(t);
    for(const {s,rotor,leaf,wave} of sides){
      rotor.rotation.z=s*(t*.63+drive*.095+1.53*ramp(78.4,78.96,t)+1.32*ramp(81.19,81.72,t));
      const release=ramp(0,.55,t-(t<80?cue(8,8):cue(9,5)));
      wave.visible=release>0&&release<1;
      wave.scale.setScalar(1+release*.64);wave.material.opacity=1-release;
      leaf.position.x=s*(113+227*open);
    }
    grid.visible=t<86;
    grid.material.opacity=1-ramp(85.12,85.96,t);
    caption(t);feed(t,drive);
    c.save();
    if(t<73.46){cloudCity(c,t);scan(c,t);}
    c.fillStyle=ink;c.fillRect(0,0,W,H);
    if(open>0)hall(c,t);
    gl.render(world,cam);c.drawImage(gl.domElement,0,0);c.restore();
  };
}

let render:ReturnType<typeof build>|undefined;
export function backstage(c:Ctx,t:number,hall:Hall){
  if(t<cue(6,5)-.082)return paperCity(c,t);
  (render??=build())(c,t,hall);
}
