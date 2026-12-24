import * as T from 'three';
import { node, machining, black, oxide, steel, nickel, porcelain, copper, aqua } from '../studio/machining';
import { cos, sin, tau, ramp } from '../sugar/design';

// The ring carries the sockets. The diagonal locating fingers stay attached
// to the bed and only advance after the next bank of sockets has stopped.
export function indexer(base:T.Group,table:T.Group,r:number,station:number){
  const plate=machining(table),bed=machining(base);
  plate.ring(.153,r-.37,r-.74,.067,steel);
  plate.ring(.186,r-.42,r-.49,.042,nickel);
  for(let i=0;i<12;i++){
    const a=i*tau/12,x=cos(a),y=sin(a);
    const seat=r-1;
    plate.rod(seat*x,seat*y,.175,.306,.056,oxide);
    plate.rod(seat*x,seat*y,.207,.238,.04,steel);
    plate.rod(seat*x,seat*y,.237,.124,.033,black);
    for(let j=0;j<6;j++)plate.bolt(seat*x+.199*cos(j*tau/6),seat*y+.199*sin(j*tau/6),.238,.032);
    for(const s of [-1,1]){
      plate.bolt((r-.62)*cos(a+.145*s),(r-.62)*sin(a+.145*s),.202,.068);
      plate.block((r-1.27)*cos(a+.25*s),(r-1.27)*sin(a+.25*s),.181,1.4,.019,.021,steel,a+.25*s);
    }
  }
  const tools:{g:T.Group,x:number,y:number,sx:number,sy:number}[]=[];
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const angle=Math.atan2(sy,sx),x=cos(angle),y=sin(angle),l=r+.47;
    const point=(u:number,v:number,z:number):[number,number,number]=>[x*u-y*v,y*u+x*v,z];
    bed.block(...point(l+.31,0,-.69),2.36,1.47,1.64,oxide,angle);
    bed.block(...point(l+.41,0,.16),1.96,1.18,.27,steel,angle);
    bed.block(...point(l+.64,0,.347),1.13,.67,.21,black,angle);
    for(const side of [-1,1]){
      bed.block(...point(l+.15,side*.486,.41),2.04,.148,.21,nickel,angle);
      for(let j=0;j<5;j++)bed.bolt(...point(l-.66+j*.39,side*.486,.532),.047);
    }
    for(let j=0;j<4;j++){
      const d=(j-1.5)*.138;
      bed.rod(...point(l+.83,d,.5),.078,.175,nickel);
      bed.cable([point(l+.83,d,.55),point(l+.83,d,.92),point(l+1.13,d,1.09),
        point(l+1.96,d,.86),point(l+2.21,d,-.46),point(l+2.24,d,-2.25)],.047,[black,copper,oxide,aqua][j]);
    }
    const g=node(base);g.rotation.z=angle;
    const k=machining(g);
    k.block(.44,0,0,1.02,.674,.237,nickel);
    k.block(.59,0,.119,.43,.59,.073,oxide);
    k.block(.34,0,.136,.066,.57,.056,copper,0,true);
    for(const side of [-1,1]){
      k.rod(-.28,side*.16,0,.085,.63,steel,'x');
      k.rod(-.63,side*.16,0,.064,.17,porcelain,'x');
      k.bolt(.079,side*.21,.134,.064);
    }
    k.finish();tools.push({g,x,y,sx,sy});
  }
  bed.finish();plate.finish();
  const stops=[[97.43,99.05,100.38],[101.03,104.025,105.72,106.62],[107.13,109.356,110.29,111.84]][station];
  return (t:number)=>{
    let steps=0,release=0;
    for(const at of stops){
      const delta=t-at;
      steps+=ramp(-.29,0,delta)+.019*sin(Math.max(0,delta)*61)*Math.exp(-16*Math.max(0,delta));
      release+=ramp(-.47,-.31,delta)-ramp(.02,.21,delta);
    }
    for(const {g,x,y,sx,sy} of tools){
      const p=r-.09+.74*release+.16*ramp(.2,.65,release*sx*sy);
      g.position.set(x*p,y*p,.323);
    }
    return (station===1?-1:1)*(tau/24+steps*tau/12);
  };
}

// Guide bushings move with the lyric slide. The motor end, leadscrew and
// polished rails are fixed to the machine, in the same coordinates as the jaw.
export function crossSlide(base:T.Group,slide:T.Group,s:number,w:number,y:number){
  const k=machining(slide),frame=machining(base);
  const rack=node(base,0,y,0),rails=machining(rack);
  frame.block(s*6.06,y,-.79,.85,3.82,1.46,oxide);
  frame.block(s*6.12,y,-.01,.62,3.57,.32,steel);
  for(const b of [-1,1]){
    const h=b*1.228;
    rails.block(4.81*s,h,-.028,3.14,.42,.38,oxide);
    rails.rod(4.84*s,h,.409,.1,3.42,nickel,'x');
    for(const x of [3.28,6.31]){
      rails.block(x*s,h,.26,.263,.504,.677,steel);
      rails.bolt(x*s,h,.617,.088);
    }
    for(let j=0;j<11;j++)rails.block((3.55+j*.246)*s,h+.19*b,.19,.105,.05,.04,j%5?nickel:copper,0,true);
    k.block(s*(w*.25),b*1.06,-.096,.92,.46,.39,steel);
    for(const f of [-1,1]){
      const x=f*(w*.5-.243);
      k.block(x,b*.91,.529,.31,.281,.107,nickel);
      k.bolt(x,b*.91,.612,.083);
    }
    k.rod(s*w*.25,h,-.081,.215,1.09,oxide,'x');
    for(const d of [-.48,.37,.47])k.rod(s*(w*.25+d),h,-.081,.225,.084,d===.37?copper:nickel,'x');
    for(const [x,rad,len,col] of [[.42,.123,.91,nickel],[.18,.21,.31,steel],[.35,.216,.082,black]] as const)
      k.rod(s*(w/2+x),b*.536,0,rad,len,col,'x');
    rails.rod(s*6.08,b*.536,.49,.234,.99,oxide,'x');
    rails.rod(s*5.68,b*.536,.49,.25,.14,nickel,'x');
    rails.rod(s*5.79,b*.536,.49,.26,.067,copper,'x');
    for(let j=0;j<3;j++){
      const v=b*(.405+.115*j);
      frame.cable([[s*6.21,y+v,.59],[s*6.35,y+v,.89],[s*(6.7+.104*j),y+v,.934],
        [s*(6.92+.106*j),y+1.41*b,.586],[s*(6.74+.096*j),y+2.47*b,.22],[s*6.24,y+3.46*b,-1.67]],.046,[copper,black,steel][j]);
    }
  }
  k.finish();frame.finish();rails.finish();
  const piston=node(rack,0,0,.49),bar=machining(piston);
  for(const b of [-1,1])bar.rod(s*.5,b*.536,0,.132,1,nickel,'x');
  bar.finish();
  return ()=>{
    const joint=s*slide.position.x+w*.5;
    piston.visible=slide.visible&&joint<5.68;
    piston.position.x=s*joint;piston.scale.x=Math.max(.001,5.7-joint);
    rack.visible=slide.visible;
  };
}

export function pressGuides(world:T.Object3D,hammer:T.Group){
  const k=machining(hammer),fixed=machining(node(world,hammer.position.x,0,2.61));
  for(const s of [-1,1]){
    const x=s*3.73;
    k.rod(x,5.46,0,.151,8.23,nickel,'y');
    fixed.block(x,8.34,0,.94,3.4,1.11,oxide);
    fixed.block(x,7.98,.561,.72,2.47,.18,steel);
    for(let j=0;j<9;j++)fixed.block(x,7.09+j*.227,.67,.48,.048,.039,j>6?copper:black);
    k.rod(x,1.82,0,.316,1.81,steel,'y');
    for(const h of [1.21,1.39,2.46,2.69])k.rod(x,h,0,.34,.117,h===2.46?copper:nickel,'y');
    for(let i=0;i<7;i++)k.rod(2.67*s,1.78+.172*i,0,.713,.068,i%3?oxide:nickel,'y');
    for(const b of [-1,1]){
      for(let j=0;j<6;j++)k.bolt(s*(.44+j*.62),b*.992,1.381,.073);
      k.block(s*4.062,b*.615,1.43,.298,.682,.225,steel);
      k.bolt(s*4.062,b*.615,1.565,.108);
    }
    for(let i=0;i<5;i++){
      const x0=2.95+i*.122;
      k.cable([[x0*s,1.05,.84],[x0*s,1.68,.92],[(x0+.46)*s,2.32,.87],
        [(x0+.55)*s,3.27,.52],[(x0-.17)*s,3.71,.39],[2.78*s,3.72,0]],.048,i===1?copper:oxide);
    }
  }
  fixed.finish();k.finish();
}

// Feed rollers and their collars turn together. Keep the middle of the
// roller clear for the type wrapped around the drum.
export function collars(shaft:T.Group){
  const k=machining(shaft);
  for(const s of [-1,1]){
    for(const [x,r,w,c] of [[3.32,1.547,.048,nickel],[3.49,1.566,.237,oxide],[3.638,1.581,.067,porcelain]] as const)
      k.rod(x*s,0,0,r,w,c,'x');
    for(let j=0;j<48;j++){
      const a=tau*j/48;
      k.block(3.49*s,1.573*cos(a),1.573*sin(a),j%4?.113:.21,.041,.041,j%4?steel:copper);
    }
  }
  k.finish();
}

export function wrist(arm:T.Group,upper:boolean){
  const k=machining(arm);
  k.ring(.194,.282,.16,.077,nickel);
  for(let j=0;j<8;j++)k.bolt(.22*cos(tau*j/8),.22*sin(tau*j/8),.238,.032);
  for(const s of [-1,1]){
    const x=.137*s;
    k.rod(x,2.94,.116,.044,1.46,nickel,'y');
    for(const h of [2.4,3.37]){
      k.block(0,h,.118,.419,.114,.162,steel);
      k.bolt(x,h,.208,.037);
    }
  }
  for(let j=0;j<3;j++){
    const d=(j-1)*.066;
    k.rod(d,.38,.111,.041,.185,nickel,'y');
    k.rod(d,3.46,.106,.041,.142,nickel,'y');
    k.cable([[d,.41,.11],[d,.6,.133],[.208+d,.85,.162],[.264+d,1.36,.167],
      [.244+d,2.11,.14],[.279+d,2.61,.173],[d,3.19,.198],[d,3.433,.084]],.03,j===1?(upper?copper:aqua):black);
  }
  k.finish();
}
