import * as T from 'three';
import { castings, machining, node } from '../studio/machining';
import { pressFinish } from '../pressLine';
import { cos, PI, ramp, silk, sin, tau } from './design';
import type { Rails } from './discharge';
import type { Parts } from './printTower';

const { dark, steel, alloy, ceramic, amber, cyan, black }=pressFinish;
const brass='#d48b48', bronze='#8e4925', blue='#1e394b';

// The open slot runs all the way through the shoe. Two insulated copper
// lips pass over and under the tape, a moving cam locks them from the side.
function shoe(){
  const body=new T.Group(),k=machining(body),cast=castings(body);
  for(const s of [-1,1]){
    k.block(0,.221*s,0,1.18,.099,.59,blue);
    k.block(-.51,.227*s,0,.205,.156,.6,ceramic);
    k.block(-.614,.205*s,0,.095,.147,.594,brass);
    k.block(-.544,.159*s,0,.254,.041,.57,bronze);
    k.rod(.045,.237*s,.219,.041,.92,alloy,'x');
    k.rod(.025,.234*s,-.107,.052,.93,steel,'x');
    for(const x of [-.38,.247])k.rod(x,.234*s,-.107,.063,.103,brass,'x');
    for(let n=0;n<6;n++)k.block(-.263+n*.085,.277*s,0,.044,.034,.28,dark);
    k.bolt(-.501,.196*s,.391,.034);k.bolt(.259,.186*s,.365,.022);
    k.cable([[.49,.18*s,.287],[.69,.203*s,.264],[.804,.194*s,.119],[.764,.19*s,-.243],[.535,.166*s,-.39]],.025,s===1?amber:alloy);
  }
  k.block(-.03,0,-.288,1.24,.454,.127,steel);
  k.block(-.048,0,.27,1.15,.417,.085,black);
  k.block(.451,0,-.441,.385,.45,.296,dark);
  cast.plate([[-.59,-.207],[-.52,-.249],[-.422,-.249],[-.422,.249],[-.52,.249],[-.59,.207]],.332,.104,alloy);
  cast.plate([[.168,-.119],[.247,-.223],[.52,-.223],[.675,-.116],[.675,.11],[.519,.226],[.27,.226],[.168,.157]],.301,.11,steel,[[.45,0,.171]]);
  for(const s of [-1,1]){
    cast.plate([[-.437,.189*s],[-.267,.22*s],[.198,.22*s],[.245,.19*s],[.138,.166*s],[-.379,.166*s]],.332,.04,alloy);
  }
  k.rod(.45,0,.339,.195,.095,black);
  k.rod(.45,0,.39,.176,.038,brass);k.rod(.45,0,.419,.142,.035,dark);
  for(let j=0;j<16;j++)k.block(.45+.16*cos(j*PI/8),.16*sin(j*PI/8),.411,.023,.012,.013,j%4?bronze:ceramic,j*PI/8);
  for(let j=0;j<5;j++)k.block(-.354+.111*j,0,.322,.099,.233,.031,blue,.28);
  k.finish();cast.finish();
  return body;
}

export function buildClamps(world:T.Scene){
  const model=shoe(),cam=new T.Group(),k=machining(cam);
  k.rod(0,0,0,.114,.049,alloy);k.rod(0,0,.028,.072,.022,blue);
  k.block(.091,0,.039,.115,.035,.027,amber);k.bolt(0,0,.05,.047);k.finish();
  const blank=new T.Color('#486371'),hot=new T.Color(ceramic),color=new T.Color();
  const gauge=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),7);
  const m=new T.Object3D();
  for(let j=0;j<7;j++){
    if(j<5){m.position.set(-.354+.111*j,0,.341);m.scale.set(.054,.19,.014);m.rotation.z=.28;}
    else if(j===5){m.position.set(-.615,0,.312);m.scale.set(.053,.373,.039);m.rotation.z=0;}
    else {m.position.set(.02,.282,.193);m.scale.set(.51,.012,.025);}
    m.updateMatrix();gauge.setMatrixAt(j,m.matrix);
  }
  const pairs=silk.map(()=>[-1,1].map(side=>{
    const root=node(world),body=model.clone(),dial=cam.clone(),lights=gauge.clone();
    body.scale.x=side;root.add(body);body.add(lights,dial);dial.position.set(.45,0,.449);
    return {root,dial,lights,side};
  }));
  return ({box,shaft,link}:Parts,t:number,rails:Rails)=>{
    for(const {i,stop,gap,closed,sample,at,ink} of rails){
      // A carriage on the rear rail carries two telescopic cantilevers.
      // Their ends follow the fixed datum even when violet breaks free.
      const {y,z}=sample(stop,true),post=.36,level=y+.08;
      box(stop,-4.11,post,.96,.33,.82,dark);box(stop,-3.92,post,.77,.081,.67,brass);
      shaft(stop,(level-3.94)/2,post,.2,level+3.94,steel);
      shaft(stop,-3.23,post,.287,1.29,blue);shaft(stop,-2.606,post,.297,.069,alloy);
      for(const s of [-1,1])shaft(stop+s*.271,(level-3.91)/2,post,.045,level+3.91,alloy);
      box(stop,level,post,.87,.49,.71,steel);box(stop,level,post+.352,.68,.289,.055,black);
      box(stop,level,post+.386,.48,.055,.027,ink,0,0,0,true);
      for(const {root,dial,lights,side} of pairs[i]){
        const x=stop+side*(.69+gap),pos=sample(x,true),v=sample(x+.01,true).sub(pos).normalize();
        root.position.copy(pos);root.quaternion.setFromUnitVectors(axis,v);
        const age=Math.max(0,t-at);
        dial.rotation.z=.98+2.24*closed+.36*sin(age*51)*Math.exp(-age*11);
        const flash=ramp(-.055,.012,t-at)*(1-ramp(.018,.18,t-at));
        color.set(ink).lerp(hot,flash*.91);
        for(let j=0;j<7;j++)lights.setColorAt(j,j>=5||closed>=(5-j)*.192?color:blank);
        lights.instanceColor!.needsUpdate=true;
        const foot=new T.Vector3(side*.45,0,-.5).applyQuaternion(root.quaternion).add(pos);
        const a=new T.Vector3(stop,level,post),b=new T.Vector3(foot.x,foot.y,post);
        for(const s of [-1,1]){
          const offset=new T.Vector3(0,s*.146,0);
          link(a.clone().add(offset),b.clone().add(offset),.065,alloy);
          link(b.clone().add(offset),foot.clone().add(offset),.061,alloy);
        }
        link(a,b,.105,blue);link(b,foot,.117,steel);
        link(b.clone().lerp(foot,.53),foot,.133,blue);
        box(b.x,b.y,b.z,.34,.51,.52,blue);
        shaft(b.x,b.y,foot.z-.23,.18,.27,steel,PI/2);
        shaft(b.x,b.y,foot.z-.124,.19,.046,brass,PI/2);
      }
    }
  };
}
const axis=new T.Vector3(1,0,0);

// The medallion at the apex of each pediment is the pickup for the two
// conductors on the column. A ratcheting commutator winds up behind it.
export function receivers(world:T.Scene){
  const socket=new T.Group(),rim=machining(socket),wheel=new T.Group(),gear=machining(wheel);
  rim.ring(-.176,1.237,1.107,.249,blue);rim.ring(-.058,1.197,1.152,.108,brass);
  rim.ring(-.032,1.088,1.022,.064,steel);rim.ring(.009,.866,.834,.069,brass);
  rim.ring(-.048,.708,.688,.03,alloy);rim.ring(-.049,.538,.524,.03,bronze);
  rim.ring(.091,.195,.109,.079,brass);rim.rod(0,0,.14,.108,.035,cyan,'z',true);
  for(let j=0;j<64;j++){
    const a=tau*j/64,c=cos(a),s=sin(a);
    gear.block(.943*c,.943*s,.017,j%4?.094:.138,j%4?.023:.048,.057,j%8?alloy:brass,a);
    if(j%8===0){
      rim.block(1.158*c,1.158*s,.024,.209,.176,.092,steel,a);rim.bolt(1.162*c,1.162*s,.08,.052);
      rim.block(.803*c,.803*s,.063,.097,.037,.043,ceramic,a);
    }
    if(j%8===4){
      gear.block(1.107*c,1.107*s,.025,.051,.29,.03,cyan,a,true);
      gear.block(.741*c,.741*s,-.024,.143,.045,.034,bronze,a);
    }
  }
  for(const s of [-1,1]){
    // Strain relief, bus bars and porcelain insulators either side of the star.
    for(const y of [-1,1]){
      rim.cable([[1.02*s,.5*y,-.13],[1.41*s,.5*y,-.14],[1.69*s,.266*y,-.183],[2.68*s,.266*y,-.253],
        [3.21*s,.21+.16*y,-.284],[3.87*s,.21+.16*y,-.291]],.053,y>0?brass:steel);
      rim.rod(1.29*s,.5*y,-.13,.086,.21,dark,'x');
      rim.rod(1.37*s,.5*y,-.13,.088,.033,brass,'x');
    }
    rim.rod(2.57*s,0,-.208,.107,2.46,brass,'x');
    for(let j=0;j<8;j++)rim.rod((1.68+j*.087)*s,0,-.208,.184,.043,ceramic,'x');
    rim.block(2.58*s,0,-.329,.157,.82,.339,blue);rim.bolt(2.58*s,.32,-.12,.048);
    rim.block(3.83*s,.2,-.376,.39,.64,.592,steel);rim.rod(3.83*s,.2,-.056,.159,.21,brass);
    rim.cable([[.79*s,-.85,.02],[.726*s,-1.15,.128],[.425*s,-1.24,.156],[.36*s,-1.61,.116],[.36*s,-1.97,-.06],
      [.36*s,-2.88,-.16],[.36*s,-3.36,-.135]],.072,brass);
    for(let j=0;j<4;j++)rim.rod(.36*s,-1.54-j*.09,.101-j*.039,.122,.051,ceramic,'y');
    rim.rod(.36*s,-2.259,-.129,.111,.53,dark,'y');rim.rod(.36*s,-2.094,-.125,.118,.07,alloy,'y');
  }
  rim.finish();gear.finish();
  const rotors:T.Group[]=[];
  return {mount(x:number,z:number,end:boolean){
    const root=node(world,x,7.66,z);root.rotation.y=end?-PI/2:0;
    const rotor=wheel.clone();root.add(socket.clone(),rotor);rotors.push(rotor);
  },animate(t:number,rails:Rails){
    let phase=.06*t+PI*.71*ramp(49.27,49.946,t);
    for(const {at} of rails)phase+=PI/4*ramp(at-.053,at+.137,t);
    for(const [i,rotor] of rotors.entries())rotor.rotation.z=i%2?-phase:phase;
  }};
}

// Behind the fluted piers a recessed arcade carries power and an access
// gallery. The two walls share local coordinates, looking out along +Z.
export function gallery(world:T.Scene,end:boolean,count:number){
  const bank=node(world,end?8:0);bank.rotation.y=end?-PI/2:0;
  const k=machining(bank),cast=castings(bank);
  for(let j=0;j<count;j++){
    const x=(j-(end?2:7))*5.4,live=j%3===0;
    for(const s of [-1,1]){
      const u=x+.36*s;
      k.rod(u,0,-5.78,.071,8.75,live?brass:steel,'y');
      k.rod(x+.548*s,0,-5.926,.042,8.81,alloy,'y');
      for(const y of [-3.98,-2.23,1.61,3.98]){
        k.block(x+.47*s,y,-5.904,.448,.158,.365,dark);
        k.rod(u,y,-5.78,.11,.204,brass,'y');k.bolt(x+.56*s,y,-5.697,.051);
      }
      const y=s===1?2.58:3.15;
      k.rod(x+.64*s,y,-5.947,.168,.541,blue,'x');
      k.rod(x+.79*s,y,-5.947,.183,.141,brass,'x');
      k.rod(x+.884*s,y,-5.947,.112,.14,alloy,'x');
      for(const h of [-4.77,4.77]){
        k.block(x+.883*s,h,-6.1,.37,.643,.449,dark);
        k.rod(x+.883*s,h,-5.83,.174,.196,brass);
        k.bolt(x+.883*s,h,-5.701,.115);
      }
      // Recessed conduit racks and light spilling through vertical louvers.
      const level=s*10.82;
      k.block(x,level,-9.59,5.4,.32,4.76,dark);
      k.rod(x,level+.84,-7.307,.038,5.4,brass,'x');
      for(const d of [-1.91,0,1.91])k.rod(x+d,level+.46,-7.307,.034,.85,steel,'y');
      for(let n=0;n<5;n++)k.rod(x+s*(1.21+.251*n),0,-11.41,.052+.025*(n%3),35,n===2?bronze:blue,'y');
      k.block(x+.49*s,0,-11.46,.275,17.88,.14,blue);
      k.block(x+.49*s,0,-11.351,.086,17.38,.04,j%3?'#2c5265':'#674738',0,true);
    }
    if(j===count-1)continue;
    const mid=x+2.7;
    const profile=[[-2.6,-3.24],[-2.6,4.72],[2.6,4.72],[2.6,-3.24],[2.123,-3.24],[2.123,1.864]];
    for(let n=1;n<=16;n++)profile.push([2.123*cos(n*PI/16),1.864+2.123*sin(n*PI/16)]);
    profile.push([-2.123,-3.24]);
    cast.plate(profile.map(([u,v])=>[mid+u,v]),-9.72,.625,blue);
    for(let n=0;n<=12;n++){
      const a=n*PI/12;
      k.block(mid+2.307*cos(a),1.864+2.307*sin(a),-9.382,.304,.516,.157,n===6?brass:steel,a);
    }
    k.block(mid,-3.33,-9.59,5.39,.39,3.69,blue);
    for(const h of [-3.5,-2.66,-2.31])k.rod(mid,h,-7.81,.042,5.42,h===-2.31?brass:steel,'x');
    for(let n=-2;n<=2;n++)k.rod(mid+n*1.04,-2.753,-7.81,.045,.95,steel,'y');
    for(let n=0;n<3;n++){
      const y=-3.99-.157*n;
      k.cable([[x,y,-6.82],[x+.81,y,-7.24],[mid,y-.22-.28*(j%3)-.156*n,-7.36],
        [x+4.59,y,-7.15],[x+5.4,y,-6.82]],.056,n===2?bronze:steel);
    }
  }
  k.finish();cast.finish();
}

export function conveyor(world:T.Scene){
  const k=machining(node(world));
  for(const s of [-1,1]){
    const z=3.6+s*3.62;
    for(let j=0;j<68;j++){
      const x=-42+j*.54;
      k.rod(x,-4.61,z+s*.194,.212,.129,dark);
      k.rod(x,-4.61,z+s*.281,.143,.076,j%3?alloy:brass);
      k.rod(x,-4.61,z+s*.33,.077,.059,black);
      if(j%2===0)k.rod(x,-4.61,z-s*.42,.27,.091,brass);
    }
    for(let j=0;j<8;j++){
      const x=-37+j*4.42;
      k.block(x,-6.094,z,.93,2.305,.89,blue);
      k.block(x,-6.094,z+s*.452,.61,1.965,.13,dark);
      for(let n=0;n<3;n++){
        const y=-5.52-n*.59;
        k.rod(x,y,z+s*.511,.223,.13,steel);k.rod(x,y,z+s*.607,.126,.082,brass);
        k.rod(x-.544,y,z,.256,.125,alloy,'x');k.rod(x+.544,y,z,.256,.125,alloy,'x');
      }
      if(j===7)continue;
      k.block(x+2.21,-10.41,z-.12*s,4.44,.46,.51,steel);
      for(const side of [-1,1])k.block(x+2.21+side*.94,-8.59,z-.22*s,.253,4.034,.38,blue,side*.49);
      for(let n=0;n<2;n++)k.cable([[x,-6.88,z],[x+.65,-7.49,z-.241*s],[x+2.55,-7.86-.42*n,z-.413*s],
        [x+3.87,-7.6,z-.234*s],[x+4.42,-6.79,z]],.074,n?bronze:steel);
    }
    // Short edge lights give the first tracking shot a readable parallax cue.
    for(let j=0;j<12;j++){
      const x=-37+j*2.692;
      for(const d of [-1,1])k.block(x+d*.61,-3.735,z,.144,.984,.25,steel);
      k.block(x,-3.32,z,1.533,.217,.365,blue);
      k.block(x,-3.28,z,.989,.152,.381,alloy);
      k.block(x,-3.28,z,.816,.099,.391,'#78d7e1',0,true);
    }
  }
  k.finish();
}

// The drum stack slides along a fixed pair of racks. Pressure and bearing
// collars share the dies' displacement, leaving the centre free for the tapes.
export function towerFrame(world:T.Scene){
  const k=machining(node(world));
  for(const s of [-1,1]){
    const x=5.36*s;
    k.block(x,0,-1.17,1.03,37,1.52,blue);
    k.block(x,0,-.34,.69,37,.24,black);
    for(const side of [-1,1]){
      k.rod(x+.418*side,0,-.267,.111,37,alloy,'y');
      k.rod(x+.24*side,0,-.174,.057,37,brass,'y');
    }
    for(let j=-61;j<=61;j++)k.block(x,.293*j,-.164,.36,.115,.128,steel);
    for(let j=-2;j<=2;j++){
      const y=j*6.79;
      k.block(x,y,-3.75,1.52,.74,4.39,dark);
      for(let n=0;n<3;n++){
        const r=6.12+.235*n;
        k.cable([[x,y+1.42,-1.41],[s*r,y+1.98,-1.54],[s*(r+.39),y+1.95,-2.12],
          [s*(r+.69),y-.97-.18*n,-2.65],[s*r,y-1.59-.27*n,-1.64],[x,y-1.42-.26*n,-1.25]],.085,n===2?brass:steel);
      }
    }
  }
  k.finish();
  const crosshead=new T.Group(),cast=castings(crosshead),a=machining(crosshead);
  const bearing=node(crosshead);bearing.rotation.x=-PI/2;
  const rings=machining(bearing);
  for(const s of [-1,1]){
    rings.ring(.292*s,4.058,3.792,.111,alloy);rings.ring(.358*s,3.982,3.722,.057,brass);
    // Slotted torque arms, removable end caps and a feed to the lubrication manifold.
    const profile=[[3.11,-.275],[3.79,-.437],[4.381,-.437],[4.874,-.91],[5.841,-.91],[6.056,-.64],
      [6.056,.631],[5.81,.896],[4.874,.896],[4.381,.437],[3.79,.437],[3.11,.275]];
    cast.plate(profile.map(([x,y])=>[s*x,y]),.089,.489,steel,[[s*5.36,0,.569],[s*4.19,0,.2]]);
    a.block(s*5.36,0,-.461,1.43,1.244,1.02,dark);
    a.rod(s*4.19,0,.25,.129,.421,brass);a.bolt(s*4.19,0,.511,.093);
    a.rod(s*5.36,0,.331,.493,.37,blue);a.rod(s*5.36,0,.514,.441,.097,brass);
    a.rod(s*5.36,0,.587,.352,.076,dark);a.bolt(s*5.36,0,.656,.177);
    for(let n=0;n<8;n++)a.bolt(s*5.36+.402*cos(n*PI/4),.402*sin(n*PI/4),.586,.047);
    for(const d of [-1,1]){
      a.block(5.36*s,.719*d,.347,.976,.154,.147,dark);
      a.block(5.36*s,.719*d,.434,.621,.051,.044,amber,0,true);
      a.cable([[5.065*s,.38*d,.266],[4.782*s,.638*d,.652],[4.107*s,.61*d,1.346],
        [3.819*s,.282*d,1.651],[3.376*s,.205*d,1.916]],.085,d>0?bronze:alloy);
    }
  }
  cast.finish();a.finish();rings.finish();
  const slides=[-1,1].flatMap(s=>[0,1,2].map(level=>{
    const g=crosshead.clone();world.add(g);
    return {g,s,level};
  }));
  return ({box,shaft}:Parts,t:number,edge:number)=>{
    for(const {g,s,level} of slides){
      g.position.y=s*(edge+level*6.79);
      const front=(t-55.436)*26-6.79*level;
      for(const side of [-1,1]){
        const x=side*5.36;
        const burst=ramp(-1.1,0,front)*(1-ramp(0,4.15,front));
        shaft(x,g.position.y,.776,.081+.088*burst,.064,burst>.21?ceramic:cyan,PI/2,0,true);
        if(level===2)continue;
        for(let n=0;n<6;n++){
          const h=1.46+n*.772,on=front>h&&t<57.03;
          box(x,g.position.y+s*h,-.064,.177,.561,.078,on?silk[s===1?n:5-n]:dark,0,0,0,on);
        }
      }
    }
  };
}
