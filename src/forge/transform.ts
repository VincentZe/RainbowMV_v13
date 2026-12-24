import * as T from 'three';
import { aqua, machining, nickel, node, oxide, steel } from '../studio/machining';
import { PI, ramp, sin } from '../sugar/design';
import { stroke, type Part, type Drive } from './glyphParts';

type Neck={frame:T.Group,x:number,y:number,z:number};
type Cut='WHERE'|'SOUL'|'AND';
const pale='#e0e9f7',gun='#303c50';
const widths:Record<string,number>={W:1.36,L:.93,S:1.07,A:1.09,E:.92};
// The stops stay at different depths even after the locks engage. Bearing
// is a horizontal correction for the oblique views of the higher glyphs.
type Stop=[depth:number,shim:number,pitch:number,yaw:number,bearing:number];
const relief:Record<Cut,Stop[]>={
  WHERE:[
    [.045,-.028,-.076,.1,0],[.247,.055,.102,-.12,-.044],[0,-.016,-.105,.04,.025],
    [.28,.037,.086,.112,-.019],[.075,-.052,-.09,-.063,.034]
  ],
  SOUL:[
    [.024,-.044,-.129,.067,0],[.314,.044,.127,-.076,-.021],
    [.014,-.059,-.071,.128,-.035],[.213,.039,.104,-.087,.046]
  ],
  AND:[[.026,-.037,-.118,.13,0],[.294,.058,.129,-.108,0],[.066,-.033,-.117,.077,0]]
};

function letter(root:T.Group,char:string,w:number,h:number,d:number,paint:string,depth:number){
  const drivers:Drive[]=[],x=(w-d)*.5,y=(h-d)*.5;
  const base=machining(root);
  // Anchor the first pin of each chain to the bed. Keep the counters clear.
  function at(px:number,py:number,level=0):Neck{
    const z=d*level,reach=depth+z;
    base.block(px,py,-depth+.049,.859*d,.784*d,.107,gun);
    base.rod(px,py,z-reach*.5,.269*d,reach,steel);
    base.rod(px,py,z-reach*.35,.323*d,.074,nickel);
    return {frame:node(root,px,py,z),x:px,y:py,z};
  }
  // Both ends of a link have a specified height above the bed. Invert the
  // *rest* rotation at the tip, so folding a shoulder still swings its elbow.
  function link(from:Neck,toX:number,toY:number,level:number,part:Part,roll:number,tilt:number,delay=0,sharedPin=false):Neck{
    const dx=toX-from.x,dy=toY-from.y,z=level*d,dz=z-from.z;
    const len=Math.hypot(dx,dy,dz),theta=Math.atan2(dy,dx),pitch=Math.atan2(dz,Math.hypot(dx,dy));
    const joint=node(from.frame);
    stroke(joint,part,len,d,paint,drivers,sharedPin);
    const end=node(joint,len);
    end.rotation.set(0,-pitch,theta,'ZYX');end.quaternion.invert();
    drivers.push((p,seat)=>{
      const swing=1-ramp(.042+delay,.793+delay*.69,p);
      const push=1-ramp(.133+delay,.892+delay*.39,p);
      joint.rotation.set(0,-pitch-tilt*(push-.038*seat),theta+roll*(swing-.032*seat),'ZYX');
    });
    return {frame:end,x:toX,y:toY,z};
  }
  function post(s:number,upper:Part,lower:Part){
    const hub=at(s*x,0,.18);
    return [link(hub,s*x,y,-.22,upper,s*.41,.97),link(hub,s*x,-y,.52,lower,-s*.44,1.14,.037)];
  }
  switch(char){
    case 'W':{
      const top=at(0,.138*h,.65);
      for(const s of [-1,1]){
        const knee=link(top,s*x*.506,-y,-.14,'girder',-s*.33,.53,0,s>0);
        link(knee,s*x,y,.31,s<0?'spring':'case',s*.75,1.22,.21);
      }
      break;
    }
    case 'H':{
      link(at(-x,-y,.46),-x,y,-.22,'ram',-.45,1.03);
      link(at(x,y,.19),x,-y,.62,'rocker',-.61,.76,.08);
      link(at(-x,0,.46),x,0,.75,'pipes',1.46,.69,.209);break;
    }
    case 'E':{
      const [up,down]=post(-1,'case','ram');
      link(up,x,y,.15,'rail',-1.46,.68,.11);
      link(down,x,-y,.006,'case',1.46,.68,.11);
      link(at(-x,0,.455),.874*x,0,.7,'ram',1.52,1.12,.25);break;
    }
    case 'R':{
      const up=link(at(-x,-y),-x,y,.24,'rail',-.53,.83);
      const elbow=link(up,x,y,.37,'case',-1.31,.33,.07);
      link(elbow,x,.042*h,.03,'pipes',-1.12,.54,.175);
      link(at(-x,.042*h,.18),x,.042*h,.12,'case',1.32,.93,.14);
      link(at(-.245*x,.042*h,.39),x,-y,.89,'spring',-1.87,1.14,.276);break;
    }
    case 'S':{
      const start=at(-x,.047*h,.26);
      const knuckle=link(start,x,-.049*h,.57,'pipes',1.13,.32);
      const top=link(start,-x*.91,y,.03,'ram',-.83,.73,.065);
      const foot=link(knuckle,.92*x,-y,-.12,'rocker',-1.08,.52,.091,true);
      link(top,x,y,.62,'motor',-1.34,.83,.149);
      link(foot,-x,-y,.55,'rocker',-1.42,.84,.217);break;
    }
    case 'O':{
      // Opposite L-shaped jaws. The last bridge only seats after both
      // uprights have swung forwards, so the opening reads as a rectangle.
      const top=link(at(-x,-y,.38),-x,y,-.12,'rail',-.55,.78);
      const foot=link(at(x,y,.39),x,-y,-.18,'ram',-.58,.85,.054);
      link(top,x,y,.39,'motor',-1.51,.7,.142);
      link(foot,-x,-y,.38,'case',-1.42,.68,.239);break;
    }
    case 'U':case 'L':{
      const foot=at(-x,-y,.3);
      link(foot,-x,y,.017,char==='U'?'spring':'pipes',-.48,1.02,.026);
      const bridge=link(foot,x,-y,.57,char==='U'?'rocker':'motor',1.38,.39);
      if(char==='U')link(bridge,x,y,-.09,'motor',.83,.91,.167);
      break;
    }
    case 'A':{
      for(const s of [-1,1])link(at(s*x*.163,y),s*x,-y,s<0?.64:.25,s<0?'ram':'case',-s*.71,1.07);
      link(at(-.674*x,-.134*h,.63),.674*x,-.134*h,.46,'case',1.59,.95,.211);break;
    }
    case 'N':{
      link(at(-x,y),-x,-y,.29,'case',.38,.72);
      link(at(x,-y),x,y,.21,'rail',.38,.62,.072);
      link(at(-x,y,.34),x,-y,.57,'girder',-.49,1.16,.193);break;
    }
    case 'D':{
      const [up,down]=post(-1,'ram','rail');
      link(up,x*.68,y,.21,'motor',-1.68,.85,.11);link(down,x*.68,-y,.04,'girder',1.68,.95,.11);
      const nose=at(x,0,.53);
      for(const s of [-1,1])link(nose,x*.717,s*y,.13,s<0?'pipes':'case',s*.74,.84,.212);break;
    }
  }
  base.finish();
  return (travel:number,seat:number)=>{for(const drive of drivers)drive(travel,seat);};
}

// The slide clears the bed before the links unroll. A short recoil travels
// from one letter to the next. Every actuator can be sampled in reverse.
export function transformType(parent:T.Group,word:Cut,at:number,end:number,width:number,h:number,deck=0){
  const root=node(parent,0,0,deck),guides=machining(root);
  root.name='AN_Forge_'+word;
  const soul=word==='SOUL',and=word==='AND';
  const lead=and?.112:soul?.069:.237,settle=and?.19:soul?.181:.117;
  const retract=and?.148:soul?.112:.212;
  const letters=Array.from(word),units=letters.map(c=>soul&&c==='O'?1.21:widths[c]??1);
  const pitch=width/units.reduce((u,v)=>u+v),d=Math.min(h*.193,pitch*.26);
  const paint=word==='WHERE'||and?'#99eff8':pale;
  const stop=node(root),locks=machining(stop);
  let cursor=-width*.5;
  for(const s of [-1,1]){
    guides.rod(0,s*h*.383,.022,.025,width,steel,'x');
    guides.block(0,s*h*.467,.031,width,.052,.044,gun);
  }
  const lettersOnRail=letters.map((char,i)=>{
    const advance=pitch*units[i],span=advance-pitch*(soul?.211:.204);
    const [reliefZ,shim,rx,ry,bearing]=relief[word][i],depth=.249+reliefZ;
    const x=cursor+advance*.5+bearing;cursor+=advance;
    const offset=(soul?-.32:and?0:-.277)-x/(soul?4.6:6);
    const slide=node(root,x),drive=letter(slide,char,span,h,d,paint,depth);
    const sign=i%2?1:-1;
    guides.block(x,0,.019,span*.89,h*.735,.08,oxide);
    for(const s of [-1,1]){
      guides.bolt(x+s*span*.42,.373*h,.064,.032);
      guides.block(x,s*.47*h,.069,span*.35,.062,.08,nickel);
      locks.block(x,s*.47*h,.118,span*.232,.03,.015,aqua,0,true);
    }
    const u=i/(letters.length-1),wave=and?Math.abs(u-.5)*2:u;
    const land=at+settle-(1-wave)*(soul?.059:.077),start=at-lead+wave*.069;
    return (t:number)=>{
      const age=t-land,on=T.MathUtils.clamp((t-start)/(land-start),0,1);
      const off=ramp(end-retract+wave*.032,end-.012,t);
      const p=on*(1-off),seat=age<0?0:sin(68*age)*Math.exp(-22*age);
      const feed=ramp(.015,.604,p),stow=1-feed;
      // Let the high stops catch up on the last few frames. This second
      // stroke makes the spatial relief visible even in a frontal view.
      const camLift=reliefZ*(ramp(.59,1,p)-1);
      slide.visible=p>.03;if(!slide.visible)return;
      slide.position.set(x*(1-.21*stow)+offset*(reliefZ+camLift),h*(shim+sign*.132*stow),
        depth+camLift-(depth+camLift+1.12)*stow-.076*seat+.126*sin(PI*p));
      slide.rotation.set(rx+.28*sign*stow,ry+.44*stow,sign*(stow*.744+.023*seat));
      drive(p,seat);
    };
  });
  guides.finish();locks.finish();
  return (t:number)=>{
    root.visible=t>at-lead&&t<end;if(!root.visible)return;
    const lift=ramp(at-lead,at-lead+.055,t)-ramp(end-.077,end,t);
    root.position.z=deck-.221*(1-lift);
    stop.position.z=-.107*(1-ramp(at+settle-.043,at+settle,t)+ramp(end-retract,end-retract+.048,t));
    for(const run of lettersOnRail)run(t);
  };
}
