import * as T from 'three';
import type { Ctx } from '../draw';
import { castings, machining, node } from '../studio/machining';
import { chord } from '../data';
import { pressFinish } from '../pressLine';
import { lerp } from '../util';
import { arcLight } from './arcLight';
import { cos, mod, PI, ramp, silk, sin, tau } from './design';
import { openPaper, sugar, throatDepth } from './candy';
import { rhythm, type Rhythm } from './percussion';

const {dark,black,steel,alloy,ceramic,amber,cyan}=pressFinish;
const iron='#233342',bronze='#ba7039',chalk='#dce6e8', vermilion='#ff4b16';
const axisZ=6.9, lock=59.299, hub=3.49;
type Kit=ReturnType<typeof machining>;

// Local +X points along the radius, +Y is the direction of travel.
function mark(k:Kit,a:number,r:number,z:number,l:number,w:number,h:number,col:string,lit=false){
  k.block(r*cos(a),r*sin(a),z,l,w,h,col,a,lit);
}

// Two opposing crossheads. The joint goes through the bore, so the last
// stamp is still visible through the machine as it closes on the press.
function race(parent:T.Group,upper:boolean){
  const c=castings(parent),k=machining(parent);
  const feeds:T.CatmullRomCurve3[]=[];
  const half=(r:number,bore:number,z:number,h:number,col:string)=>{
    const edge=(radius:number)=>Array.from({length:81},(_,i)=>[radius*cos(i*PI/80),radius*sin(i*PI/80)]);
    c.plate([...edge(r),...edge(bore).reverse()],z,h,col);
  };
  half(4.53,3.21,-.63,.91,iron);
  half(4.42,3.26,.29,.31,dark);
  half(4.34,4.04,.47,.08,steel);
  half(4.025,3.83,.46,.19,black);
  half(3.84,3.78,.54,.082,bronze);
  half(3.37,3.25,.456,.099,alloy);
  for(let i=0;i<96;i++){
    const a=(i+.5)*PI/96;
    mark(k,a,i%4?4.245:4.197,.521,i%4?.097:.193,i%4?.018:.035,.041,i%12?chalk:amber,true);
  }
  for(let j=0;j<12;j++){
    const a=(j+.5)*PI/12;
    mark(k,a,4.579,-.23,.491,.903,1.34,j%3===1?alloy:steel);
    mark(k,a,4.589,.428,.399,.837,.152,dark);
    mark(k,a,4.633,.52,.057,.587,.045,j%3===1?amber:steel,j%3===1);
    for(let n=-2;n<=2;n++)mark(k,a+n*.023,4.494,.509,.082,.032,.055,alloy);
    k.rod(3.93*cos(a),3.93*sin(a),.549,.081,.084,steel);
    k.bolt(3.93*cos(a),3.93*sin(a),.606,.056);
  }
  // Each end is carried by the same vertical slide, but the supply rails
  // dogleg out to three distinct levels instead of forming a flat sign.
  for(const side of [-1,1]){
    // Both banks continue past the oblique sightline. A shared gland joins
    // the curved feed to the long service bus at the edge of the press.
    const endX=39;
    k.block(side*14.55,2.32,-.47,1.19,4.26,1.38,iron);
    k.block(side*14.55,2.32,.218,.87,4.08,.12,steel);
    for(const d of [-1,1]){
      k.rod(side*14.55,2.32+d*1.82,.318,.213,.19,black);
      k.bolt(side*14.55,2.32+d*1.82,.431,.134);
      k.block(side*(14.55+d*.531),2.32,.273,.091,4.06,.18,bronze);
    }
    const length=endX-6.55,mid=side*(endX+6.55)/2;
    const profile=[[4.17,.04],[7.36,.04],[7.36,2.92],[6.92,3.36],[5.1,3.36],[4.18,2.46],[3.86,2.46]];
    c.plate(profile.map(([x,y])=>[side*x,y]),-.69,.64,steel,[[side*5.61,2.46,.48]]);
    k.block(side*6.6,1.34,-.73,1.16,2.62,1.58,iron);
    k.block(side*6.6,2.85,-.76,1.24,.27,1.66,alloy);
    for(const d of [-1,1]){
      k.rod(side*6.6+d*.33,1.49,.052,.109,2.77,alloy,'y');
      k.rod(side*5.63+d*.22,.23,.187,.072,.38,steel);
    }
    k.block(side*5.58,.11,.066,1.68,.161,.25,bronze);
    k.rod(side*5.61,2.46,-.567,.371,.515,dark);
    k.rod(side*5.61,2.46,-.244,.327,.154,alloy);
    k.rod(side*5.61,2.46,-.133,.245,.108,iron);
    k.bolt(side*5.61,2.46,-.04,.138);
    for(const d of [-1,1]){
      k.bolt(side*6.6+.379*d,2.84,.184,.089);
      k.block(side*6.6+d*.334,1.92,.039,.273,.168,.284,bronze);
    }
    for(let n=0;n<6;n++)k.block(side*(4.84+n*.141),3.006,-.32,.063,.297,.081,dark,-side*.41);
    for(let j=0;j<3;j++){
      const x=side*(5.67+j*.48),y=.44+.34*j,end=1.19+1.14*j;
      const col=silk[upper?2-j:3+j];
      k.block(mid,end,-.68,length,.646,.96,iron);
      k.rod(mid,end+.293,-.261,.057,length,alloy,'x');
      k.rod(mid,end-.293,-.261,.057,length,steel,'x');
      k.cable([[side*4.32,y,.21],[x,y,.246],[x+side*.53,y+.145,.334],
        [side*(7.41+j*.51),end-.15,.12],[side*(8.14+j*.39),end,.04],[side*14.5,end,.04]],.167,dark);
      const feed:[number,number,number][]=[[side*4.32,y,.337],[x,y,.379],[x+side*.53,y+.145,.467],
        [side*(7.41+j*.51),end-.15,.26],[side*(8.14+j*.39),end,.17],[side*14.5,end,.17]];
      k.cable(feed,.105,col);
      feeds.push(new T.CatmullRomCurve3(feed.map(p=>new T.Vector3(...p))));
      k.rod(side*4.86,y,.328,.177,.41,alloy,'x');
      k.rod(side*(14.5+endX)/2,end,.17,.105,endX-14.5,col,'x');
      k.rod(side*14.55,end,.17,.327,1.33,dark,'x');
      for(const d of [-1,1]){
        k.rod(side*(14.55+d*.68),end,.17,.253,.23,alloy,'x');
        k.rod(side*(14.55+d*.84),end,.17,.179,.105,bronze,'x');
      }
      k.block(side*14.55,end,.499,.65,.059,.032,col,0,true);
      for(let n=0;8.4+j*.38+n*1.6<endX;n++){
        const u=side*(8.4+j*.38+n*1.6);
        if(Math.abs(Math.abs(u)-14.55)<1.09)continue;
        k.block(u,end,.02,.32,.71,.76,steel);
        k.block(u,end,.403,.235,.411,.054,black);
        k.block(u,end,.448,.085,.273,.044,col,0,true);
      }
    }
  }
  k.finish();c.finish();
  return instruments(parent,feeds,upper);
}

// The twelve pitch levels from the original dial drive sliding keys.
// A packet travels on each actual supply curve, behind its cable clips.
function instruments(parent:T.Group,feeds:T.CatmullRomCurve3[],upper:boolean){
  const marker=new T.Object3D(),p=new T.Vector3(),q=new T.Vector3(),axis=new T.Vector3(1,0,0);
  const lights=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),12*3+6*8);
  lights.frustumCulled=false;lights.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(lights);
  const tint=new T.Color();
  function add(col:string){
    const i=lights.count++;marker.updateMatrix();lights.setMatrixAt(i,marker.matrix);
    lights.setColorAt(i,tint.set(col));
  }
  return (notes:number[],r:Rhythm,flow:number,open:number,charge:number)=>{
    lights.count=0;
    for(let i=0;i<12;i++){
      const a=(i+.5)*PI/12,stroke=open*(.119+notes[upper?i:11-i]**2*.93+.244*r.backbeat);
      const length=.085+stroke;
      marker.rotation.set(0,0,a);
      marker.position.set(cos(a)*(4.76+length/2),sin(a)*(4.76+length/2),.024);
      marker.scale.set(length,.26,.346);add(iron);
      marker.position.z=.225;marker.scale.set(length,.088,.066);add(silk[i%6]);
      marker.position.set(cos(a)*(4.76+length),sin(a)*(4.76+length),.058);
      marker.scale.set(.073,.302,.48);add(i%3===1?ceramic:steel);
    }
    for(const [i,path] of feeds.entries()){
      const head=mod(flow-.14*(i%3),1);
      for(let j=0;j<8;j++){
        const u=1-head+j*.009;
        if(u>.98||u<.073)continue;
        path.getPointAt(u,p);path.getPointAt(u+.01,q);
        marker.position.lerpVectors(p,q,.5);marker.position.z+=.098;
        marker.scale.set(p.distanceTo(q)*1.08+charge,.07-.007*j+.096*charge,.043+.06*charge);
        marker.quaternion.setFromUnitVectors(axis,q.sub(p).normalize());
        add(j<3?'#fffbea':silk[upper?2-i%3:3+i%3]);
      }
    }
    lights.instanceMatrix.needsUpdate=true;lights.instanceColor!.needsUpdate=true;
  };
}

// The pivot is the origin of the local profile. A shallow bevel and the
// pitch of each leaf put a dark cut edge between overlapping neighbours.
function leaf(accent:boolean){
  const body=new T.Group(),c=castings(body);
  c.plate([[.35,-.86],[.35,.83],[-1.21,1.03],[-2.77,.59],[-3.69,.09],[-3.69,-.128],[-1.26,-.57]],0,.065,black);
  c.plate([[.25,-.782],[.25,.753],[-1.21,.95],[-2.75,.53],[-3.55,.073],[-3.54,-.067],[-1.27,-.499]],.05,.044,accent?vermilion:steel);
  c.plate([[-.31,-.597],[-.37,-.547],[-1.42,-.404],[-3.11,-.097],[-1.46,-.463]],.082,.013,accent?ceramic:alloy);
  c.plate([[-.58,.231],[-.97,.26],[-1.95,.008],[-2.07,-.122],[-1.38,-.126]],.082,.018,accent?bronze:iron);
  for(let j=0;j<6;j++){
    const x=-.47-j*.112,y=-.368+j*.015;
    c.plate([[x,y],[x-.042,y],[x-.112,y+.171],[x-.07,y+.171]],.083,.013,j===0?ceramic:dark);
  }
  c.finish();return body;
}

function rotor(parent:T.Group,profiles:T.Group[],leaves:T.Group[]){
  const wheel=node(parent),k=machining(wheel);
  for(let i=0;i<8;i++){
    const a=(i+.5)*PI/8;
    const seat=node(wheel,hub*cos(a),hub*sin(a));seat.rotation.z=a;
    const hinge=node(seat);hinge.rotation.x=-.105;
    const blade=profiles[i%4===0?1:0].clone();hinge.add(blade);leaves.push(blade);
    const x=3.571*cos(a),y=3.571*sin(a);
    k.rod(x,y,.5,.211,.236,iron);k.rod(x,y,.635,.172,.08,i%4?alloy:amber);
    k.rod(x,y,.694,.113,.052,dark);mark(k,a,3.571,.732,.154,.035,.028,ceramic);
    for(const d of [-1,1]){
      mark(k,a+.095*d,3.564,.538,.295,.381,.137,steel);
      mark(k,a+.095*d,3.564,.615,.068,.249,.041,i%4?dark:amber,i%4===0);
    }
  }
  k.finish();return wheel;
}

// A counter-rotating collet inside the main shutter. The tapered throat
// behind it takes over only during the fully closed stroke.
function collet(parent:T.Group){
  const core=node(parent),k=machining(core);
  k.ring(-1.105,3.59,1.68,.446,black);
  k.ring(-.845,3.21,2.37,.21,iron);k.ring(-.818,2.48,2.31,.26,bronze);
  k.ring(-.898,1.98,1.679,.476,steel);k.ring(-.663,1.776,1.681,.079,chalk,true);
  k.ring(-.722,1.868,1.813,.158,amber,true);
  for(let j=0;j<24;j++){
    const a=j*tau/24;
    mark(k,a,2.159,-.701,.491,.497,.334,j%3?steel:chalk);
    mark(k,a,2.16,-.518,.334,.386,.084,dark);
    mark(k,a,2.173,-.468,.092,.269,.029,j%3?alloy:vermilion,true);
    for(let n=0;n<5;n++)mark(k,a+.043*(n-2),2.773,-.714,.476,.076,.122,n===0?steel:black);
    k.bolt(1.955*cos(a),1.955*sin(a),-.577,.064);
  }
  k.finish();return core;
}

const throatZ=axisZ-throatDepth;
// Stay on the press axis for the stroke, back off for the crossheads,
// then swing across the face before the final run down the open centre.
const poses=[
  [57.38,1.67,.17,8.47,0,0,3.65,0,49],
  [57.76,1.18,.19,8.59,0,.08,3.64,.025,49],
  [58.27,-.54,.31,9.46,-.16,.03,3.9,.056,48],
  [58.529,-1.29,-.19,9.08,-.18,0,3.9,.019,49],
  [58.88,-2.93,-1.14,14.81,-.52,.19,5.83,-.097,55],
  [59.299,-2.06,-1.11,18.63,-.13,.08,6.78,-.052,53],
  [59.65,.27,-.05,20.12,.08,.11,6.89,.017,51],
  [60.065,3.8,1.32,19.4,.65,.16,6.91,.114,50],
  [60.65,8.45,2.91,15.41,1.07,.28,6.81,.181,55],
  [61.045,8.72,1.68,14.12,1.34,.03,6.87,.13,54],
  [61.604,4.49,-1.92,16.9,.86,-.41,6.76,-.018,56],
  [62.181,-3.93,-2.91,18.71,-.52,-.33,6.89,-.142,51],
  [62.5,-6.18,-1.9,17.33,-.94,-.09,6.87,-.156,50],
  [62.963,-4.24,.82,17.66,-.84,.34,6.73,-.068,53],
  [63.35,-1.44,1.27,15.8,-.3,.29,6.22,.032,51],
  [63.55,-.49,.65,14.31,-.06,.16,5.75,-.021,49],
  [63.931,0,0,10.67,0,0,throatZ,-.31,52],
  [64.122,0,0,8.47,0,0,throatZ,-.39,59],
  [64.34,0,0,6.42,0,0,throatZ,-.37,62],
  [64.58,0,0,4.97,0,0,throatZ,-.24,64],
  [64.69,0,0,4.73,0,0,throatZ,-.2,63]
];
const arc=new T.CubicInterpolant(poses.map(k=>k[0]),poses.flatMap(k=>k.slice(1)),8);
const shutters=[60.065,60.65,61.604,62.181,62.963,63.35,63.55];
const shutterPulse=(t:number)=>Math.max(...shutters.map(at=>Math.exp(-Math.abs(t-at)*18)));
export function irisCamera(cam:T.PerspectiveCamera,t:number,r:Rhythm,focus:number){
  if(t<=57.38)return focus;
  const [x,y,z,tx,ty,tz,roll,fov]=arc.evaluate(t);
  const blend=ramp(57.38,57.8,t),align=1-ramp(63.55,63.92,t);
  const eye=new T.Vector3(x*align,y*align,z),aim=new T.Vector3(tx*align,ty*align,tz);
  const original=cam.quaternion.clone();
  cam.position.lerp(eye,blend);cam.lookAt(aim);cam.rotateZ(roll);
  cam.quaternion.slerp(original,1-blend);
  const punch=r.drive*ramp(58.06,58.47,t)*(1-ramp(63.34,63.85,t));
  cam.fov=lerp(49,fov,blend)-1.27*punch-1.24*shutterPulse(t);cam.updateProjectionMatrix();
  return lerp(focus,eye.distanceTo(aim)-.47+.71*ramp(63.5,63.93,t),blend);
}

export function diaphragm(world:T.Scene){
  const rig=node(world,0,0,axisZ),support=machining(rig);
  for(const s of [-1,1]){
    support.block(s*6.61,0,-1.19,1.23,37,.72,iron);
    for(const d of [-1,1]){
      support.rod(s*6.61+d*.38,0,-.64,.149,37,alloy,'y');
      support.rod(s*6.61+d*.528,0,-.78,.081,37,bronze,'y');
    }
    for(let j=-39;j<=39;j++)support.block(s*6.61,j*.46,-.742,.38,.219,.252,steel);
  }
  support.finish();
  const profiles=[leaf(false),leaf(true)],blades:T.Group[]=[];
  const halves=[1,-1].map(s=>{
    const slide=node(rig);slide.rotation.z=s===1?0:PI;
    const meters=race(slide,s===1),wheel=rotor(slide,profiles,blades);
    return {s,slide,wheel,meters};
  });
  const barrel=node(rig),inner=collet(barrel),candy=sugar(barrel);
  const lip=new T.Mesh(new T.TorusGeometry(4.175,.041,8,160),new T.MeshBasicMaterial({color:'#ffc77d'}));
  lip.position.z=.37;rig.add(lip);
  const initial=rhythm(lock).turn;
  function update(t:number,r:Rhythm){
    rig.visible=t>=57.38;
    if(!rig.visible)return;
    const pressure=shutterPulse(t);
    lip.visible=pressure>.048;
    lip.material.color.set('#ffb263').multiplyScalar(pressure*1.62);
    lip.scale.setScalar(1+.043*(1-pressure));
    const dt=t-lock,press=ramp(58.35,58.99,t),shut=ramp(59.09,lock,t);
    const open=ramp(59.374,60.065,t),run=ramp(62.86,64.12,t);
    const turn=Math.max(0,r.turn-initial),spin=.39*Math.max(0,dt)+.267*turn+run*1.95;
    const notes=chord(t),flow=dt*1.76+turn*.211+run*1.42;
    for(const {s,slide,wheel,meters} of halves){
      slide.position.y=s*(9.27*(1-press)+1.39*(1-shut));
      wheel.rotation.z=-spin;meters(notes,r,flow,open,shutterPulse(t+.083));
    }
    const flare=ramp(60.39,60.87,t)*(1-ramp(61.13,61.58,t));
    const angle=.754*(1-shut)+open*(.776-.283*r.drive+.095*r.backbeat+.158*flare+.244*run);
    for(const blade of blades)blade.rotation.z=-angle+.062*pressure;
    barrel.visible=dt>=0;inner.rotation.z=spin*1.64;
    candy.rotation.z=-dt*2.81-turn*.246-run*2.2;
  }
  return {update,finish(c:Ctx,cam:T.PerspectiveCamera,t:number){
    contact(c,cam,t);openPaper(c,cam,candy,t);
  }};
}

function contact(c:Ctx,cam:T.PerspectiveCamera,t:number){
  if(t<lock)return;
  if(t<lock+.48){
    const {flash,sparks}=arcLight(c,cam,t);
    c.save();c.globalCompositeOperation='lighter';
    for(const side of [-1,1]){
      const p=new T.Vector3(side*4.95,0,axisZ+.44);
      flash(p,cyan,1-ramp(lock,lock+.138,t),1.44);sparks(p,t-lock,side+18,'#ff9a46',49);
    }
    flash(new T.Vector3(0,0,axisZ+.49),'#ffdfab',1-ramp(lock,lock+.16,t),2.49);
    c.restore();
  }
}
