import * as T from 'three';
import { aqua, black, copper, machining, metal, nickel, node, oxide, porcelain, steel } from '../studio/machining';
import { cos, PI, ramp, sin, tau } from '../sugar/design';

// A machined cheek plate with a recessed inspection slot. Local X goes from
// the gearbox at the elbow to the wrist, all joint axes are parallel to Z.
function cheek(parent:T.Group){
  const shape=new T.Shape();
  const corners=[[.34,-.41],[1.26,-.41],[1.48,-.22],[1.48,.22],[1.33,.41],[.34,.41],[.19,.27],[.19,-.26]];
  corners.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
  const slot=new T.Path();slot.absarc(.57,0,.103,PI/2,3*PI/2);slot.absarc(1.1,0,.103,-PI/2,PI/2);
  shape.holes.push(slot);
  const geometry=new T.ExtrudeGeometry(shape,{depth:.108,bevelSize:.023,bevelThickness:.018,bevelSegments:1,curveSegments:6});
  const finish=metal.clone();finish.onBeforeCompile=metal.onBeforeCompile;finish.color.set(nickel);
  const plate=new T.Mesh(geometry,finish);plate.position.z=.217;parent.add(plate);
}

const span=3.38;
function linkage(parent:T.Group,outer:boolean){
  const joint=node(parent),k=machining(joint);
  k.block(.87,0,0,1.66,.88,.41,oxide);
  k.block(.94,0,-.19,1.58,.97,.145,steel);
  k.block(1.54,0,.034,.19,.88,.461,nickel);
  k.block(1.65,0,.034,.06,.842,.402,black);
  k.block(span-.39,0,0,.68,.75,.42,steel);
  k.block(span-.56,0,.184,.38,.61,.139,oxide);
  cheek(joint);
  k.block(.841,0,.209,.38,.103,.03,outer?aqua:copper,0,true);
  for(const b of [-1,1]){
    for(const x of [.47,.83,1.19])k.bolt(x,.289*b,.35,.052);
    k.bolt(span-.56,b*.19,.257,.057);
    k.block(.9,b*.457,.068,.84,.045,.165,black);
  }
  // Three polished guide rods and the seals on both ends of each rod.
  for(let j=-1;j<=1;j++){
    const y=j*.243;
    k.rod(2.19,y,0,j?.071:.103,1.35,nickel,'x');
    for(const [x,r,len,col] of [[1.77,.119,.25,steel],[1.906,.117,.079,black],
      [1.98,.105,.06,porcelain],[2.55,.103,.08,black],[2.669,.116,.167,nickel]] as const)
      k.rod(x,y,0,r,len,col,'x');
  }
  // The loom exits ferrules on the housing, loops round the gearbox and
  // returns down the outside edge. The far ends are concentric with the pin.
  const side=outer?1:-1;
  for(let j=0;j<4;j++){
    const y=side*(.32+j*.091),r=.531+j*.078,z=.36+j*.012;
    k.rod(1.41,y,.182,.061,.149,steel,'x');
    k.cable([[1.41,y,.182],[1.24,y,z],[.78,side*r,z],[.19,side*r,z],
      [-.48*r,side*r*.91,z],[-.96*r,side*r*.39,z],[-r,-side*.055,.24],[-.4,-side*.24,.044]],
      .034,[black,outer?'#499cef':black,oxide,outer?nickel:copper][j]);
  }
  k.block(.67,side*.637,.367,.083,.34,.11,steel);
  // Strain relief on the moving end. A second set of hoses bridges the
  // exposed guides and terminates separately on the wrist manifold.
  if(outer)for(let i=0;i<4;i++){
    const a=.138+i*.084,b=.51+.091*i;
    k.rod(1.623,a,.259,.053,.129,nickel,'x');
    k.rod(2.802,a,.245,.052,.159,steel,'x');
    k.cable([[1.649,a,.259],[1.776,a,.274],[1.925,b,.21],[2.23,b+.083,.191],
      [2.48,b,.189],[2.667,a,.245],[2.765,a,.245]],.031,[black,'#407dca',nickel,oxide][i]);
  }
  if(outer){
    for(const [r,z,d,col] of [[.51,-.27,.91,black],[.478,.225,.131,steel],[.408,.325,.109,nickel],
      [.329,.394,.047,oxide],[.202,.452,.097,steel],[.106,.508,.036,aqua]] as const)
      k.rod(0,0,z,r,d,col,'z',col===aqua);
    for(let i=0;i<8;i++)k.bolt(.37*cos(tau*i/8),.37*sin(tau*i/8),.391,.042);
    k.block(.264,0,.421,.103,.039,.025,copper,0,true);
  }
  k.finish();return joint;
}

// A single wrist feeds several successive words on the same crossbar.
// Solve the two rigid links afresh at each shutter time, including scrubs.
export function carrier(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,
  side:number,vertical:number,at:number,end:number){
  const root=node(parent,x,y,z),u=Math.max(.78,h*.78),reach=side*(w*.5+.467*u);
  const mechanism=node(root,reach,0,-.24*u);mechanism.scale.setScalar(u);
  const humerus=linkage(mechanism,false),forearm=linkage(mechanism,true);
  const socket=node(mechanism),k=machining(socket);
  k.rod(0,0,-.42,.37,1.18,oxide);
  k.rod(0,0,.167,.337,.173,nickel);
  k.rod(0,0,.265,.294,.076,black);
  k.rod(0,0,.306,.216,.068,steel);
  k.rod(0,0,.356,.099,.062,copper,'z',true);
  for(let j=0;j<6;j++)k.bolt(.263*cos(tau*j/6),.263*sin(tau*j/6),.321,.035);
  k.rod(-side*.33,0,0,.131,.562,nickel,'x');
  k.finish();
  const pivot=node(root),panel=node(pivot,0,0,.24*u),rim=machining(panel);
  rim.block(0,0,-.177*u,w+.12*u,h+.078*u,.253*u,oxide);
  rim.block(0,0,-.043*u,w,h,.031*u,black);
  for(const b of [-1,1]){
    const edge=b*(w/2+.076*u);
    rim.block(edge,0,-.158*u,.177*u,h+.11*u,.382*u,steel);
    rim.block(edge,0,.034*u,.135*u,h*.62,.074*u,oxide);
    rim.block(edge,0,.08*u,.041*u,h*.39,.028*u,b===side?copper:aqua,0,true);
    for(const d of [-1,1])rim.bolt(edge,d*h*.423,.058*u,.049*u);
    const yy=b*(h/2+.039*u);
    rim.rod(0,yy,-.067*u,.064*u,w+.42*u,nickel,'x');
    for(const d of [-1,1]){
      rim.rod(d*w*.419,yy,-.067*u,.091*u,.23*u,oxide,'x');
      rim.rod(d*w*.453,yy,-.067*u,.093*u,.058*u,copper,'x');
    }
  }
  rim.finish();
  return {panel,update(t:number){
    root.visible=t>at-.445&&t<end+.24;if(!root.visible)return;
    const inFeed=ramp(at-.445,at-.016,t),out=ramp(end-.122,end+.24,t);
    const flight=1-inFeed+out,age=Math.max(0,t-at+.016);
    const stop=sin(51*age)*Math.exp(-18*age);
    const px=side*(.49*flight+1.06*sin(PI*flight)),py=vertical*(5.41*flight-.065*stop);
    const dx=side*1.67-px,dy=vertical*5.97-py;
    const bend=side*vertical*Math.sqrt(span*span/(dx*dx+dy*dy)-.25);
    const ex=px+dx*.5+dy*bend,ey=py+dy*.5-dx*bend;
    humerus.position.set(ex,ey,-.874);humerus.rotation.z=Math.atan2(vertical*5.97-ey,side*1.67-ex);
    forearm.position.set(ex,ey,-.246);forearm.rotation.z=Math.atan2(py-ey,px-ex);
    socket.position.set(px,py,0);
    pivot.position.set(px*u,py*u,-.24*u);
    pivot.rotation.x=vertical*(1.44*(1-ramp(at-.26,at+.005,t))-1.52*ramp(end-.129,end+.095,t)-.067*stop);
  }};
}

// A short-stroke clutch beside each type cassette. The twin pins move
// inside fixed sleeves. Keep hoses on the manifold, clear of the slide.
export function clutch(jaw:T.Group,side:number,width:number,hits:number[]){
  const root=node(jaw,side*width*.5,0,.52),casework=machining(root);
  root.scale.x=side;
  casework.block(.235,0,-.171,.539,1.51,.488,oxide);
  casework.block(.17,0,.077,.477,1.27,.171,steel);
  casework.block(.205,0,.17,.296,.68,.094,black);
  for(const s of [-1,1]){
    casework.block(.133,s*.577,.157,.375,.313,.082,nickel,-s*.17);
    casework.bolt(.11,s*.584,.193,.056);
    casework.rod(.133,s*.41,.214,.081,.341,steel,'x');
    casework.rod(.023,s*.41,.214,.087,.058,nickel,'x');
  }
  for(let j=0;j<5;j++){
    const y=(j-2)*.131;
    casework.rod(.336,y,.126,.062,.151,nickel,'x');
    casework.cable([[.38,y,.126],[.52,y,.143],[.731,y*1.24,.186],
      [.916,y*1.27,.065],[1.07,y*1.43,-.308],[1.042,y*1.57,-.602],[.64,y*1.68,-.838],
      [.313,y*1.87,-.883],[.194,y*1.9,-.695]],.043,[black,'#4f94e8',nickel,black,oxide][j]);
  }
  casework.block(.633,0,.16,.102,.744,.116,steel);
  const cam=node(root,.17,0,.23),motor=machining(cam);
  motor.rod(0,0,0,.224,.121,oxide);
  motor.rod(0,0,.074,.182,.052,nickel);
  motor.rod(0,0,.101,.126,.036,black);
  motor.bolt(0,0,.136,.075);
  motor.block(.147,0,.114,.054,.034,.018,copper,0,true);
  const latch=node(root),shoe=machining(latch);
  for(const s of [-1,1]){
    shoe.rod(-.066,s*.41,.214,.044,.295,porcelain,'x');
    shoe.block(-.191,s*.41,.214,.093,.19,.141,oxide);
    shoe.block(-.191,s*.41,.295,.048,.113,.025,aqua,0,true);
  }
  casework.finish();motor.finish();shoe.finish();
  return (t:number)=>{
    let turn=0,stroke=0;
    for(const at of hits){
      turn+=ramp(at-.188,at+.016,t);
      stroke+=ramp(at-.136,at-.026,t)-ramp(at+.035,at+.149,t);
    }
    cam.rotation.z=turn*PI;
    latch.position.x=.131*(1-stroke);
  };
}
