import * as T from 'three';
import { PI, cos, sin, tau, silk, ramp } from '../sugar/design';
import { deck } from './approach';
import { grateInner, grateMid as mid, grateOuter, grateSpan as span, mouthRadius } from './layout';
import { deckRim } from './rim';
import { ceramic, coal, ice, iron, kit, plate, steel, warm, white } from './works';

const enamel='#ffa622';

// One continuous datum from the threshold to the centre of the hatch.
// The two access panels travel underneath the outer lip of the deck.
function grating(world:T.Scene){
  const fixed=kit(world),{radial,drum,box}=fixed;
  function annulus(r0:number,r1:number,y:number,color:string){
    const mesh=new T.Mesh(new T.RingGeometry(r0,r1,192),new T.MeshPhongMaterial({color,side:T.DoubleSide}));
    mesh.rotation.x=-PI/2;mesh.position.y=y;world.add(mesh);
  }
  annulus(grateOuter,35,deck-.012,iron);annulus(grateOuter,35,deck-1.3,coal);
  annulus(mouthRadius,grateInner,deck-.025,coal);deckRim(world,fixed);
  drum(deck-.69,grateOuter,1.31,iron);drum(deck-.63,grateInner-.08,1.24,steel);
  drum(deck-1.28,grateOuter-.03,.08,ice,true);drum(deck-.56,grateInner,.09,warm,true);
  box(0,deck-.19,mid,4.82,.38,span+.18,iron);
  for(const s of [-1,1])box(2.3*s,deck,mid,.12,.04,span+.11,white,true);
  const slides:T.Group[]=[];
  for(let i=0;i<24;i++){
    const a=i*tau/24,b=a+PI/24;
    radial(b,mid,deck-.43,.21,.84,span+.19,steel);
    radial(b,mid,deck-.94,.34,.19,span+.19,iron);
    radial(b,mid,deck-.007,.05,.04,span,i%2?ice:ceramic,true);
    radial(a,grateOuter+2.38,deck,4.6,.03,.1,i%3?ceramic:enamel,true);
    radial(a,27,deck,.07,.035,11.9,steel);
    for(let k=-4;k<=4;k++){
      radial(a+k*.028,grateOuter,deck-.03,.24,.12,.48,k%2?coal:enamel,k%2===0);
    }
    if(!i)continue;
    const sliding=i===4||i===12;
    let panel=fixed;
    if(sliding){
      const rail=new T.Group();world.add(rail);slides.push(rail);panel=kit(rail);
    }
    for(let j=-4;j<=4;j++)panel.radial(a+j*.026,mid,deck-.16,.055,.26,span,j%3?iron:steel);
    for(let j=0;j<12;j++){
      const r=grateInner+(j+.5)*span/12;
      panel.radial(a,r,deck-.17,r*.259,.21,j%4?.055:.115,j%4?iron:steel);
    }
    if(sliding){
      panel.radial(a,grateInner+.09,deck-.24,grateInner*.24,.47,.18,enamel,true);panel.finish();
    }
  }
  fixed.finish();
  return (t:number)=>slides.forEach((panel,j)=>{
    const a=j?PI:PI/3,at=j?134.12:130.019;
    const open=ramp(at-.72,at-.13,t)-ramp(at+.31,at+.88,t);
    panel.position.set((span+.3)*sin(a)*open,-.79*ramp(0,.2,open),(span+.3)*cos(a)*open);
  });
}

function reload(world:T.Scene){
  const track=kit(world),bridge=new T.Group(),trolley=new T.Group(),grab=new T.Group();
  world.add(bridge);bridge.add(trolley);trolley.add(grab);
  const truss=kit(bridge),motor=kit(trolley),clamp=kit(grab);
  for(const s of [-1,1]){
    const x=19.75*s;
    track.box(x,16.8,0,1.39,.93,43,steel);track.box(x,17.35,0,.62,.3,43,ceramic);
    track.box(x-s*.7,16.64,0,.06,.12,43,ice,true);
    for(let i=-2;i<=2;i++){
      const z=i*9.9;
      track.box(x,11.4,z,1.13,10.7,1.23,steel);track.box(x,6.83,z,2.2,1.58,2.3,iron);
      track.box(x-s*.59,11.9,z,.1,8.6,.33,enamel,true);
      for(let k=0;k<5;k++)track.box(x-s*1.11,6.45+.22*k,z,.07,.105,2.17,k%2?enamel:coal,true);
    }
    truss.box(x,18.08,0,2.41,1.26,5.11,iron);
    truss.box(0,18.54,1.58*s,40,1.98,.81,enamel);
    truss.box(0,19.51,1.58*s,40,.28,1.04,steel);
    truss.box(0,17.54,1.58*s,40,.29,1.04,coal);
    truss.box(0,17.37,1.58*s,36,.085,.29,white,true);
    for(let i=-8;i<=8;i++){
      truss.box(i*2.21,18.54,2*s,.42,1.9,.11,Math.abs(i)>6?coal:iron,false,0,0,i%2?.7:-.7);
      truss.box(i*2.21,19.97,1.91*s,.07,.91,.08,ceramic);
    }
    truss.box(0,20.4,1.91*s,36,.08,.08,enamel);
    motor.box(0,18.61,2.18*s,5.69,2.69,.54,iron);
    motor.box(0,17.24,2.18*s,5.69,.1,.54,warm,true);
    motor.box(2.47*s,17.86,0,.63,2.15,4.04,enamel);
    clamp.box(1.27*s,2.09,0,.38,4.2,2.47,iron);
    clamp.box(1.29*s,.51,0,.47,.64,2.56,enamel);
    clamp.box(1.28*s,2.29,1.26,.24,2.71,.09,white,true);
    clamp.box(0,4.27,s*.96,3.61,.8,.71,enamel);
  }
  plate(trolley,'RF  /  13',5.28,2.09,white).position.set(0,18.6,2.47);
  plate(bridge,'RELOAD',6.33,1.58,coal,enamel).position.set(-8.55,18.53,2.06);
  motor.box(0,17.21,0,4.82,.87,3.85,steel);
  clamp.box(0,4.32,0,3.24,.87,2.99,steel);
  clamp.box(0,1.94,0,2.23,3.8,2.12,coal);
  for(let i=0;i<6;i++){
    clamp.box((i-2.5)*.34,1.97,0,.247,3.36,2.16,silk[i],true);
    clamp.box((i-2.5)*.34,1.97,1.09,.049,3.36,.08,white,true);
  }
  for(const k of [track,truss,motor,clamp])k.finish();
  const piston=new T.Group(),rods=kit(piston);trolley.add(piston);
  for(const s of [-1,1])for(const v of [-1,1])rods.cylinder(s*1.23,.5,v*.83,.152,1,ceramic);
  rods.cylinder(0,.5,0,.78,1,iron);rods.finish();
  return (t:number)=>{
    const hoist=ramp(127.62,128.69,t),returning=ramp(128.36,130.2,t);
    bridge.position.z=-17.7*returning;
    trolley.position.x=-13.4*ramp(128.25,129.78,t);
    grab.position.y=deck+5.26*hoist-4*ramp(130.2,131.38,t);
    piston.position.y=grab.position.y+4.35;piston.scale.y=17.3-piston.position.y;
  };
}

export function loadingDeck(world:T.Scene){
  const panels=grating(world),crane=reload(world);
  return (t:number)=>{panels(t);crane(t);};
}
