import * as T from 'three';
import { castings, machining, node } from '../studio/machining';
import { pressFinish } from '../pressLine';
import type { Parts } from './printTower';
import { cos, PI, ramp, sin, tau } from './design';
import type { Rhythm } from './percussion';

const {black,dark,steel,alloy,amber}=pressFinish;
const nickel='#aab6c2',satin='#74889b',lead='#253649',brass='#bb753d',blue='#1464a4',white='#e2edf7';
const loom=[black,alloy,blue,dark,white,steel,brass];
type Kit=ReturnType<typeof machining>;

// Removable covers with a recessed pull, a folded lip and captive fixings.
function cover(k:Kit,x:number,y:number,z:number,w:number,h:number,shade:string){
  k.block(x,y,z,w,h,.177,shade);
  k.block(x,y-h*.5,z-.044,w,.052,.254,lead);
  k.block(x,y+h*.23,z+.097,w*.29,.117,.029,steel);
  k.block(x,y+h*.23,z+.118,w*.229,.055,.02,dark);
  for(const a of [-1,1])for(const b of [-1,1])k.bolt(x+a*(w*.5-.105),y+b*(h*.5-.1),z+.098,.034);
}

// The roll drive occupies the end of the conveyor. Cables leave individual
// glands, bunch into a saddle and fan back out to the lower connector bank.
function rollDrive(world:T.Scene){
  const root=node(world,-8.74,-4.16,6.73),k=machining(root),c=castings(root);
  k.block(-.18,.041,-.438,5.53,.388,3.267,lead);
  k.block(-.48,.49,-.43,4.63,.856,2.81,steel);
  for(const s of [-1,1]){
    k.block(-.2,.26,-.481+s*1.513,5.31,.186,.16,alloy);
    k.block(-.366,.28,-.481+s*1.518,3.78,.061,.176,'#abd8ec',0,true);
    k.rod(-.48,1.003,s*.54-.47,.082,4.91,nickel,'x');
    k.rod(-1.45,1.003,s*.54-.47,.16,1.39,dark,'x');
    for(let n=0;n<5;n++)k.rod(-1.97+n*.23,1.003,s*.54-.47,.169,.05,satin,'x');
    k.block(1.571,.66,s*.54-.47,.38,1.154,.46,lead);
  }
  // The gaps in the top cowl expose the two slideways.
  const hood=node(root,-.438,1.137,-.475);hood.rotation.x=-PI/2;
  const panels=machining(hood);
  for(const x of [-1.49,.172,1.79])cover(panels,x,0,0,x>1?.816:1.355,2.2,x>1?satin:nickel);
  panels.finish();
  for(let j=0;j<3;j++){
    k.block(-2.18+j*.742,.716,.921,.68,.421,.218,lead);
    for(let n=0;n<5;n++)k.block(-2.421+j*.742+n*.122,.716,1.043,.058,.311,.052,satin,.25);
  }
  // Overhanging bearing at the point where the roller shafts terminate.
  c.plate([[.227,.39],[.522,.905],[1.681,.905],[1.941,.54],[1.941,-.98],[1.563,-1.264],
    [.981,-1.264],[.258,-.699]],1.019,.29,satin,[[1.096,-.182,.645],[.548,.61,.093],[1.58,.61,.093]]);
  k.rod(1.096,-.182,.589,.581,1.81,dark);k.rod(1.096,-.182,1.377,.518,.356,alloy);
  k.rod(1.096,-.182,1.597,.403,.134,lead);k.rod(1.096,-.182,1.71,.249,.158,brass);
  for(let j=0;j<10;j++)k.bolt(1.096+.472*cos(j*tau/10),-.182+.472*sin(j*tau/10),1.562,.038);
  for(let i=0;i<7;i++){
    const u=i*.161,x=1.912+u*.408,y=.63-u*1.394;
    k.rod(x,y,.907,.098,.441,steel);k.rod(x,y,1.167,.086,.123,alloy);
    k.cable([[x,y,1.166],[x+.204,y,1.461],[2.681+u*.442,.673-u*1.28,1.128],
      [3.034+u*.31,-.619-u*.36,.31],[3.142+u*.381,-1.95,-.19],[2.745,-2.777-u*.51,-.32],
      [2.286,-2.761-u*.49,-.76],[1.963,-2.761-u*.49,-.96]],.049,loom[i]);
    k.rod(1.935,-2.761-u*.49,-.979,.083,.411,alloy,'x');
  }
  k.block(2.094,-.033,.718,.74,1.655,.419,satin);
  k.block(1.773,-2.991,-.962,.441,1.03,.719,lead);
  k.block(3.305,-1.83,-.205,.786,.145,.499,steel);
  // Profile-cut brackets continue below the belt instead of a blank end wall.
  for(let j=0;j<3;j++){
    const rib=node(root,2.931,-2.714,-1.61*j-.391);rib.rotation.y=PI/2;
    const cut=castings(rib),edge=machining(rib);
    cut.plate([[-.745,2.411],[.745,2.411],[.745,-.169],[.292,-1.019],[-.193,-1.019],[-.745,-.236]],0,.178,satin,
      [[0,1.545,.466],[0,.442,.343],[0,-.464,.177]]);
    for(const d of [-1,1])edge.bolt(.534*d,2.221,.135,.088);
    cut.finish();edge.finish();
  }
  k.finish();c.finish();
  const lower=node(world,-15.63,-8.536,7.622),line=machining(lower);
  for(const [i,w] of [2.74,1.67,3.173].entries()){
    const x=[-3.73,-1.44,4.245][i];
    line.block(x,0,-.05,w,2.372,1.16,lead);cover(line,x,.145,.548,w,1.872,i===1?steel:satin);
    line.block(x,-.929,.581,w*.68,.087,.161,blue);
  }
  for(let j=0;j<7;j++){
    const y=j*.15-.413;
    line.rod(2.49,y,.017,.096,.46,alloy,'x');
    line.cable([[-.761,y,.125],[.15,y,.532],[.906,-.876+y*.527,1.129],[1.575,-.862+y*.531,1.084],[2.045,y,.511],[2.444,y,.017]],.059,loom[j]);
  }
  line.finish();
}

// A travelling gauge on the right-hand service deck. The probe slides in
// the tilting yoke while its main cable bundle stays on the heavy pivot.
function gaugeStation(world:T.Scene){
  const root=node(world,11.38,-.36,2.65);root.rotation.y=-.435;
  const base=machining(root),bracket=castings(root);
  base.block(.549,-4.51,0,5.298,.56,5.496,lead);
  base.block(.543,-4.165,0,5.429,.167,5.53,alloy);
  for(const s of [-1,1]){
    const z=1.87*s;
    base.block(.961,-5.621,z,5.471,.418,.552,steel,-.531);
    base.block(2.989,-5.699,z,.392,3.64,.789,lead);
    base.rod(.36,-5.276,z,.178,2.15,dark);
    base.block(-.26,-3.983,z,3.54,.196,.566,lead);
    base.rod(-.211,-3.824,z,.073,3.491,nickel,'x');
    bracket.plate([[-1.616,-3.809],[1.841,-3.809],[1.755,-2.971],[1.203,.029],[.65,1.079],[-.61,1.079],[-1.21,.253]],z,.268,
      satin,[[0,0,.869],[0,-1.826,.673],[.924,-3.193,.316],[-.893,-3.193,.316]]);
    base.rod(0,-1.826,z,.719,.124,dark);base.rod(0,-1.826,z+s*.072,.558,.236,steel);
    base.block(1.681,-2.783,z-.33*s,.769,1.983,1.02,lead);
    for(let n=0;n<4;n++)base.rod(.81+.264*n,-3.381,z,.087,.703,alloy,'y');
  }
  base.block(.549,-2.977,0,1.75,1.742,3.511,steel);
  cover(base,1.924,-2.779,2.113,1.113,1.852,nickel);
  base.rod(0,0,0,.813,4.667,lead);
  for(const [z,r,d,col] of [[2.057,1.094,.165,dark],[2.156,.989,.157,nickel],[2.247,.878,.12,steel],
    [2.348,.747,.127,black],[2.424,.594,.132,alloy],[2.514,.475,.077,dark]] as const)base.rod(0,0,z,r,d,col);
  for(let i=0;i<12;i++)base.bolt(.931*cos(i*PI/6),.931*sin(i*PI/6),2.246,.049);
  for(let n=-2;n<=2;n++)base.block(0,n*.138,2.563,.718-.052*Math.abs(n),.053,.056,satin);
  for(let i=0;i<7;i++){
    const d=.128*i;
    base.rod(1.63+d,-1.993,2.12,.092,.372,satin,'y');
    base.cable([[1.63+d,-1.934,2.121],[1.721+d,-1.4,2.433],[1.705+d,-.26,2.458],
      [1.307+d*.653,.745,2.194],[.86+d*.44,1.541,1.58-d],[.565,1.884,1.328-d],[.34,1.857,1.244-d]],.054,loom[i]);
  }
  base.block(.351,1.72,.69,.901,.592,1.682,steel);base.block(.36,2.036,.69,.982,.102,1.79,alloy);
  base.block(2.092,-.84,2.443,1.196,.142,.293,dark);
  for(let n=0;n<6;n++){
    const x=-1.119+n*.201;
    base.rod(x,-3.366,2.151,.089,.452,nickel);
    base.cable([[x,-3.366,2.29],[x-.068,-3.25,2.632],[x-.277,-2.831,2.767],
      [-1.595-n*.088,-2.118+n*.121,2.462],[-1.76-n*.084,-1.28+n*.142,1.763],[-1.113,-.48+n*.143,.991]],.048,loom[n]);
  }
  base.block(-.629,-3.376,2.133,1.415,.422,.224,lead);
  base.block(-.61,-3.677,2.119,1.594,.098,.165,amber);
  base.rod(0,-1.826,2.146,.441,.122,dark);base.rod(0,-1.826,2.253,.28,.095,brass);
  base.bolt(0,-1.826,2.353,.16);
  for(let j=0;j<6;j++)base.bolt(.451*cos(j*PI/3),-1.826+.451*sin(j*PI/3),2.233,.045);
  base.finish();bracket.finish();
  const arm=node(root),g=machining(arm),cut=castings(arm);
  for(const s of [-1,1]){
    const z=1.16*s;
    cut.plate([[-3.533,.057],[-3.291,.644],[-1.631,.992],[-.56,1.194],[.618,.996],[1.137,.255],[.994,-.622],
      [.359,-1.194],[-.622,-1.123],[-2.63,-.559],[-3.39,-.483]],z,.226,alloy,[[0,0,.773],[-1.53,.094,.438],[-2.499,.072,.31]]);
    g.rod(-2.536,-.659,z*.72,.103,2.646,satin,'x');g.rod(-1.905,-.659,z*.72,.174,1.173,dark,'x');
    for(let n=0;n<3;n++)g.rod(-2.109-.174*n,-.659,z*.72,.192,.079,brass,'x');
    g.block(-2.272,.714,z*.768,2.263,.127,.295,steel,-.18);
    g.rod(-1.539,.076,z,.36,.431,dark);g.bolt(-1.539,.076,z+.251,.18);
    g.cable([[-.481,.775,z],[-1.44,1.232,z],[-2.508,1.159,z],[-3.121,.617,z*.617]],.092,blue);
  }
  g.block(-2.256,.012,0,2.029,.716,1.935,lead);
  g.block(-2.453,.466,0,1.683,.29,1.812,satin,-.174);
  for(const s of [-1,1]){
    g.block(-2.258,.484*s+.104,1.316,1.803,.099,.066,lead,s*.156);
    g.bolt(-2.89,.271*s+.09,1.335,.062);
  }
  g.finish();cut.finish();
  const head=node(arm),probe=machining(head);
  for(const s of [-1,1])probe.rod(.935,0,s*.586,.127,1.667,nickel,'x');
  probe.block(.13,0,0,.695,1.069,2.075,steel);
  probe.block(.13,0,1.033,.533,.828,.142,satin);
  probe.block(.133,0,1.116,.126,.568,.057,dark);
  for(const [x,r,w,col] of [[-.278,.492,.183,nickel],[-.47,.418,.21,dark],[-.612,.363,.083,brass],[-.768,.176,.311,steel]] as const)
    probe.rod(x,0,0,r,w,col,'x');
  probe.rod(-.919,0,0,.191,.066,'#97fafa','x',true);
  probe.finish();
  return (t:number,r:Rhythm)=>{
    const deploy=ramp(54.86,55.653,t)*(1-ramp(56.37,57.09,t));
    arm.rotation.z=-.697+.67*deploy-.059*r.backbeat;
    head.position.x=-3.492-.438*deploy-.081*r.drive;
  };
}

export function towerBays(world:T.Scene){
  returnDeck(world);rollDrive(world);
  const fans=serviceBays(world),gauge=gaugeStation(world);
  return (t:number,r:Rhythm)=>{fans(t,r);gauge(t,r);};
}

// Use the bays between the temple columns as different work areas. The
// vacant arches between stations keep a line of sight into the second aisle.
function serviceBays(world:T.Scene){
  const valve=new T.Group(),k=machining(valve),panels=castings(valve);
  const casing=[[-1.88,-1.528],[1.88,-1.528],[1.88,.746],[1.297,1.429],[-1.051,1.429],[-1.88,.683]];
  panels.plate(casing,0,.65,steel,[[-.294,-.135,1.167]]);
  k.block(0,-1.764,-.611,4.086,.42,2.996,lead);
  k.block(0,-1.982,.733,3.657,.127,.281,brass);
  for(const [z,r,len,finish] of [[-.68,1.065,1.74,black],[.225,1.116,.226,satin],[.384,.976,.16,lead],
    [.496,.822,.108,brass],[.64,.739,.251,dark],[.881,.352,.259,satin]] as const)
    k.rod(-.294,-.135,z,r,len,finish);
  const fan=new T.Group(),wheel=machining(fan),rotors:T.Group[]=[];
  for(let j=0;j<16;j++){
    const a=j*tau/16;
    wheel.block(.534*cos(a),.534*sin(a),.811,.387,.108,.132,j%4?steel:satin,a+.527);
    k.bolt(-.294+1.048*cos(a),-.135+1.048*sin(a),.356,.047);
  }
  for(const s of [-1,1]){
    k.rod(s*1.72,-1.217,0,.115,1.81,lead,'x');k.block(s*2.295,-1.217,0,.32,.45,.512,steel);
    k.block(s*1.528,-.937,.37,.153,.726,.083,dark);
    k.block(s*1.528,-.937,.419,.088,.41,.03,'#75b1b9',0,true);
  }
  for(let j=0;j<5;j++){
    const d=.192*j;
    k.rod(.429+d,1.402,0,.115,.379,satin,'y');
    k.cable([[.429+d,1.541,0],[.68+d,2.28-d*.325,.21],[1.49+.559*d,2.356-.619*d,.25],
      [2.124,2.28-.615*d,-.367],[2.381,2.372-.634*d,-1.123]],.067,loom[j]);
  }
  k.finish();panels.finish();wheel.finish();
  for(const [x,y,z,rz] of [[-24.3,.92,-6.96,.067],[-13.5,-.473,-6.332,0],[8.1,1.02,-7.395,0]]){
    const v=valve.clone();world.add(v);v.position.set(x,y,z);v.rotation.z=rz;
    const rotor=fan.clone();rotor.position.set(-.294,-.135,0);v.add(rotor);rotors.push(rotor);
  }
  const wall=machining(node(world));
  for(const [x,y,z,scale] of [[-29.7,-2.788,-6.46,.84],[-18.9,-3.016,-7.08,1.06],[-8.1,-2.661,-6.242,.89],
    [13.5,-3.05,-7.274,1.183],[-13.5,8.546,-8.366,.68]]){
    wall.block(x,y-.235,z-.613,4.742,.371,3.68,lead);
    wall.block(x,y-.141,z+1.232,4.58,.146,.079,alloy);
    for(const s of [-1,1]){
      const u=x+.804*s,h=(s>0?4.328:3.526)*scale;
      wall.rod(u,y+.5*h,z,.617,h,steel,'y');wall.rod(u,y+h*.541,z,.624,h*.543,satin,'y');
      for(const f of [.058,.273,.817,.952])wall.rod(u,y+h*f,z,.689,.139,dark,'y');
      wall.rod(u,y+h,z,.482,.327,alloy,'y');wall.rod(u,y+h+.2,z,.284,.339,brass,'y');
      wall.cable([[u,y+h+.133,z],[u,y+h+.688,z],[u+s*.4,y+h+1.12,z-.16],[u+s*.613,y+h+1.35,z-1.742],
        [u+s*.613,y+h+2.12,z-2.21],[u+s*.613,5.925+(y>0?6:0),z-2.21]],.158,steel);
      wall.rod(u,y+h*.538,z+.638,.052,h*.444,lead,'y');
      wall.rod(u,y+h*.448,z+.665,.031,h*.241,s>0?'#548799':'#c27e46','y',true);
    }
  }
  // Cable bridge and terminal boxes suspended over the upper gallery.
  for(const [x,y,z,len] of [[-22.1,11.273,-5.78,16.941],[-7.939,12.182,-4.686,9.63],[9.684,10.91,-6.304,8.2]]){
    wall.block(x,y,z,len,.41,1.25,lead);
    wall.block(x,17.86,z,len,.683,1.256,steel);
    wall.block(x,17.48,z+.583,len,.093,.146,brass);
    for(const s of [-1,1]){
      wall.block(x+.283*len*s,15.39,z,.336,5.366,.487,lead,-.62*s);
      wall.rod(x+.198*len*s,17.867,z+.66,.165,.291,satin);
    }
    for(let i=0;i<4;i++){
      const h=.134*i;
      wall.cable([[x-len*.47,y,z],[x-len*.39,y-.579-h,z+.326],[x-len*.24,y-.59-h,z+.51],
        [x+len*.16,y-1.48-h*1.613,z+.649],[x+len*.371,y-.879-h,z+.649],[x+len*.467,y,z]],.086,loom[i+1]);
    }
    for(const d of [-.39,0,.39]){
      const u=x+d*len;
      wall.rod(u,(y+18.5)*.5,z,.107,18.5-y,steel,'y');
      wall.block(u,y+.51,z,1.934,1.946,1.489,lead);
      if(d===0){
        for(let n=0;n<6;n++)wall.block(u+.261*n-.652,y+.414,z+.817,.136,1.476,.28,steel,-.16);
        wall.block(u,y+1.193,z+.902,1.416,.086,.148,amber);
      }else cover(wall,u,y+.45,z+.827,1.82,1.544,satin);
      wall.rod(u,y+1.806,z,.241,.693,satin,'y');
      wall.block(u,y-.86,z,1.491,.183,.284,dark);wall.block(u,y-.884,z+.188,1.244,.104,.124,'#aed6de',0,true);
    }
  }
  wall.finish();
  return (t:number,r:Rhythm)=>{
    for(const [j,rotor] of rotors.entries())rotor.rotation.z=t*(1.16+j*.23)+r.turn*.235;
  };
}

// Beside the infeed the tracking camera looks down a deep maintenance
// pit. Three return lines hug the side of the table, then turn down into it.
function returnDeck(world:T.Scene){
  const k=machining(node(world));
  for(const [x,y,z,kind] of [[-17.44,-5.946,10.451,0],[-6.681,-9.524,13.39,1],[10.419,-8.45,7.181,2]]){
    k.block(x,y,z,7.55,.476,4.292,lead);k.block(x,y+.28,z,7.646,.135,4.386,steel);
    for(const d of [-1,1]){
      k.rod(x+2.806*d,(y-18.5)*.5,z,.407,18.5+y,lead,'y');
      for(const yOff of [.863,1.439])k.rod(x,y+yOff,z+2.021*d,.045,7.386,yOff>1?brass:steel,'x');
      for(let j=-2;j<=2;j++)k.rod(x+j*1.779,y+.846,z+2.021*d,.048,1.252,steel,'y');
      k.block(x+d*2.519,y-.86,z,.301,1.971,2.516,steel,-d*.514);
      k.block(x+2.806*d,y-.755,z,.921,.201,1.134,brass);
    }
    if(kind===0){
      for(const s of [-1,1]){
        const u=x+2.206*s;
        k.block(u,y+1.258,z,2.374,1.831,2.197,lead);cover(k,u,y+1.398,z+1.168,2.337,1.341,satin);
        k.block(u,y+2.215,z,2.422,.187,2.233,steel);
        k.rod(u,y+2.434,z,.418,.369,dark,'y');k.rod(u,y+2.645,z,.28,.157,satin,'y');
        k.cable([[u,y+2.647,z],[u,y+2.974,z],[u+.381*s,y+3.234,z-.61],[u+.41*s,y+3.127,z-1.591],
          [u+.41*s,y+2.918,z-2.76],[u+.41*s,-4.766,7.423]],.124,steel);
        for(let n=0;n<5;n++)k.block(u-.677+n*.342,y+1.168,z+1.293,.141,.293,.053,lead,.216);
      }
      for(let j=-2;j<=2;j++)k.cable([[x-1.559,y+1.684,z+j*.324],[x-.57,y+1.726,z+j*.324],
        [x+.037,y+1.221,z+j*.345],[x+.615,y+1.142,z+j*.345],[x+1.405,y+1.142,z+j*.345]],.119,j===1?brass:steel);
    }else if(kind===1){
      // A fin stack and an open service end expose the coolant headers.
      k.block(x-.686,y+1.371,z,4.747,2.06,2.117,lead);
      for(let j=0;j<17;j++)k.block(x-2.818+j*.233,y+1.436,z+.344,.098,2.21,1.786,j%4?steel:satin,-.138);
      for(const s of [-1,1]){
        k.block(x-.788,y+1.449+s*.929,z+1.26,4.282,.117,.13,alloy);
        k.rod(x-.804,y+2.682,z+.56*s,.128,4.274,satin,'x');
      }
      k.block(x+2.85,y+1.28,z,.42,1.96,2.489,satin);
      for(let j=0;j<6;j++){
        const h=y+.656+j*.283;
        k.rod(x+1.717,h,z+.979,.124,.473,alloy,'x');
        k.cable([[x+1.756,h,z+.979],[x+2.369,h,z+1.13],[x+2.762,h,z+.697],[x+2.643,h,z-.37],[x+2.179,h,z-1.04],[x+1.382,h,z-1.05]],.094,loom[j]);
      }
    }else{
      k.block(x,y+.627,z,6.292,.562,2.867,lead);
      k.block(x+2.371,y+2.106,z,1.232,2.615,2.408,steel);cover(k,x+2.371,y+2.176,z+1.236,1.145,2.11,satin);
      for(let j=0;j<6;j++){
        const u=x-2.696+.677*j;
        k.rod(u,y+1.42,z+.183,.263,1.262,steel,'y');k.rod(u,y+1.895,z+.183,.311,.287,alloy,'y');
        k.cable([[u,y+1.976,z+.183],[u,y+2.589+j*.135,z+.17],[u+.233,y+2.902+j*.135,z-.724],
          [u+.231,y+3.913,z-1.351],[u+.231,y+3.994,z-2.316]],.124,j%3===0?brass:steel);
      }
      k.rod(x,y+1.391,z+.717,.168,5.984,brass,'x');
    }
  }
  for(let n=0;n<3;n++){
    const z=8.377+.382*n;
    k.cable([[-20.209,-4.583,z],[-16.536,-4.593,z],[-14.778,-5.374,z],[-12.621,-5.393,z],[-11.062,-6.711,z],
      [-10.483,-10.225,z],[-10.438,-16.994,z]],.136,n===0?brass:steel);
  }
  k.finish();
}

// Extend the colonnade above the cable bridge and below the return decks.
// Keep these long runs in the matte building batch, well behind the tapes.
export function serviceLevels({box,shaft}:Parts){
  const slate='#192a39',iron='#293e4d',zinc='#516170',oxide='#865538',light='#68969e';
  const half=PI/2;
  // Purlins run into the distance. Leave a clear well for the drum crown.
  for(let j=-7;j<=3;j++){
    const x=j*5.4;
    box(x,18.27,1,5.32,.45,27,slate);
    box(x-2.7,17.84,1,.42,.94,27,iron);
    box(x-2.7,17.34,1,.72,.14,27,steel);
    for(let i=0;i<3;i++)shaft(x-1.74+i*.47,17.72,1,.186,27,i===1?iron:steel,half);
    for(const z of [-8.7,-1.1,5.8,12.3]){
      if(j===0&&Math.abs(z)<5)continue;
      box(x,17.32,z,5.42,1.47,.36,slate);
      box(x,16.64,z,5.42,.21,1.26,iron);
      box(x,16.53,z+.51,5.42,.084,.18,steel);
      box(x-2.46,17.31,z+.29,.16,1.18,.34,steel);
      if((j+Math.floor(z))%3===0){
        box(x,16.45,z,3.86,.26,.66,dark);
        box(x,16.36,z+.27,3.47,.104,.186,light,0,0,0,true);
      }
    }
  }
  // Overhead distribution follows the infeed and drops into the side wall.
  for(let i=0;i<5;i++){
    const col=[iron,steel,oxide,iron,zinc][i];
    shaft(-23.6,15.13+i*.36,-2.25,.147,33.6,col,0,half);
    shaft(-35.4+.52*i,1.24,-1.72,.209,32.46,col);
  }
  box(-37.94,0,-3.17,8.64,37,1.91,slate);
  box(-6.62,15.83,-3.56,.69,2.28,3.39,iron);
  box(-6.62,15.83,-1.83,.76,2.33,.14,steel);
  for(let j=-3;j<=3;j++){
    box(-34.11,4.72*j,-1.46,3.44,.37,.67,iron);
    box(-34.11,4.72*j+.123,-1.08,3.44,.089,.1,steel);
  }
  for(const x of [-39.6,-36.8,-32.4,-27,-21.6,-16.2,-10.8,-6.75]){
    box(x,16.6,-2.31,.36,3.78,.95,iron);
    box(x,14.77,-2.31,.63,.164,1.28,steel);
    box(x,15.89,-1.784,.185,2.02,.14,zinc);
    if(x>-33)continue;
    box(x,0,-1.8,.75,36,1.19,iron);
    for(let i=-3;i<=3;i++){
      box(x,4.72*i,-1.12,4.54,.38,.74,iron);
      box(x,4.72*i+.22,-.84,4.54,.077,.164,oxide);
    }
  }
  // Deep return pit. Recessed cladding, louvres and risers behind the legs,
  // a service gallery in front, then independent near-side header pipes.
  for(const side of [-1,1]){
    const count=side<0?8:2;
    const span=count*4.42,mid=side*(5.12+span/2);
    for(let j=0;j<count;j++){
      const x=side*(7.33+j*4.42);
      box(x,-13.1,1,4.39,11.1,1.74,slate);
      box(x,-12.8,2.17,4.09,10.84,.48,j%3?iron:lead);
      for(let i=0;i<5;i++){
        if(j%3===2)box(x,-10.36-i*.44,3.33,3.79,.26,.55,steel,0,-.23);
        else shaft(x+.57*(i-2),-13.28,3.37,.22,10.51,[steel,iron,zinc,iron,iron][i]);
      }
      box(x,-7.73,2.42,4.42,.45,2.99,iron);
      box(x,-8.03,3.74,4.39,.16,.33,steel);
      box(x,-14.7,4.18,4.4,1.49,.42,iron);
      box(x+2.12,-13.41,5.35,.32,10.37,1.02,steel);
      box(x,-10.33,5.05,4.42,.27,.54,lead);
      box(x,-10.19,5.29,3.16,.088,.093,j%3?steel:light,0,0,0,true);
    }
    for(const y of [-11.62,-16.17]){
      box(mid,y,6.9,span,.57,3.03,slate);
      box(mid,y+.278,6.94,span,.134,3.1,steel);
      for(const dy of [.74,1.27])shaft(mid,y+dy,8.33,.036,span,dy===.74?steel:oxide,0,half);
      for(let i=0;i<=count*2;i++)shaft(side*(5.12+i*2.21),y+.8,8.33,.048,1.04,steel);
    }
    box(side*5.44,-13.91,7.73,.74,4.51,1.53,lead);
    for(let j=0;j<count;j++){
      const x=side*(5.51+j*4.42);
      box(x,-13.22,8.38,.21,2.85,.14,iron);
      box(x,-11.72,8.46,.51,.51,.17,steel);
      if(j%3===1)box(x+side*1.82,-11.79,8.44,2.6,.062,.07,light,0,0,0,true);
    }
    for(let i=0;i<4;i++){
      const y=-12.45-i*.584;
      shaft(mid,y,8.02,.248,span,[steel,zinc,lead,oxide][i],0,half);
      for(let j=0;j<count;j++)shaft(side*(5.51+j*4.42),y,8.02,.29,.18,iron,0,half);
    }
  }
  // Carry the piping along the right aisle beneath the instrument platform.
  for(let i=0;i<5;i++){
    const x=7.86+i*.68;
    shaft(x,-13.62,6.27,.286,9.92,i===1?oxide:steel);
    for(const y of [-9.17,-10.45,-14.3])shaft(x,y,6.27,.319,.17,iron);
    shaft(12.77,-9.88-i*.59,15.7,.24,18.8,i===3?oxide:steel,half);
  }
  for(let j=0;j<4;j++){
    const z=8.44+5.4*j;
    box(13.58,-13.59,z,1.08,10,5.34,slate);
    box(12.71,-12.69,z,1.5,.48,5.4,iron);
    box(12.32,-10.95,z,.124,3.37,.31,zinc);
  }
  // Anchor the platform supports to the lower deck, with an open braced bay.
  for(const x of [-20.246,-14.634,7.613,13.225]){
    const left=x<0,z=left?10.45:7.18,y=left?-10.6:-11.26;
    box(x,y,z,.94,.31,1,iron);
    box(x,y+.18,z,.96,.074,1.04,oxide);
    box(x,y-.44,(z+6.08)/2,.62,.61,z-5.42,lead);
    if(left)box((x-17.44)/2,-8.41,z-.13,5.2,.24,.38,iron,0,0,x<-17?1:-1);
  }
  box(-17.44,-6.35,10.32,1.12,.49,.59,iron);
  // The front bridge passes just below the drum, linking both galleries.
  for(const x of [-18.76,12.99])box(x,-12.83,14.22,.64,1.96,1.28,lead);
  box(-2.87,-14.13,14.37,31.82,1.57,2.33,slate);
  box(-2.87,-13.36,14.37,31.82,.18,2.46,iron);
  for(let i=0;i<3;i++)shaft(-2.87,-12.93+i*.398,14.14,.161,31.82,[steel,iron,oxide][i],0,half);
  for(let j=-4;j<=3;j++){
    const x=j*4.42-1;
    box(x,-12.62,14.14,.25,1.57,.68,lead);
    box(x,-11.9,14.14,.27,.14,.74,steel);
    box(x,-14.57,12.3,.54,1.28,4.46,iron);
  }
}
