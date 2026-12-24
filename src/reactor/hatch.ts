import * as T from 'three';
import { PI, cos, sin, tau, silk, ramp } from '../sugar/design';
import { deck } from './approach';
import { mouthRadius as R } from './layout';
import { ceramic, coal, iron, kit, plate, steel, warm, white } from './works';

// Indexed by physical sector (+Z first). The drum fill alternates across the bore.
export const releases=[135.229,136.380,136.001,135.420,136.578,135.805];
const edges=[.125,3.55,6.94,R-.09];
const alloy='#aab9bc',enamel='#f3ad33';

function shell(row:number){
  const shape=new T.Shape(),inner=edges[row]+.044,outer=edges[row+1]-.044;
  // Keep even-width joint lines all the way to the centre.
  const sweep=(r:number,sign:number)=>{
    const half=PI/6-.052/r;
    for(let i=-18;i<=18;i++){
      const a=i*half*sign/18;
      if(i===-18&&sign===1)shape.moveTo(r*sin(a),r*cos(a));
      else shape.lineTo(r*sin(a),r*cos(a));
    }
  };
  sweep(outer,1);sweep(inner,-1);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:.205,bevelThickness:.028,bevelSize:.029,bevelSegments:2});
  geo.rotateX(PI/2);
  return new T.Mesh(geo,new T.MeshPhongMaterial({color:row===1?alloy:ceramic,specular:0xafbcc0,shininess:47}));
}

function fittings(leaf:T.Group,row:number,i:number){
  const k=kit(leaf),dye=silk[i];
  const a=edges[row],b=edges[row+1];
  for(const side of [-1,1]){
    const angle=side*.478;
    if(row)k.radial(angle,(a+b)/2,.04,.158,.022,b-a-.27,iron);
    k.radial(side*.427,b-1.35,.052,.082,.02,2.19,row?warm:steel,row>0);
    for(const r of [a+.34,b-.32])if(r>1){
      k.cylinder(sin(angle)*r,.048,cos(angle)*r,.097,.047,iron);
      k.cylinder(sin(angle)*r,.074,cos(angle)*r,.058,.03,alloy);
    }
  }
  if(row===0){
    for(let j=-2;j<=2;j++){
      k.radial(.117*j,2.25,.052,.131,.06,1.87-.3*Math.abs(j),coal);
      k.radial(.117*j,2.84,.086,.086,.013,.38,dye,true);
    }
    k.box(0,.045,.97,.47,.045,.42,iron);k.box(0,.078,.97,.33,.02,.16,white,true);
  }else if(row===1){
    k.box(0,.048,5.34,2.98,.06,2.51,iron);
    k.box(0,.083,5.34,2.7,.026,2.28,coal);
    for(let j=-2;j<=2;j++){
      k.box(0,.105,5.34+j*.41,2.35,.027,.209,dye,true);
      k.box(-1.08,.125,5.34+j*.41,.085,.016,.2,white,true);
    }
    for(const s of [-1,1])for(let j=0;j<5;j++)k.radial(s*.351,5.28+j*.24,.053,.33,.048,.098,steel);
  }else{
    const id=plate(leaf,`0${i+1}`,1.43,.83,iron,ceramic);
    id.position.set(0,.04,8.17);id.rotation.x=-PI/2;
    for(const s of [-1,1]){
      k.radial(s*.292,8.34,.052,1.04,.06,1.83,steel);
      k.radial(s*.292,8.34,.09,.72,.035,1.51,iron);
      k.radial(s*.292,8.42,.12,.31,.04,1.03,alloy);
      for(let j=0;j<4;j++)k.radial(s*(.139+j*.02),8.4,.046,.077,.027,j===0?1.92:.62,iron);
    }
    for(let j=-7;j<=7;j++)k.radial(j*.063,9.61,.061,.51,.069,.27,j%3?iron:dye,j%3===0);
  }
  k.finish();
}

export function shutters(world:T.Group){
  const rotor=new T.Group(),lock=kit(rotor),rails=kit(world);
  rotor.name='RF_LockRing';rotor.position.y=deck;world.add(rotor);
  for(let j=0;j<96;j++){
    const a=j*tau/96;
    lock.radial(a,R-.38,.093,.67,.16,.66,iron);
    lock.radial(a,R-.35,.188,.55,.071,.38,j%4?steel:enamel);
    lock.radial(a,R-.61,.185,.4,.061,.049,j%4?ceramic:warm,true);
  }
  const blanks=[0,1,2].map(shell);
  const sectors=releases.map((at,i)=>{
    const pivot=new T.Group(),bolt=new T.Group(),latch=kit(bolt),a=i*PI/3;
    pivot.name=`RF_Sector_0${i+1}`;pivot.rotation.y=a;pivot.position.y=deck;
    world.add(pivot);pivot.add(bolt);bolt.name=`RF_Bolt_0${i+1}`;
    latch.box(0,.32,10.18,1.01,.18,1.84,iron);
    latch.box(0,.424,10.31,.69,.08,1.35,enamel);
    latch.box(0,.472,10.53,.32,.03,.68,coal);
    for(const s of [-1,1]){
      latch.cylinder(s*.39,.36,9.55,.109,.21,steel);
      rails.radial(a+s*.046,11.38,deck+.21,.144,.22,1.06,steel);
      rails.radial(a+s*.39,13.92,3.41,.24,.49,5.45,iron);
    }
    latch.finish();
    const leaves=blanks.map((blank,row)=>{
      const leaf=new T.Group();leaf.name=`RF_Shutter_0${i+1}_${row}`;
      pivot.add(leaf);leaf.add(blank.clone());fittings(leaf,row,i);return leaf;
    });
    return {leaves,bolt,at};
  });
  rails.finish();lock.finish();
  const signal=new T.Mesh(new T.TorusGeometry(R+.15,.056,8,144),new T.MeshBasicMaterial({color:white}));
  signal.rotation.x=PI/2;signal.position.y=deck+.138;world.add(signal);
  return (t:number)=>{
    const wind=ramp(134.43,134.865,t),seat=ramp(136.57,136.769,t);
    rotor.rotation.y=-.54*wind+.024*ramp(134.865,134.96,t)+.128*seat;
    const light=Math.max(...[129.268,135.805].map(at=>Math.exp(-Math.abs(t-at)*13)));
    signal.visible=light>.03;signal.material.color.set(white).multiplyScalar(1.75*light);
    sectors.forEach(({leaves,bolt,at},i)=>{
      const age=t-at;
      const unlock=i%2?135.42:135.229;
      bolt.position.z=.84*ramp(unlock-.094,unlock,t)+.59*ramp(-.087,.025,age);
      leaves.forEach((leaf,j)=>{
        // Three separate guide heights. The nose travels farthest, under both
        // wider leaves; the outer shoe stops first, visible through the grating.
        const drop=ramp(-.036+.017*j,.142+.017*j,age);
        const slide=ramp(.17+.014*j,.55-.048*j,age);
        const park=11.04+.47*j-edges[j];
        const settle=.089*ramp(.55-.048*j,.608-.048*j,age);
        leaf.position.set(0,-.09-(2.025-.43*j)*drop,(park+.089)*slide-settle);
      });
    });
  };
}
