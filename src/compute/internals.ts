import * as T from 'three';
import { black, castings, copper, machining, nickel, node, oxide, steel } from '../studio/machining';
import { ramp } from '../sugar/design';
import { board, chipX, chipY, gold, pcb } from './package';

// The front is -Y. Two liquid-cooled compute boards share a central fibre
// channel. The side rails, two drive carriers and plugs stay inside one slot.
const sides=[-1,1],brass='#c17b51',graphite='#282f3d',tab='#3295ba';
const cpu=-chipX,bank=[chipY,chipY+3];
const fanY=-2.117,fanPitch=.965,drivePitch=.773;
export const hingeHeight=.982;
function unit(root:T.Group,name:string,x=0,y=0,z=0){
  const g=node(root,x,y,z);g.name=name;return g;
}

function motherboard(root:T.Group,s:number){
  const blade=unit(root,'Compute / system board',0,0,.206);
  board(node(blade,s*2.315,2.56),4.41,6.36);
  const m=machining(blade),ram=unit(root,'Memory / paired banks'),cards=machining(ram);
  // Underside standoffs, socket lands and regulated power on the short
  // side of each package. Air channels stay open parallel to Y.
  for(const x of [.29,4.415])for(const y of [-.46,2.818,5.6]){
    m.rod(s*x,y,-.133,.081,.095,steel);
    m.bolt(s*x,y,.02,.063);
  }
  for(const y of bank){
    m.block(s*cpu,y,.013,2.47,2.092,.026,oxide);
    for(const a of sides)for(const b of sides){
      m.block(s*(cpu+a*1.206),y+b*.934,.063,.078,.132,.101,steel);
      m.bolt(s*(cpu+a*1.206),y+b*.934,.122,.039);
    }
    // Four DIMMs per socket. Both rows have keyed edge connectors, double
    // sided packages, ejector clips and a narrow, exposed gold finger.
    for(let k=0;k<4;k++){
      const x=s*(3.574+k*.239);
      m.block(x,y,.069,.152,2.39,.136,k%2?black:graphite);
      m.block(x,y,.139,.069,2.192,.017,black);
      for(const a of sides){
        m.block(x,y+a*1.163,.16,.135,.111,.254,k%2?steel:tab);
        m.block(x,y+a*1.147,.292,.119,.126,.037,nickel);
      }
      cards.block(x,y,.731,.052,2.172,.772,pcb);
      cards.block(x,y,.363,.054,2.132,.032,gold);
      cards.block(x,y,1.104,.058,2.142,.022,k%2?graphite:'#728dad');
      for(let j=0;j<8;j++)for(const a of sides){
        const v=y+(j-3.5)*.256;
        cards.block(x+a*.045,v,.767,.041,.217,.395,black);
        cards.block(x+a*.067,v,.87,.006,.119,.018,steel);
      }
      for(const a of sides)cards.block(x+a*.028,y-.62,.497,.009,.66,.103,'#c3c1b0');
    }
    for(let j=0;j<10;j++){
      const x=s*(1.103+j*.249),v=y-1.79;
      m.block(x,v,.077,.185,.184,.154,graphite);
      m.block(x,v,.16,.155,.15,.014,steel);
      m.rod(x,v+.209,.109,.081,.212,nickel);
      m.rod(x,v+.209,.217,.064,.007,j%4?graphite:gold);
      m.block(x,v+.392,.047,.166,.103,.094,black);
    }
    for(let j=0;j<5;j++){
      const v=y+(j-2)*.425;
      m.block(s*.247,v,.042,.175,.302,.084,black);
      for(const a of sides)m.block(s*.247,v+a*.127,.085,.109,.032,.008,gold);
    }
  }
  m.finish();cards.finish();
  return (t:number)=>{
    const i=s<0?0:1;
    blade.visible=t>206.78;blade.position.z=.206-4*(1-ramp(206.78,207.285+.08*i,t));
    // The last carrier comes from the side. Seat the DIMMs after it clears.
    ram.visible=t>208.081+i*.085;
    ram.position.z=12*(1-ramp(208.081+i*.085,208.434+i*.176,t))+.102*seatBounce(t-208.434-i*.176);
  };
}

function serial(root:T.Group,x:number,y:number,tag:string){
  const stamp=document.createElement('canvas');stamp.width=512;stamp.height=144;
  const c=stamp.getContext('2d')!;
  c.fillStyle='#121b27';c.fillRect(0,0,512,144);
  c.fillStyle='#e1e6e6';c.font='bold 71px monospace';c.fillText('RF / '+tag,27,87);
  c.fillStyle='#538eaa';c.fillRect(28,105,287,9);
  for(let i=0;i<26;i++){
    c.fillStyle=i%4?'#c7d4df':'#6b7880';
    c.fillRect(350+5*i,29,i%3?2:4,85);
  }
  const map=new T.CanvasTexture(stamp);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const badge=new T.Mesh(new T.PlaneGeometry(.776,.218),new T.MeshPhongMaterial({map,shininess:18}));
  badge.name='Cold plate / '+tag;badge.position.set(x,y,1.024);root.add(badge);
}

function coldPlates(root:T.Group,s:number){
  const cooler=unit(root,'Cooling / parallel supply and return'),k=machining(cooler),plates=castings(cooler);
  // Fixed supply and return rails run below the optical links. The plugs
  // at the rear line up with the dry-break couplings on the rack.
  for(const a of sides){
    const x=s*(.702+.126*a);
    k.rod(x,3.271,.404,.083,6.984,brass,'y');
    for(const y of [-.21,.61,2.25,3.61,5.225,6.28])k.rod(x,y,.404,.104,.106,nickel,'y');
    for(const y of [.61,2.25,3.61,5.225])k.block(x,y,.258,.182,.148,.105,graphite);
    k.rod(x,6.77,.404,.116,.384,steel,'y');
    k.rod(x,6.928,.404,.112,.073,a<0?tab:copper,'y');
    k.rod(x,7.019,.404,.074,.143,nickel,'y');
    k.rod(x,7.091,.404,.052,.007,black,'y');
  }
  for(const y of bank){
    const x=s*cpu;
    // The copper shoe follows the exposed die. The isolating gasket, dark
    // manifold and two separate nickel clamps have different footprints.
    const oct=(w:number,h:number,b:number)=>[[-w,-h+b],[-w+b,-h],[w-b,-h],[w,-h+b],
      [w,h-b],[w-b,h],[-w+b,h],[-w,h-b]].map(([u,v])=>[x+u,y+v]);
    k.block(x,y,.591,1.841,1.205,.12,'#cb7b4c');
    plates.plate(oct(1.096,.935,.217),.683,.072,brass);
    plates.plate(oct(1.075,.913,.234),.735,.042,black);
    plates.plate(oct(1.035,.898,.234),.823,.157,'#303c4b');
    plates.plate(oct(.752,.793,.19),.921,.084,oxide);
    // A milled recess, interrupted fins and an inset unit identifier.
    k.block(x,y+.188,.962,1.296,.923,.047,black);
    for(let j=-7;j<=7;j++){
      const end=Math.abs(j)>4;
      k.block(x+j*.079,y+(end?.17:.347),.994,.043,end?.795:.461,.038,end?steel:graphite);
    }
    k.block(x,y-.101,.997,.846,.269,.048,steel);
    serial(cooler,x,y-.101,(s<0?'A':'B')+(y===chipY?'1':'2'));
    for(const a of sides){
      const rail=x+a*.943;
      const outline=[[-.184,-.67],[-.102,-.79],[.083,-.79],[.185,-.67],[.185,-.42],
        [.109,-.33],[.109,.33],[.185,.42],[.185,.67],[.083,.79],[-.102,.79],[-.184,.67]];
      const holes=sides.map(b=>[rail,y+b*.589,.096]);
      plates.plate(outline.map(([u,v])=>[rail+a*u,y+v]),.931,.096,nickel,holes);
      k.block(rail-a*.041,y,.985,.081,.635,.023,graphite);
      for(const b of sides){
        k.rod(rail,y+b*.589,.955,.076,.107,black);
        k.rod(rail,y+b*.589,.997,.112,.033,steel);
        k.bolt(rail,y+b*.589,1.029,.079);
      }
      // Port colour is carried by a single thin witness band.
      k.block(x+a*.531,y-.401,.972,.166,.041,.022,a<0?copper:tab);
    }
    for(const a of sides){
      const plug=x+s*a*.524,rail=s*(.702-.126*a),bend=y-1.28-.119*a;
      k.rod(plug,y-.759,.932,.155,.113,steel);
      k.rod(plug,y-.759,.997,.131,.035,nickel);
      k.rod(plug,y-.759,1.026,.129,.025,a<0?copper:tab);
      k.rod(plug,y-.759,1.064,.116,.052,graphite);
      k.rod(plug,y-.759,1.096,.093,.022,nickel);
      k.rod(rail,bend,.611,.103,.418,nickel);
      k.rod(rail,bend,.783,.109,.064,a<0?copper:tab);
      k.cable([[plug,y-.759,1.079],[plug,y-.907,1.156],[plug-s*.13,bend+.079,1.164],
        [plug-s*.427,bend,1.14],[rail+s*.25,bend,1.109],[rail+s*.042,bend,.986],[rail,bend,.792]],
        .072,a<0?'#433733':graphite);
    }
  }
  plates.finish();k.finish();
  return (t:number)=>{
    const i=s<0?0:1;
    cooler.visible=t>209.25+i*.29;
    cooler.position.z=17*(1-ramp(209.25+i*.29,210.46+.412*i,t))+.083*seatBounce(t-210.46-.412*i);
  };
}

function fanWall(root:T.Group,s:number){
  const bank=unit(root,'Air / removable fan cassette',0,fanY,.589),c=machining(bank);
  const rotors:T.Group[]=[];
  for(let j=0;j<4;j++){
    const x=s*(1.136+j*fanPitch);
    // Axial fans lie across the chassis, drawing through the drive sleds.
    // The metal collars have actual openings on both sides.
    const hub=unit(bank,'Air / axial rotor '+(j+1),x);hub.rotation.x=Math.PI/2;
    const rim=machining(hub);
    rim.ring(0,.474,.418,.594,graphite);
    for(const z of [-.306,.306])rim.ring(z,.473,.413,.023,steel);
    for(const a of sides)for(const b of sides){
      rim.rod(.403*a,.405*b,0,.053,.641,black);
      rim.bolt(.403*a,.405*b,.326,.046);
    }
    for(let a=0;a<4;a++){
      const u=a*Math.PI/2+.215;
      rim.block(.251*Math.cos(u),.251*Math.sin(u),-.288,.49,.035,.052,steel,u);
    }
    rim.rod(0,0,-.237,.118,.152,black);rim.finish();
    const rotor=unit(hub,'Air / impeller'),web=castings(rotor),r=machining(rotor);
    r.rod(0,0,0,.134,.412,oxide);
    r.rod(0,0,.213,.094,.023,steel);
    r.rod(0,0,.228,.052,.015,black);r.finish();
    for(let k=0;k<7;k++){
      const angle=k*2*Math.PI/7;
      web.plate([[.121,-.16],[.242,-.1],[.396,.161],[.396,.59],[.243,.363],[.119,.378]]
        .map(([radius,u])=>[radius*Math.cos(angle+u),radius*Math.sin(angle+u)]),.019,.083,'#41495d');
    }
    web.finish();rotors.push(rotor);
    for(const a of sides)c.block(x,0,a*.484,.955,.68,.079,oxide);
    c.block(x,0,.538,.787,.537,.039,graphite);
    c.block(x,.043,.572,.529,.106,.038,j%2?tab:steel);
    for(const a of sides)c.block(x+a*.283,.043,.56,.068,.166,.076,nickel);
    for(let a=-2;a<=2;a++)c.block(x+a*.071,-.176,.559,.035,.146,.01,black);
  }
  for(let j=0;j<=4;j++)c.block(s*(.654+j*fanPitch),0,0,.044,.679,.957,steel);
  c.finish();
  return (t:number)=>{
    const i=s<0?0:1;
    bank.visible=t>207.965+.09*i;
    bank.position.z=.589+12*(1-ramp(207.965+.09*i,208.692+.143*i,t));
    const age=Math.max(0,t-212.245);
    rotors.forEach((r,j)=>r.rotation.z=.79*j-(6+.13*j)*age*ramp(0,.34,age));
  };
}

function storage(root:T.Group,s:number){
  const sled=unit(root,'Storage / four NVMe carriers'),p=machining(sled);
  // Slim vertical backplane. The slotted upper section feeds the fans.
  p.block(s*2.964,-2.994,.244,3.101,.093,.385,pcb);
  p.block(s*2.964,-2.994,.748,3.101,.101,.077,graphite);
  p.block(s*2.964,-4.922,.095,3.107,3.74,.109,oxide);
  for(let j=0;j<4;j++){
    const x=s*(1.802+drivePitch*j);
    p.block(x,-3.064,.303,.564,.134,.163,black);
    p.block(x,-3.118,.311,.419,.123,.051,gold);
    p.block(x,-2.994,.585,.084,.085,.304,pcb);
    p.block(x,-4.985,.385,.663,3.55,.459,steel);
    for(const a of sides)p.block(x+.344*a,-4.99,.429,.037,3.56,.566,graphite);
    p.block(x,-4.903,.62,.642,3.328,.038,nickel);
    p.block(x,-5.145,.641,.505,1.368,.019,oxide);
    p.block(x,-5.263,.656,.402,.906,.012,'#bfc6c7');
    for(let k=0;k<10;k++)p.block(x,-5.604+k*.053,.665,.351-(k%3)*.06,.015+(k%2)*.013,.005,black);
    for(let k=0;k<7;k++)p.block(x+(k-3)*.072,-3.929,.655,.032,.65,.029,graphite);
    p.block(x,-6.705,.48,.705,.259,.636,black);
    p.block(x,-6.685,.833,.453,.195,.085,tab);
    p.block(x,-6.67,.875,.262,.089,.021,steel);
    for(const a of sides)p.bolt(x+a*.237,-6.151,.658,.038);
  }
  p.finish();
  // Each air guide pivots over its own carriers. Cut-outs expose the
  // individual drive labels. The centre channel stays open for the loom.
  const lid=unit(root,'Air / hinged drive baffle',s*4.529,-4.911,hingeHeight),l=machining(lid);
  for(const y of [-1.296,.45,1.475])l.block(-s*1.541,y,0,3.105,.162,.089,graphite);
  for(let j=0;j<=4;j++)l.block(-s*(.019+j*.768),0,0,.092,3.067,.087,steel);
  for(const y of [-1.28,1.28]){
    l.rod(0,y,0,.096,.278,nickel,'y');
    l.bolt(-s*3.079,y,.059,.057);
  }
  for(let k=0;k<7;k++)l.block(-s*1.541,.634+k*.113,-.023,3.027,.048,.054,oxide);
  l.finish();
  return (t:number)=>{
    const i=s<0?0:1;
    sled.visible=t>208.055+i*.118;
    sled.position.y=-17*(1-ramp(208.055+i*.118,208.63+.375*i,t));
    lid.visible=t>209.01+i*.11;
    lid.position.z=hingeHeight+11*(1-ramp(209.01+i*.11,210.27+i*.11,t));
    lid.rotation.y=s*1.43*(1-ramp(210.43+i*.12,211.442+i*.211,t));
  };
}

function io(root:T.Group,s:number){
  const rear=unit(root,'Rear / PCIe I-O and redundant DC supply'),m=machining(rear);
  // A low-profile NIC and a separate power cartridge leave room inboard
  // for both couplings. All ports exit through the back of the enclosure.
  board(node(rear,s*2.046,6.342,.218),1.984,1.122);
  m.block(s*2.046,5.771,.239,1.77,.121,.144,black);
  for(let j=0;j<18;j++)m.block(s*(1.324+.083*j),5.78,.313,.032,.084,.016,gold);
  m.block(s*2.043,6.151,.301,1.453,.617,.154,black);
  for(let j=0;j<24;j++)m.block(s*(1.42+.054*j),6.145,.524,.024,.572,.315,j%6?steel:nickel);
  for(const a of sides){
    const x=s*(2.042+a*.425);
    m.block(x,6.78,.471,.781,.526,.466,nickel);
    m.block(x,7.049,.469,.682,.019,.32,black);
    for(let k=0;k<10;k++)m.block(x+(k-4.5)*.053,7.061,.364,.029,.021,.049,gold);
    m.block(x,6.779,.716,.39,.103,.025,tab);
  }
  const x=s*3.787;
  m.block(x,6.416,.51,1.376,1.224,.917,steel);
  m.block(x,6.39,.989,1.311,1.12,.043,nickel);
  m.block(x,6.38,1.017,.908,.666,.024,graphite);
  for(let j=0;j<9;j++)m.block(x+(j-4)*.089,6.39,1.034,.038,.521,.011,black);
  for(const a of sides){
    m.block(x+a*.385,5.784,.38,.201,.188,.241,black);
    m.block(x+a*.385,5.725,.486,.137,.089,.07,brass);
    m.bolt(x+a*.561,6.87,1.022,.064);
  }
  m.block(x,7.046,.536,.787,.06,.484,black);
  m.block(x,7.082,.498,.496,.03,.222,brass);
  m.block(x,6.81,1.049,.597,.084,.056,tab);
  m.finish();
  return (t:number)=>{
    const i=s<0?0:1;
    rear.visible=t>208.15+i*.1;
    rear.position.y=7*(1-ramp(208.15+i*.1,209.062+i*.194,t));
  };
}

export function populate(root:T.Group,s:number){
  const half=unit(root,s<0?'Tray / A':'Tray / B');
  const update=[motherboard,coldPlates,storage,fanWall,io].map(make=>make(half,s));
  return (t:number)=>update.forEach(step=>step(t));
}

// Receiver card between the two NVMe cages. Its short links terminate on
// the perforated drive backplanes. The removable loom plugs in from above.
export function receiver(root:T.Group){
  const card=unit(root,'Front / fabric controller and fan headers'),m=machining(card);
  board(node(card,0,-4.891,.189),2.683,3.93);
  m.block(0,-5.905,.282,1.066,1.408,.166,black);
  m.block(0,-5.905,.396,1.024,1.329,.078,brass);
  for(let i=-6;i<=6;i++)m.block(i*.076,-5.905,.511,.039,1.297,.181,i%4?steel:nickel);
  for(const s of sides){
    m.block(s*1.012,-6.138,.386,.651,.88,.418,graphite);
    m.block(s*1.012,-6.302,.584,.54,.443,.076,steel);
    for(const y of [-3.081,-4.54,-6.683]){
      m.rod(s*1.234,y,.068,.067,.08,steel);
      m.bolt(s*1.234,y,.212,.053);
    }
    for(let j=0;j<5;j++){
      m.block(s*.849,-5.44+j*.233,.27,.392,.166,.149,black);
      m.block(s*1.188,-5.44+j*.233,.249,.086,.133,.109,gold);
      m.rod(s*1.156,-4.241+j*.19,.271,.065,.159,nickel);
    }
    m.block(s*.746,-3.279,.285,.327,.586,.19,oxide);
    m.block(s*.746,-3.279,.39,.258,.477,.02,steel);
    m.block(s*.325,-3.661,.243,.514,.265,.071,black);
    // Wire relief and power tails along the open side of each cassette.
    for(let j=0;j<3;j++){
      const y=-3.781+j*.115;
      m.cable([[s*.917,y,.297],[s*1.016,y,.429],[s*1.218,y+.243,.456],
        [s*1.367,y+.409,.507],[s*(1.58+.127*j),-3.207,.532],[s*(1.58+.127*j),-3.033,.313]],
        .038,j?graphite:brass);
    }
    m.block(s*.399,-2.998,.302,.339,.189,.196,black);
    for(let j=0;j<4;j++)m.block(s*(.304+j*.064),-2.967,.407,.031,.089,.021,nickel);
    m.cable([[s*.4,-2.956,.319],[s*.415,-2.798,.341],[s*.591,-2.696,.357],
      [s*.693,-2.58,.521],[s*.685,-2.436,.82]],.038,graphite);
    m.block(s*.694,-2.471,.851,.149,.157,.214,black);
  }
  m.finish();
  return (t:number)=>{
    card.visible=t>209.055;
    card.position.z=8*(1-ramp(209.055,209.688,t));
  };
}

// Two-frame spring return after the guide stops. Never penetrate the socket.
export function seatBounce(age:number){
  return age>0&&age<.182 ? Math.sin(Math.PI*age/.182)*Math.exp(-age*6) : 0;
}
