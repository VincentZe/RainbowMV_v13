import * as T from 'three';
import { machining, node, castings, black, oxide, steel, nickel, porcelain } from '../studio/machining';
import { tau, cos, sin } from '../sugar/design';
import { normals, path, radii, slit } from './path';

const graphite='#242437', titanium='#827f94', hose='#100e19', gold='#c78c59';

// A split trunnion on each side grips the barrel behind the reflecting
// plane. Pairs of adjusters lead to the upper bridge or lower optical bed.
function mounts(world:T.Scene){
  const root=node(world),k=machining(root),cast=castings(root);
  for(let i=2;i<slit;i++){
    const at=path[i],n=normals[i],r=radii[i],up=i%2===0?1:-1;
    const x=at.x-.72*n.x,y=at.y-.72*n.y,bed=up>0?11.46:-.54;
    const width=i===2?1.54:i===6?1.23:1.05;
    const profile=[[-width,bed],[width,bed],[width,bed-up*.4],[.76,y-.32*up],
      [.47,y-.65*up],[-.48,y-.65*up],[-.84,y-.26*up],[-width,bed-up*.4]];
    for(const side of [-1,1]){
      const z=(1.57*r+.15)*side;
      cast.plate(profile.map(([dx,h])=>[x+dx,h]),z,.24,side===1?steel:graphite,[[x,y,.41]]);
      k.rod(x,y,z,.38,.78,black);k.rod(x,y,z+side*.34,.44,.14,titanium);
      k.rod(x,y,z+side*.43,.33,.074,oxide);k.rod(x,y,z+side*.48,.217,.071,nickel);
      for(let j=0;j<6;j++)k.rod(x+.268*cos(j*tau/6),y+.268*sin(j*tau/6),z+side*.49,.031,.077,nickel);
      k.block(x,bed,z,width*2.22,.32,.95,steel);
      for(const s of [-1,1]){
        const dx=x+s*width*.79;
        k.rod(dx,(bed+y)/2,z+side*.18,.07,Math.abs(bed-y),nickel,'y');
        k.rod(dx,bed-up*.29,z+side*.18,.152,.47,black,'y');
        k.rod(dx,bed-up*.46,z+side*.18,.157,.046,gold,'y');
        k.block(dx,y+.12*up,z+side*.177,.32,.34,.37,steel);
      }
    }
    const z=r*1.57+.93;
    k.block(x,bed,z,2.39,.41,1.51,oxide);
    for(let j=0;j<6;j++){
      const d=(j-2.5)*.126;
      k.rod(x+d,y+.47*up,z-.53,.061,.35,nickel);
      k.cable([[x+d,y+.47*up,z-.57],[x+d,y+.47*up,z+.17],[x+d-.25,y+.23*up,z+.48],
        [x+d-.61,bed-.3*up,z+.59],[x+d-.49,bed,z+.52]],.047,j===1?gold:j===4?steel:hose);
    }
  }
  for(const y of [-.67,11.62]){
    const left=y<0?1.38:-4.6;
    for(const sign of [-1,1]){
      k.block((left+18)/2,y,sign*1.94,18-left,.41,1.46,graphite);
      k.rod((left+18)/2,y+.19,sign*2.59,.09,18-left,titanium,'x');
    }
  }
  cast.finish();k.finish();
}

// Recessed vacuum port with a faceted faceplate, locking dogs, stainless
// collars and feedthroughs. The round hole goes all the way through.
function port(parent:T.Group,x:number,y:number,z:number,r:number,yaw:number){
  const mount=node(parent,x,y,z);mount.rotation.y=yaw;mount.scale.setScalar(r);
  const k=machining(mount),cast=castings(mount);
  const flange=[[-1.22,-.88],[-.82,-1.26],[.93,-1.26],[1.29,-.74],[1.29,.87],[.77,1.29],[-.89,1.29],[-1.22,.85]];
  cast.plate(flange,-.27,.52,graphite,[[0,0,.9]]);
  cast.plate(flange.map(([x,y])=>[x*.965,y*.965]),.04,.073,steel,[[0,0,1.05]]);
  k.ring(-.74,.95,.72,.82,black);k.ring(-.36,.874,.77,.074,titanium);
  k.ring(.15,1.13,.796,.2,nickel);k.ring(.27,1.042,.815,.086,oxide);
  k.ring(.311,1.006,.981,.025,porcelain);k.ring(.336,.888,.811,.064,titanium);
  k.rod(0,0,-1.15,.83,.132,black);
  for(let i=0;i<32;i++){
    const a=i*tau/32,dx=cos(a),dy=sin(a);
    k.bolt(.944*dx,.944*dy,.322,.041);
    if(i%8===0){
      k.block(1.11*dx,1.11*dy,.263,.35,.25,.351,graphite,a);
      k.block(1.1*dx,1.1*dy,.458,.254,.191,.053,steel,a);
      k.bolt(1.09*dx,1.09*dy,.5,.064);
    }
    if(i%4===2)k.block(.746*dx,.746*dy,-.24,.19,.24,.65,steel,a);
  }
  for(const s of [-1,1])for(const b of [-1,1])k.bolt(s*.892,b*.903,.097,.074);
  cast.finish();k.finish();
}

// Three successively recessed levels of services. Keep the middle clear
// along the diagonal through the two mirror banks, not along world X.
function gallery(root:T.Group,side:number){
  const bay=node(root);bay.scale.x=side;
  const k=machining(bay),cast=castings(bay);
  for(let i=0;i<4;i++){
    const z=[-5.9,-1.1,3.8,8.6][i],x=(side===1?4.87:6.08)-.34*i;
    const y=side>0?[4.7,2.15,5.06,2.73][i]:[2.16,5.6,2.62,3.8][i];
    k.block(x+1.82,5.24,z,1.29,12.25,4.86,black);
    k.block(x+.81,4.87,z-2.19,.83,11.41,.72,graphite);
    k.rod(x+.39,4.87,z-2.33,.108,11.28,nickel,'y');
    const profile=[[-.43,-1.76],[1.9,-1.76],[1.9,1.76],[-.38,1.76],[-.8,1.29],[-.8,-.93]];
    cast.plate(profile.map(([dx,h])=>[x+dx,y+h]),z,1.74,i%2?graphite:steel,[[x+.03,y,.45]]);
    k.rod(x+.03,y,z-.43,.43,.44,black);
    for(const s of [-1,1]){
      k.bolt(x-.43,y+s*1.11,z+.91,.084);
      k.block(x+.54,y+1.69*s,z,2.26,.24,2.27,steel);
      k.block(x+.62,y+1.83*s,z,2.06,.07,2.09,black);
      for(let m=0;m<8;m++)k.block(x+.73,y+s*(1.92+m*.119),z,1.49,.072,1.74,m%4?graphite:titanium);
    }
    for(let j=0;j<5;j++){
      const a=z-.63+j*.307,h=y+(y<3.4?3.28:-3.18);
      k.rod(x+.54,h,a,.117,1.66,steel,'x');
      k.rod(x-.17,h,a,.144,.17,j===2?gold:nickel,'x');
      k.cable([[x-.15,h,a],[x-.69,h,a],[x-.96-j*.059,h+.36,a-.18],
        [x-.87-j*.064,h+1.28,a-.32],[x-.73,h+1.87,a-.47],[x+.52,h+2.13,a-.57]],
        j===2?.058:.085,j===2?gold:j===0?titanium:hose);
    }
    for(let j=0;j<4;j++){
      const dx=x+.19+j*.261;
      k.rod(dx,5.11,z+1.64,.081,11.78,j%2?steel:nickel,'y');
      for(const h of [.01,3.84,8,10.89])k.rod(dx,h,z+1.64,.117,.22,graphite,'y');
    }
    if(i===1||i===3)port(bay,x-.41,y,z+.64,i===1?1.13:.9,-1.02);
  }
  cast.finish();k.finish();
}

// Bent return pipes run back to the terminal block. The ferrules are
// aligned with the straight sections so the pipes enter the sockets.
function manifold(bay:T.Group){
  const k=machining(bay),frame=castings(bay);
  for(const [x,y,z,w] of [[3.41,3.61,-3.1,1],[2.94,4.27,2.18,.77],[-4.3,2.32,5.95,-.8]]){
    const sign=Math.sign(w);
    k.block(x+.71*w,y+.63,z,1.92,.66,.8,oxide);
    k.block(x+.69*w,y+.63,z+.44,1.71,.49,.079,titanium);
    k.block(x+.61*w,y+.65,z+.504,1.34,.242,.054,black);
    for(let j=0;j<7;j++){
      const dx=x+j*w*.151,dy=y-1.26-.087*j,lip=z+.78+.137*j;
      k.rod(dx,y+.32,z+.081,.077,.22,nickel,'y');
      k.rod(dx,y+.18,z+.081,.069,.106,j===1?gold:steel,'y');
      k.cable([[dx,y+.23,z+.081],[dx,y-.35,z+.081],[dx,dy+.32,z+.21],[dx,dy,z+.65],
        [dx,dy,lip],[dx+.52*w,dy-.11,lip+.32],[x+1.83*w,dy-.11,lip+.32]],
        j===4?.036:.047,[steel,hose,nickel,hose,gold,graphite,nickel][j]);
      k.rod(x+1.67*w,dy-.11,lip+.32,.091,.27,steel,'x');
      k.block(x+1.83*w,dy-.11,lip+.32,.32,.44,.4,graphite);
      k.rod(dx,y+.66,z+.56,.041,.09,j%3===1?gold:porcelain);
    }
    for(const h of [y-.46,y-.71]){
      k.block(x+.45*w,h,z+.206,1.12,.075,.067,titanium);
      for(const b of [-1,1])k.bolt(x+.45*w+b*.477,h,z+.244,.047);
    }
    const sx=x-.27*sign;
    k.rod(sx,4.61,z-.36,.114,9.94,nickel,'y');
    for(let j=0;j<19;j++)k.rod(sx,y+1.04+j*.077,z-.36,.21,.042,j%3?graphite:steel,'y');
    k.rod(sx,y+2.59,z-.36,.25,.196,titanium,'y');
    k.rod(sx,y+2.8,z-.36,.19,.23,graphite,'y');
    frame.plate([[x-.51*sign,y+.59],[x-.51*sign,y+1.04],[x+.72*sign,y+2.65],
      [x+1.37*sign,y+2.65],[x+1.37*sign,y+.59]],z-.51,.27,steel,[[x+.69*sign,y+1.43,.38],[x+sign,y+2.23,.132]]);
  }
  for(let j=0;j<11;j++){
    const x=-2.62-j*.139;
    k.rod(x,7.14,-6.41,.086,.36,titanium,'y');
    k.cable([[x,7.09,-6.41],[x,6.21,-6.41],[x+.88,5.75-j*.081,-6.24],
      [x+1.94,5.72-j*.081,-6.1],[x+2.84,4.6-j*.091,-6.3],[x+2.82,2.7-j*.12,-6.27],
      [x+3.01,1.67,-6.03],[x+3.06,.47,-6.03]],.052,j%3===0?steel:j===2?gold:hose);
  }
  k.block(-3.32,7.45,-6.41,2.48,.59,1.16,steel);k.block(-.24,.14,-6.03,2.69,.72,.94,graphite);
  k.block(0,-1.02,7.81,13,.31,8,black);
  frame.finish();k.finish();
}

// The reduction objective straddles the two reticle guides. Suspended
// harnesses and vacuum pickups sit outside the full stroke of the mask.
export function carriage(head:T.Group){
  const k=machining(head),cast=castings(head);
  for(const side of [-1,1]){
    for(const sign of [-1,1]){
      const plate=[[1.35,.55],[2.63,.55],[3.91,1.58],[4.29,1.58],[4.29,1.94],[2.66,1.94],[1.42,1.21]];
      cast.plate(plate.map(([x,y])=>[side*x,sign*y]),.67,.16,graphite,[[2.15*side,.976*sign,.201],[2.68*side,1.38*sign,.167]]);
      k.bolt(1.71*side,.921*sign,.773,.091);k.bolt(4.03*side,1.775*sign,.773,.064);
      for(let j=0;j<4;j++){
        const x=side*(1.92+j*.174),y=sign*(1.22+j*.108);
        k.rod(x,sign*1.09,.83,.082,.26,titanium);
        k.cable([[x,sign*1.09,.87],[x,y,1.01],[side*3.18,sign*(1.56+j*.119),.94],
          [side*4.29,sign*(1.98+j*.136),.88],[side*5.25,sign*(1.96+j*.143),.25],
          [side*5.17,sign*(1.8+j*.135),-.32]],.043,[gold,nickel,hose,steel][j]);
      }
      k.block(side*5.13,sign*2,-.48,1.16,1.31,.73,steel);
      k.block(side*5.13,sign*2,-.89,1.29,1.41,.18,graphite);
      k.block(side*5.18,sign*2,-1.37,.77,.66,.91,titanium);
      for(let j=0;j<14;j++)k.rod(side*5.06,sign*1.63,1.17+j*.067,.267,.034,j%4?steel:nickel);
    }
    // Two offset linear bearing tracks alongside the travelling mask.
    for(let j=0;j<2;j++){
      const y=side*(1.92+.23*j);
      k.rod(0,y,1.54,.079,13.47,j?steel:nickel,'x');
      for(const b of [-1,1])k.rod(b*6.43,y,1.54,.156,.594,graphite,'x');
    }
    for(let j=0;j<6;j++){
      const x=side*(5.97-j*.17);
      k.bolt(x,side*1.931,2.07,.041);
      k.block(x,side*1.922,1.955,.134,.87,.187,j%2?titanium:graphite);
    }
  }
  cast.finish();k.finish();
}

// The long arm takes the load of the input lens back to the rear spar.
// Local X points into the cabinet, local Z is the incoming beam axis.
function inlet(world:T.Scene){
  const root=node(world);root.position.copy(path[1]);root.rotation.y=Math.PI/2;
  const k=machining(root),cast=castings(root);
  k.ring(-.63,2.67,2.21,.36,graphite);k.ring(-.41,2.62,2.41,.095,steel);
  k.ring(-.83,2.56,2.36,.058,titanium);
  for(let j=0;j<48;j++){
    const a=j*tau/48;
    if(j%6<2)continue;
    k.bolt(cos(a)*2.522,sin(a)*2.522,-.35,.051);
  }
  const web=[[1.76,1.83],[3.61,.43],[6.38,.43],[6.38,1.78],[4.41,1.78],[3.31,2.65],[1.86,2.65]];
  for(const sign of [-1,1]){
    const cut=[[2.78,2.06,.304],[3.57,1.38,.31],[4.63,1.08,.404],[5.81,1.08,.211]];
    for(const z of [-1.33,.03])cast.plate(web.map(([x,y])=>[x,y*sign]),z,.29,z>0?steel:graphite,
      cut.map(([x,y,r])=>[x,y*sign,r]));
    k.block(1.93,sign*2.12,-.64,.63,1.08,1.76,graphite,.55*sign);
    k.rod(1.93,sign*2.12,.23,.28,.21,nickel);k.bolt(1.93,sign*2.12,.363,.18);
    k.block(6.22,sign*1.39,-.64,1.13,2.13,1.88,graphite);
    k.block(6.30,sign*1.39,.39,.94,1.91,.33,steel);
    for(let j=0;j<5;j++){
      const x=2.42+j*.168,dy=sign*(2.46+.113*j);
      k.rod(x,dy,-.46,.087,.43,titanium,'y');
      k.cable([[x,sign*2.41,-.46],[x,dy+sign*.59,-.31],[x+.67,dy+sign*.94,-.21],
        [5.32,dy+sign*.71,.54],[5.79,dy,.81],[5.61,sign*(1.91-j*.268),.93],
        [6.25,sign*(1.89-j*.268),.95],[6.25,sign*(1.89-j*.268),.52]],.058,[hose,gold,graphite,nickel,hose][j]);
      k.rod(6.25,sign*(1.89-j*.268),.574,.111,.27,j%2?steel:nickel);
    }
    for(const s of [-1,1])k.bolt(5.95,sign*1.39+s*.7,.59,.084);
    k.rod(7.64,sign*1.39,-.64,.33,2.78,titanium,'x');
  }
  k.block(8.65,.06,-.64,.9,8.52,1.28,graphite);
  k.block(6.25,0,-.73,.53,7.46,.76,steel);
  cast.finish();k.finish();return root;
}

// Continuous inlet bay. The rails, recessed cabinet and near guides are
// at different depths so the camera can skim them at very different speeds.
function acceleratorBed(world:T.Scene){
  const bed=node(world,0,path[1].y,0),k=machining(bed);
  const length=path[0].x-17,mid=17+length/2;
  k.block(mid,0,-5.24,length,12,.68,black);
  for(const sign of [-1,1]){
    const y=sign*1.47;
    k.block(mid,sign*4.74,-1.81,length+3,.38,9.31,graphite);
    for(let j=0;j<4;j++)k.rod(mid,sign*4.45,.75-j*.41,.145,length+3,j===1?steel:oxide,'x');
    k.block(mid,y,-.83,length,.39,.68,graphite);
    k.rod(mid,y,-.42,.077,length,titanium,'x');
    k.rod(mid,sign*1.81,-.92,.17,length,steel,'x');
    k.block(mid,sign*.85,-2.12,length,.052,.07,nickel);
    k.block(mid,sign*1.28,-.71,length,.024,.087,'#8eafff',0,true);
  }
  k.finish();
  // Batch short sections for frustum culling. Widely spaced, irregular
  // pairs of guides in the long gallery tighten up near the entrance.
  const widths=[4.7,8.3,6.2,7.1,10.6,5.2,7.7,5.6,9.4];
  let wall=17.95-2.59/2;
  for(let i=0;wall<path[0].x;i++){
    const width=i<19?2.59:widths[i%widths.length],x=wall+width/2,flip=i%2?1:-1;
    wall+=width;
    k.block(x,0,-4.52,width-.03,9.4,.84,graphite);
    k.block(x+.86,0,-3.86,.47,8.54,.83,steel);
    k.rod(x+.71,0,-3.39,.067,8.74,nickel,'y');
    k.block(x+.93,flip*1.2,-3.434,.027,4.8,.021,'#98dfff',0,true);
    // The reverse wall only comes into view as the camera banks down the
    // rail. Recess it beyond the full width of the camera truck.
    if(i>=6){
      k.block(x,0,6.64,width-.03,9.6,.65,black);
      k.block(x,0,6.12,.43,9.52,.77,steel);
      k.rod(x+.25,0,5.83,.091,9.21,nickel,'y');
      for(const sign of [-1,1]){
        k.block(x,sign*2.87,5.13,width,.86,2.59,graphite);
        k.block(x,sign*2.57,3.81,width*.83,.055,.073,sign===flip?'#789dd2':'#ffc084',0,true);
        k.block(x,sign*1.58,5.67,width,.116,.16,steel);
        k.block(x+.27,sign*1.33,5.59,.099,1.06,.11,sign===flip?'#ff985f':'#7997f5',0,true);
        k.block(x,sign*4.6,4.73,width,.31,4.38,oxide);
      }
    }
    if(i>=19){
      const end=x-width*.5+.44;
      k.block(end,0,-3.71,.58,9.23,1.06,oxide);
      k.rod(end-.22,0,-3.19,.076,9.15,titanium,'y');
      k.block(end,flip*1.19,-3.135,.127,5.35,.04,i%4?'#82adff':'#ffa261',0,true);
      for(const sign of [-1,1]){
        const y=sign*(2.52+(i%3)*.24);
        k.block(x,y,-3.68,width-.71,.62,.65,black);
        k.block(x+.2,y,-3.337,width*.64,.062,.061,sign===flip?'#e4e8ff':'#6380cc',0,true);
        if(i%3!==1)continue;
        k.block(end,sign*2.83,-1.04,.81,2.42,4.81,steel);
        k.block(end,sign*2.28,1.38,.54,1.12,.15,graphite);
        k.block(end,sign*1.92,1.47,.42,.099,.054,'#ff9660',0,true);
      }
    }
    k.block(x-.49,0,-3.95,1.31,2.31,.64,oxide);
    for(let j=0;j<8;j++)k.block(x-.49,(j-3.5)*.25,-3.59,1.12,.061,.135,steel);
    for(const sign of [-1,1]){
      const sx=x+.39*sign*flip,y=sign*(1.46+(i%3)*.094);
      k.block(sx,y,-1.91,.68,.85,3.72,oxide);
      k.block(sx,y,-.087,.59,.72,.48,steel);
      k.block(sx,y,.184,.39,.46,.13,black);
      k.rod(sx,y,.282,.143,.11,nickel);k.bolt(sx,y,.37,.079);
      k.block(sx-.226,y,.179,.039,.66,.064,i%3?'#9ddbff':'#ff9869',0,true);
      k.block(sx,sign*2.78,-1.92,1.65,1.8,2.63,steel);
      if(sign===flip){
        k.block(sx+.48,sign*1.75,.067,.155,1.35,1.39,graphite);
        k.block(sx+.48,sign*1.29,.788,.127,.26,.06,titanium);
        k.block(sx+.48,sign*1.48,.799,.129,.046,.06,'#ff7641',0,true);
      }
    }
    if(i>=18&&(i-18)%5===0)k.finish();
  }
  k.finish();return bed;
}

export function chamber(world:T.Scene){
  const inletArm=inlet(world),bed=acceleratorBed(world);mounts(world);
  const aisle=node(world,4,0,-1.05);aisle.rotation.y=2.024;
  // The near service panel is removed for the exterior cross section.
  const shell=node(aisle);
  gallery(shell,-1);gallery(aisle,1);manifold(shell);
  port(shell,.37,4.4,-9.53,2.43,0);
  const k=machining(shell);
  k.block(0,5,-12.76,19,15,2.27,black);
  for(const z of [-6.4,-2.21,2.74,7.37,10.13]){
    const y=z>4?-.39:-.67;
    k.block(.09,y,z,11.84,.47,.86,graphite);
    k.rod(0,y+.23,z+.39,.096,11.88,nickel,'x');
    for(const s of [-1,1]){
      k.block(s*2,y+.06,z,1.66,.72,.89,steel);
      k.block(s*2,y+.08,z+.49,1.58,.42,.133,black);
      for(const b of [-1,1])k.bolt(s*2+b*.64,y+.08,z+.583,.067);
    }
  }
  k.finish();
  return (inside:boolean)=>{shell.visible=inside;bed.visible=inletArm.visible=!inside;};
}
