import * as T from 'three';
import { aqua, black, copper, machining, metal, nickel, node, oxide, porcelain, steel } from '../studio/machining';
import { cos, sin, tau, ramp } from '../sugar/design';

export type Part='case'|'pipes'|'ram'|'girder'|'rail'|'motor'|'rocker'|'spring';
export type Drive=(travel:number,seat:number)=>void;
const gun='#303c50',brass='#c48031',blue='#33629c';
export const amber='#ffb914';
const finishes=new Map<string,T.MeshPhongMaterial>();
export function plate(shape:T.Shape,depth:number,bevel:number,paint:string){
  if(!finishes.has(paint)){
    const alloy=metal.clone();alloy.onBeforeCompile=metal.onBeforeCompile;alloy.color.set(paint);
    // Powder-coated faces keep their colour under the inspection lamp.
    alloy.specular.set(0x4b505c);alloy.shininess=48;
    finishes.set(paint,alloy);
  }
  const body=new T.ExtrudeGeometry(shape,{depth,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel,curveSegments:20});
  return new T.Mesh(body,finishes.get(paint));
}

// The pinion is mounted on the drive shaft, independent of the pivoting
// housing. A visible key and the three relief holes show how far it turns.
function pinion(frame:T.Group,x:number,z:number,r:number,drives:Drive[],reverse=false){
  const wheel=node(frame,x,0,z),k=machining(wheel);
  wheel.scale.setScalar(r);
  k.rod(0,0,0,.82,.29,brass);k.rod(0,0,.158,.746,.089,'#ffdb81');
  for(let j=0;j<12;j++){
    const a=j*tau/12;
    k.block(.858*cos(a),.858*sin(a),.059,.277,.239,.29,'#f4c470',a);
    if(!(j%4))k.rod(.469*cos(a),.469*sin(a),.218,.148,.052,gun);
  }
  k.rod(0,0,.192,.297,.153,oxide);k.bolt(0,0,.29,.196);k.finish();
  drives.push((p,seat)=>{wheel.rotation.z=(reverse?-1:1)*(3.82*ramp(.23,1,p)+.17*seat);});
}

// Curved cheek, trapped bushing and a contrasting, inset race. The rear
// cheek and the loom remain visible even when the arm folds edge-on.
function rocker(frame:T.Group,l:number,paint:string,openEnd:boolean){
  const k=machining(frame),face=new T.Shape();
  face.moveTo(-.36,-.183);face.quadraticCurveTo(-.16,-.614,.36,-.4);
  face.bezierCurveTo(l*.42,-.18,l*.47,-.69,l-.11,-.496);
  face.lineTo(l+.295,-.351);face.lineTo(l+.29,.235);
  face.bezierCurveTo(l*.78,.163,l*.69,.301,l*.55,.513);
  face.quadraticCurveTo(-.32,.895,-.36,.114);face.closePath();
  const rear=plate(face,.226,.037,gun),front=plate(face,.246,.049,paint);
  rear.position.z=-.498;front.position.z=.161;frame.add(rear,front);
  for(const x of [0,l]){
    k.rod(x,0,-.052,.385,.584,steel);
    if(openEnd&&x===l)continue;
    k.rod(x,0,.438,.274,.074,gun);
    k.rod(x,0,.508,.21,.106,x?blue:brass);k.bolt(x,0,.587,.15);
  }
  for(let j=0;j<3;j++){
    const z=.109-j*.132;
    k.cable([[0,0,z],[.18*l,.335,z],[.45*l,.499,z],[.8*l,.337,z],[l,0,z]],.063,[nickel,blue,black][j]);
  }
  k.cable([[.254*l,.459,.452],[.406*l,.431,.459],[.636*l,.22,.46],[.819*l,.118,.456]],.058,blue);
  k.rod(.53*l,-.066,.47,.138,.087,gun);k.bolt(.53*l,-.066,.518,.099);
  k.finish();
}

// Use one stroke width as the unit here. Each assembly runs between two
// pin centres on local X. Adjacent links can share one visible bearing.
export function stroke(parent:T.Group,part:Part,length:number,d:number,paint:string,drives:Drive[],sharedPin=false){
  const frame=node(parent),k=machining(frame),l=length/d,m=l/2;
  frame.scale.setScalar(d);
  switch(part){
    case 'rocker':rocker(frame,l,paint,sharedPin);break;
    case 'motor':{
      // Sloping two-part monocoque. The dark drive and cooling fins sit
      // behind the front lid, so the exposed depth changes on a camera move.
      const cap=new T.Shape(),seam=.58*l;
      cap.moveTo(-.375,-.273);cap.lineTo(-.18,-.491);cap.lineTo(seam+.026,-.491);
      cap.lineTo(seam+.276,-.21);cap.lineTo(seam-.082,.12);cap.lineTo(seam+.123,.463);
      cap.lineTo(.019,.463);cap.lineTo(-.375,.316);cap.closePath();
      const nose=new T.Shape();nose.moveTo(seam+.172,-.491);nose.lineTo(l+.026,-.49);
      nose.lineTo(l+.325,-.274);nose.lineTo(l+.325,.32);nose.lineTo(l+.178,.463);
      nose.lineTo(seam+.25,.463);nose.lineTo(seam+.05,.136);nose.lineTo(seam+.412,-.21);nose.closePath();
      const lid=plate(cap,.503,.05,amber),tip=plate(nose,.381,.04,'#ffcb32');
      lid.position.z=.139;tip.position.z=.103;frame.add(lid,tip);
      k.block(m,0,-.048,l+.57,.952,1.02,oxide);
      k.block(m,-.05,-.439,l+.624,.956,.229,nickel);
      k.block(.286*l,.47,.173,l*.29,.189,.873,porcelain);
      k.block(.286*l,.543,.62,l*.172,.076,.052,steel);
      k.block(.254*l,-.19,.698,l*.363,.165,.025,gun);
      for(let j=0;j<6;j++)k.block(l*(.132+.034*j),-.191,.72,.039,.111,.019,amber,-.316);
      k.block(l*.34,-.184,.72,l*.097,.042,.017,porcelain);
      k.bolt(-.107,.139,.698,.079);
      for(let j=0;j<3;j++)k.block(l+.051-j*.144,.18,.534,.073,.34,.042,gun,-.34);
      k.block(l+.321,-.088,.044,.116,.503,.58,gun);
      for(const side of [-1,1])k.rod(l+.388,side*.123-.089,.031,.114,.063,nickel,'x');
      if(l>3.7){
        k.block(l*.471,0,.697,.225,.884,.039,oxide,-.267);
        k.block(l*.471,0,.724,.116,.57,.026,steel,-.267);
      }
      break;
    }
    case 'spring':{
      const axle=node(frame),coil=machining(axle);
      const turns=Math.round(l*1.91),steps=turns*9;
      const winding:[number,number,number][]=[];
      for(let j=0;j<=steps;j++){
        const u=j/steps,a=tau*turns*u;
        winding.push([u*l*.66,.311*cos(a),.311*sin(a)]);
      }
      coil.cable(winding,.065,'#edbb72');coil.finish();
      k.rod(m,0,0,.172,l,porcelain,'x');k.rod(m,0,-.265,.257,l,gun,'x');
      for(const s of [-1,1]){
        k.block(m+s*m,0,0,.546,1,.83,paint);
        k.block(m+s*m,0,.431,.536,.634,.093,gun);
        k.rod(m+s*l*.395,0,0,.439,l*.126,steel,'x');
        k.rod(m+s*l*.34,0,0,.448,.117,'#ffe5a1','x');
        k.block(m,s*.449,-.051,l,.127,.362,paint);
      }
      pinion(frame,0,.53,.392,drives);
      k.bolt(l,0,.481,.204);
      // A translating collar compresses the spring as the strut seats.
      const stop=node(frame),cup=machining(stop);
      cup.rod(0,0,0,.421,.118,nickel,'x');cup.rod(-.09,0,0,.416,.075,brass,'x');cup.finish();
      drives.push((p,seat)=>{
        const compression=.418*(1-ramp(.33,.942,p))+.055*seat;
        axle.scale.x=1-compression;axle.position.x=l*(.17+.66*compression);
        stop.position.x=axle.position.x;
      });
      break;
    }
    case 'case':{
      // A die-cast cover over an inset black gasket and a stepped lower case.
      const face=new T.Shape();
      face.moveTo(-.33,-.21);face.lineTo(-.15,-.46);face.lineTo(l*.48,-.46);
      face.lineTo(l*.48+.18,-.34);face.lineTo(l+.25,-.34);face.lineTo(l+.25,.19);
      face.lineTo(l-.02,.44);face.lineTo(-.33,.44);face.closePath();
      const cover=plate(face,.43,.055,paint);cover.position.z=.07;frame.add(cover);
      k.block(m,0,-.19,l+.47,.85,.71,gun);
      k.block(m,0,-.34,l+.51,.96,.18,nickel);
      k.rod(m,-.405,-.012,.099,l+.31,nickel,'x');
      k.block(l*.67,.15,.562,l*.44,.088,.016,oxide);
      k.block(l*.54,.15,.576,l*.14,.056,.019,copper,0,true);
      if(l>2.5){
        for(let j=0;j<3;j++)k.block(l*.26-j*.142,-.175,.561,.075,.26,.024,gun,-.36);
        k.block(l-.38,0,.557,.038,.77,.027,steel);
      }
      k.rod(0,0,.52,.246,.095,steel);k.bolt(0,0,.611,.158);
      break;
    }
    case 'pipes':{
      // The bundle itself carries the silhouette. The outer line leaves the
      // sleeve first, bows towards the lens and rejoins at the second clamp.
      const band=[porcelain,'#4295e6',paint,porcelain];
      if(l>3.9){
        // Two stays behind a long flexible return line carry the load.
        for(const side of [-1,1])k.rod(m,.413*side,-.177,.093,l,nickel,'x');
        k.block(.234*l,0,-.184,.687,1.078,.422,steel);
        k.block(.234*l,0,.469,.488,1.053,.177,paint);
        for(const s of [-1,1])k.bolt(.234*l,.343*s,.57,.089);
      }
      for(let i=0;i<4;i++){
        const y=(i-1.5)*.239,r=i===1?.087:.114,bow=[.39,.936,.59,.34][i];
        k.cable([[0,y,0],[l*.16,y,.035],[l*.38,y*1.18-.031,bow*.84],
          [l*.58,y*1.25,bow],[l*.83,y,.085],[l,y,0]],r,band[i]);
        for(const s of [-1,1]){
          const x=m+s*l*.397;
          k.rod(x,y,.03,r*1.22,l*.098,nickel,'x');
          k.rod(x-s*l*.038,y,.03,r*1.29,.052,i===1?copper:gun,'x');
        }
      }
      for(const x of [0,l]){
        k.block(x,0,-.12,.44,1.03,.55,gun);k.block(x,0,.114,.29,1.045,.265,paint);
        for(const s of [-1,1])k.bolt(x,s*.361,.247,.081);
      }
      break;
    }
    case 'ram':{
      // Twin exposed pistons with different bores, seals and crimp rings.
      for(const s of [-1,1]){
        const y=s*.253,r=s===1?.241:.19;
        k.rod(m,y,0,r*.73,l+.12,porcelain,'x');
        k.rod(l*.224,y,0,r,l*.492,paint,'x');
        k.rod(l*.467,y,0,r*1.05,.154,gun,'x');
        k.rod(l*.422,y,0,r*1.064,.076,copper,'x');
        k.rod(l*.518,y,0,r*.92,.122,nickel,'x');
        k.rod(l*.88,y,0,r,.177,steel,'x');
      }
      k.block(0,0,0,.53,1.01,.69,paint);k.block(l,0,0,.45,.956,.54,paint);
      k.rod(0,0,.344,.178,.099,steel);k.bolt(0,0,.409,.112);
      k.rod(m,0,-.259,.102,l,steel,'x');
      k.block(l*.217,0,-.244,l*.412,.992,.316,gun);
      for(const s of [-1,1])k.block(l*.214,s*.441,-.219,l*.438,.092,.358,nickel);
      break;
    }
    case 'girder':{
      // Open Warren web. The front and rear flanges catch different lights.
      const cells=Math.max(2,Math.round(l/.65)),step=l/cells;
      for(const s of [-1,1]){
        k.block(m,s*.371,-.05,l+.38,.226,.67,paint);
        k.block(m,s*.324,-.32,l+.417,.34,.113,steel);
      }
      for(let j=0;j<cells;j++){
        const dir=j%2?-1:1;
        k.block((j+.5)*step,0,.063,Math.hypot(.667,step),.155,.374,nickel,dir*Math.atan2(.667,step));
      }
      for(const x of sharedPin?[l]:[0,l]){
        k.rod(x,0,0,.463,.687,steel);k.rod(x,0,.324,.399,.119,paint);
        k.rod(x,0,.39,.237,.054,oxide);k.bolt(x,0,.435,.145);
      }
      if(!sharedPin)pinion(frame,0,.67,.34,drives,true);
      break;
    }
    case 'rail':{
      k.block(m,0,-.198,l+.33,.812,.401,gun);
      for(const side of [-1,1]){
        k.block(m,side*.43,-.289,l+.288,.148,.356,nickel);
        k.block(m,side*.434,-.119,l,.077,.079,steel);
      }
      k.block(m,0,.006,l,.315,.119,nickel);
      for(const s of [-1,1]){
        k.rod(m,s*.333,.105,.15,l,paint,'x');
        k.block(m+s*m,0,.026,.291,1,.73,porcelain);
      }
      const shoe=node(frame),carriage=machining(shoe),span=Math.min(1.38,l*.418);
      carriage.block(0,0,.299,span,1.079,.354,steel);
      carriage.block(.065,0,.507,span*.91,1.04,.241,paint);
      carriage.block(.065,-.298,.641,span*.66,.099,.03,oxide);
      carriage.block(.065,-.298,.661,span*.45,.048,.018,aqua,0,true);
      for(const s of [-1,1])carriage.bolt(.065+s*span*.286,.242,.64,.088);
      carriage.finish();
      drives.push((p,seat)=>{shoe.position.x=l*(.286+.4*ramp(.48,1,p)-.033*seat);});
      break;
    }
  }
  k.finish();
}
