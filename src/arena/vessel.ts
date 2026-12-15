import * as T from 'three';
import { tau } from '../spectrum';
import { ramp } from '../sugar/design';
import { block, conduit, Facets, polar, V } from './geometry';
import { axis, spacing, winding } from './path';

const {cos,sin,PI}=Math;
const enamel='#e5e9ea',steel='#8394a6',lead='#383945',ink='#191925',copper='#d46a38',hot='#ffb35d';
const sun=new V(-.44,.83,.32).normalize();

// A separate cutaway in each period. The radius is measured in the radial / up
// plane, like the strings, so the inside rails run continuously through the yokes.
function wall(a:number,u:number,r:number){
  const e=1+.064*cos(2*u-5*a)+.032*sin(3*u+5*a);
  return axis(a,r*e*cos(u),r*e*sin(u));
}
function normal(a:number,u:number){return polar(a,cos(u),sin(u))}
function shade(a:number,u:number){
  const n=normal(a,u).dot(sun);
  return .19+.76*Math.max(0,n)+.12*cos(u*3)**2;
}

// One turned part with recessed glass, raised locking flange and a circle of
// hex heads. Instance the whole part, including the bolts, at three scales.
function sightGlass(){
  const f=new Facets();
  const profile:[number,number,string][]=[
    [.98,-.46,lead],[1.02,.09,steel],[.94,.19,enamel],[.77,.19,lead],
    [.77,.31,lead],[.79,.34,copper],[.79,.72,steel],[.87,.74,ink],
    [.89,.85,enamel],[.79,.87,lead],[.79,.92,ink],[.97,.93,steel],
    [.97,1.1,lead],[.93,1.15,enamel],[.64,1.15,enamel],[.6,1.12,steel],
    [.6,1.04,ink],[.53,1.04,copper],[.53,.96,lead],[.46,.96,hot],[0,.96,'#1c1c2c']
  ];
  for(let i=0;i<24;i++){
    const a=tau*i/24,b=tau*(i+1)/24;
    for(let j=1;j<profile.length;j++){
      const [r,y]=profile[j-1],[s,z,color]=profile[j];
      const shine=z===y?.93:.29+.59*Math.max(0,cos(a+.77))+.36*Math.max(0,cos(3*a-.55))**6;
      f.quad(polar(a,r,y),polar(b,r,y),polar(b,s,z),polar(a,s,z),color,shine);
    }
    if(i%3===0){
      const base=polar(a,.79,1.15);
      const bolt=(j:number,h:number)=>polar(tau*j/6,.084,h).add(base);
      for(let j=0;j<6;j++){
        f.quad(bolt(j,0),bolt(j+1,0),bolt(j+1,.067),bolt(j,.067),lead);
        f.quad(bolt(j,.067),bolt(j+1,.067),bolt(j+2,.067),bolt(j+3,.067),steel,.48);
      }
    }
  }
  return f.geometry();
}

// These are fitted to the curvature of the enamel rather than screen decals.
function markings(f:Facets,mid:number){
  const panel=(x:number,u:number,w:number,h:number,r:number,c:string,k=1)=>{
    const p=(dx:number,v:number)=>wall(mid+spacing*(x+dx),u+v,r);
    f.quad(p(0,0),p(w,0),p(w,h),p(0,h),c,k);
  };
  // 013's die mark in Roman numerals on a vermilion identification plate.
  panel(-.156,-.178,.488,.156,3.098,ink);
  panel(-.145,-.171,.464,.14,3.104,'#bd3221');
  for(const d of [-1,1]){
    const bar=(x:number,h:number)=>wall(mid+spacing*(-.045+x+d*h*.74),-.1+h,3.115);
    f.quad(bar(-.012,-.044),bar(.012,-.044),bar(.012,.044),bar(-.012,.044),enamel);
  }
  for(let j=0;j<3;j++)panel(.037+j*.067,-.144,.024,.088,3.115,enamel);
  for(const [x,u] of [[-.587,.012],[.543,-.037],[-.024,2.59]]){
    panel(x-.03,u-.017,.282,.201,3.093,steel,.78);
    for(let j=0;j<5;j++){
      panel(x,u+j*.036,.22,.021,3.101,ink);
      panel(x,u+j*.036,.22,.005,3.105,enamel);
    }
  }
  // Copper retaining bands with short, recessed fasteners every quarter turn.
  for(const x of [-.684,-.232,.409,.877])for(let j=0;j<30;j++){
    const u=2.99+j*.112;
    panel(x-.021,u,.042,.112,3.09,lead);
    panel(x-.012,u,.018,.112,3.094,copper,.79);
    if(j%6===2){
      panel(x-.077,u,.154,.086,3.107,steel);
      for(const dir of [-1,1])panel(x+dir*.049-.014,u+.024,.028,.035,3.112,ink);
    }
  }
}

function armour(root:T.Group){
  const shell=new Facets(),ports:T.Matrix4[]=[],phase:number[]=[];
  const port=(a:number,u:number,size:number,radius=3.07)=>{
    const q=new T.Quaternion().setFromUnitVectors(new V(0,1,0),normal(a,u));
    phase.push((a/tau+.04)%1);
    ports.push(new T.Matrix4().compose(wall(a,u,radius),q,new V(size,size,size)));
  };
  for(let n=0;n<5;n++){
    const mid=(n*6+1.6)*spacing;
    // Stagger the lip of each panel to expose the copper and the coloured core.
    // The outside cut drops away on the camera side. The longer inner
    // petals curl back up behind the cords, exposing a different layer per bay.
    const opening=[.16,0,.31,.07,.23][n];
    const plates=[[-1.19,-.69,2.87-opening,6.12],[-.69,-.24,2.48-opening,6.92],
      [-.24,.42,2.04-opening,7.22+opening],[.42,.89,2.29+opening,6.93],[.89,1.19,2.84,6.13],
      [-1.68,-1.19,2.83+opening,5.35],[1.19,1.82+opening,2.44-opening,5.75],
      [1.82+opening,2.46,2.86+opening,5.31]];
    // The pickup bay has a low inspection sill. Keep the signal visible
    // while it crosses the front of the machine, including the first crest.
    for(const [start,end,lo,limit] of plates){
      const hi=n===0?Math.min(limit,5.78+.095*cos(start*4)):limit;
      const a=mid+spacing*start,b=mid+spacing*end;
      const cut=(x:number,y:number,u:number,v:number,r:number,s:number,paint:string,k:number)=>{
        shell.quad(wall(x,u,r),wall(y,u,r),wall(y,v,s),wall(x,v,s),paint,k);
      };
      for(let j=0;j<32;j++){
        const u=lo+(hi-lo)*j/32,v=lo+(hi-lo)*(j+1)/32;
        const k=shade(mid,(u+v)/2);
        // Alternating ribs and inset slats read from the travelling camera.
        cut(a,b,u,v,2.69,2.69,j%4===0?ink:lead,.7+.21*cos(3*u));
        cut(a+.006,b-.006,u+.012,v-.012,2.672,2.672,j%5===0?'#805343':'#51515f',.54+.23*sin(17*u));
        if(j%4===0)cut(a+.013,b-.013,u+.03,u+.044,2.66,2.66,j%8===0?hot:steel,1.05);
        cut(a+.004,b-.004,u,v,3.07,3.07,j%8===0?steel:enamel,k);
        for(const [edge,d] of [[a,.004],[b,-.004]]){
          cut(edge,edge+d,u,v,3,3,lead,.63);
          cut(edge,edge+d,u,v,2.65,2.65,steel,.86);
          shell.quad(wall(edge,u,2.69),wall(edge,v,2.69),wall(edge+d,v,3.07),wall(edge+d,u,3.07),steel,.59*k);
        }
      }
      for(const [edge,sign] of [[lo,1],[hi,-1]]){
        cut(a,b,edge,edge,2.69,3.07,steel,.78);
        cut(a,b,edge,edge+sign*.051,3.08,3.08,copper,.95);
        cut(a,b,edge+sign*.056,edge+sign*.078,3.08,3.08,ink,.91);
      }
    }
    // At the trough of each period a short, high-backed cowl only wraps
    // the inboard shoulder. The ends taper independently of the upper jacket.
    const trough=mid+(2.82+.24*cos(n*2.51))*spacing;
    const start=2.02+.33*sin(2.46*n),finish=3.91+.24*cos(n*1.58);
    const hood=(u:number,v:number,r:number)=>{
      const angle=start+(finish-start)*v+.22*u*u;
      const span=.79+.19*sin(PI*v)-.09*u;
      return wall(trough+u*spacing*span,angle,r+.26*sin(PI*v)*(1-u*u));
    };
    for(let i=0;i<12;i++)for(let j=0;j<22;j++){
      const x=i/6-1,z=x+1/6,u=j/22,v=(j+1)/22;
      const hull=(r:number,col:string,k:number)=>shell.quad(hood(x,u,r),hood(z,u,r),hood(z,v,r),hood(x,v,r),col,k);
      hull(2.82,lead,.55);
      hull(3.26,i===0||i===11?steel:enamel,.51+.35*cos(PI*u)+.11*cos(4*x));
      if(i===5||i===6)hull(3.285,steel,.62);
      for(const edge of [-1,1])if(i===(edge<0?0:11)){
        shell.quad(hood(edge,u,2.82),hood(edge,v,2.82),hood(edge,v,3.26),hood(edge,u,3.26),lead);
      }
      if(j===0||j===21){
        const t=j===0?0:1;
        shell.quad(hood(x,t,2.82),hood(z,t,2.82),hood(z,t,3.26),hood(x,t,3.26),steel);
        hull(3.284,copper,.81);
      }
    }
    port(trough,start+.28,.5,3.39);
    port(trough+.45*spacing,start+.68,.32,3.47);
    port(trough-.41*spacing,start+.79,.36,3.44);
    station(shell,trough,start+1.23,3.39,.95,.61,.51);
    if(n!==0)markings(shell,mid);
    port(mid+1.42*spacing,2.79,.39);
    port(mid+1.58*spacing,3.23,.26);
    port(mid-1.42*spacing,3.07,.3);
    for(const [i,u,s] of [[.07,.66,.55],[-.49,.39,.34],[.66,.37,.38],[.05,.14,.31],
      [-.87,-.47,.42],[.42,-.49,.56],[.06,2.26,.48],[-.52,2.78,.26],[.66,2.78,.32],[-.14,3.24,.51]]){
      if(n===0&&u>0&&u<1)continue;
      port(mid+spacing*i,n===0&&u<0?u-.35:u,s);
    }
  }
  shell.mesh(root,'Five cutaway jackets • porcelain & copper');
  const glass=new T.InstancedMesh(sightGlass(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),ports.length);
  const lenses=new T.InstancedMesh(new T.CircleGeometry(.448,24).rotateX(-PI/2).translate(0,.976,0),
    new T.MeshBasicMaterial(),ports.length);
  ports.forEach((m,i)=>{glass.setMatrixAt(i,m);lenses.setMatrixAt(i,m)});
  glass.name='Recessed inspection ports';lenses.name='Sight glass • reflected light';root.add(glass,lenses);
  const dim=new T.Color('#241d2d'),lit=new T.Color('#ff7430'),ivory=new T.Color('#fff5cf'),tint=new T.Color();
  return (t:number,kick:number)=>{
    const clock=(t-152.108)*1.48,power=1-ramp(157.86,158.45,t);
    phase.forEach((q,i)=>{
      const age=clock-q;
      const gain=age<0?0:Math.exp(-age*4.3)+(.16+.51*kick)*Math.max(0,cos(tau*(clock*.87-3*q)))**6;
      lenses.setColorAt(i,tint.copy(dim).lerp(lit,Math.min(1,gain*1.75)*power).lerp(ivory,Math.max(0,gain-.51)*power));
    });
    lenses.instanceColor!.needsUpdate=true;
  };
}

// The track seen from inside. Duplicate the brass sill on both edges and
// split the dark liner into small tiles, with white inlays at the beat gates.
function liner(root:T.Group){
  const tiles=new Facets(),lights=new Facets();
  const lip=(a:number)=>.37*sin(5*a+.83);
  for(let j=0;j<180;j++){
    const a=j*tau/180,b=(j+1)*tau/180;
    const p=(t:number,q:number,r:number)=>wall(t,2.32+lip(t)+q*(3.69+.21*cos(10*t)),r);
    const patch=(f:Facets,u:number,v:number,r:number,s:number,col:string,k=1)=>{
      f.quad(p(a,u,r),p(b,u,r),p(b,v,s),p(a,v,s),col,k);
    };
    for(let i=0;i<14;i++){
      const u=i/14,v=(i+1)/14;
      patch(tiles,u,v,1.64,1.64,ink);
      patch(tiles,u+.003,v-.003,1.688,1.688,j%6===5?lead:steel,.51+.36*cos(i*.47+j*.23));
      patch(tiles,u+.003,v-.003,1.618,1.618,j%6===0?steel:i===2||i===11?'#824030':lead,.65+.31*sin(i*.47+j*.83));
    }
    for(const sign of [-1,1]){
      const x=sign===1?0:1;
      patch(tiles,x,x,1.6,1.87,steel);
      patch(tiles,x,x+sign*.051,1.87,1.87,copper);
      patch(tiles,x,x+sign*.017,1.594,1.594,enamel,.71);
      patch(lights,x+.035*sign,x+.049*sign,1.592,1.592,j%6===0?'#fff2b8':hot);
      if(j%3!==1)patch(tiles,x+.096*sign,x+.108*sign,1.606,1.606,enamel,.64);
    }
    for(let k=0;k<3;k++)patch(tiles,.46+k*.034,.47+k*.034,1.6,1.6,steel,.71);
  }
  tiles.mesh(root,'Twisted graphite trough');
  return lights.mesh(root,'Field guide lights');
}

// A stepped silver shoulder under the orange saddles. Only the rear and
// bottom are plated, leaving the upper, camera-facing sector open.
function shoulder(root:T.Group){
  const f=new Facets();
  for(let j=0;j<150;j++){
    const a=j*tau/150,b=(j+1)*tau/150;
    const p=(v:number,q:number,r:number)=>wall(v,2.14+.31*cos(5*v)+q*(3.64+.29*sin(10*v)),r);
    for(let i=0;i<15;i++){
      const u=i/15,v=(i+1)/15,r=1.83+.08*cos(2*i-j*.16);
      const k=.45+.44*cos(i*.53+j*.21)**2;
      f.quad(p(a,u,r),p(b,u,r),p(b,v,r),p(a,v,r),i%5===0?steel:enamel,k);
      f.quad(p(a,u,r),p(b,u,r),p(b,u,1.66),p(a,u,1.66),lead,.83);
      if(i===14)f.quad(p(a,v,r),p(b,v,r),p(b,v,1.66),p(a,v,1.66),steel);
    }
  }
  f.mesh(root,'Overlapping silver liner');
}

// Local axes: along the ring, round the cross section, and out of the shell.
function station(f:Facets,a:number,u:number,r:number,w:number,h:number,d:number){
  const tangent=new V(cos(a),0,-sin(a)),up=normal(a,u+PI/2),out=normal(a,u);
  const c=wall(a,u,r);
  const piece=(x:number,y:number,z:number,b:number,l:number,t:number,col:string,k=1)=>{
    block(f,c.clone().addScaledVector(tangent,x).addScaledVector(up,y).addScaledVector(out,z),
      tangent.clone().multiplyScalar(b/2),up.clone().multiplyScalar(l/2),out.clone().multiplyScalar(t/2),col,k);
  };
  piece(0,0,.02,w*1.13,h*1.14,.25,lead);
  piece(0,0,d*.5,w,h,d,steel);
  piece(0,0,d,w*1.05,h*1.05,.074,ink);
  piece(0,0,d+.072,w*.97,h*.93,.099,enamel,.87);
  for(const s of [-1,1])piece(s*.34*w,0,d+.13,w*.073,h,.064,steel);
  for(let k=-2;k<=2;k++)piece(0,h*k*.124,d+.126,w*.46,h*.054,.022,lead);
  piece(0,h*.37,d+.124,w*.37,h*.069,.025,'#fc4c1e');
}

// Follow the bent saddle itself so the harness lifts off the orange metal
// between successive clips, without crossing the opening to the rainbow.
function saddleHarness(pipes:Facets,boxes:Facets,i:number){
  const a=i*spacing,roll=2.5*a+.23;
  const start=(i%6===4?-.19:.65)+.19*sin(i)-roll;
  const arc=i%6===4?2.23:1.65;
  const point=(t:number,r:number,z=0)=>winding(a,start+arc*t,r,z);
  for(const [k,paint] of [steel,ink,'#c68457',lead,enamel].entries()){
    const z=(k-2)*.118;
    const path=Array.from({length:19},(_,j)=>{
      const t=j/18,lift=sin(t*PI*3)**2;
      return point(t,1.49+.034*lift,z*(1+.32*lift));
    });
    conduit(pipes,path,k===1?.057:.042,paint,32);
  }
  for(const t of [0,1/3,2/3,1]){
    const end=t===0||t===1;
    const along=point(t+.001,1.49).sub(point(t-.001,1.49)).normalize();
    const across=polar(a+PI/2,1,0);
    const out=point(t,1.5).sub(point(t,1.4)).normalize();
    const piece=(r:number,w:number,l:number,h:number,col:string)=>block(boxes,point(t,r),
      across.clone().multiplyScalar(w),along.clone().multiplyScalar(l),out.clone().multiplyScalar(h),col);
    piece(1.43,.35,end?.23:.057,.19,ink);
    piece(1.54,.38,end?.19:.081,.064,steel);
    piece(1.575,.33,end?.16:.048,.038,end?enamel:lead);
    if(end)piece(1.598,.22,.052,.023,lead);
  }
}

// The top and outside carry different-sized terminal boxes. Each of the
// cable fans bends around a rib and enters a common comb on the next module.
function looms(root:T.Group){
  const pipes=new Facets(),boxes=new Facets();
  for(let n=0;n<5;n++){
    const mid=(n*6+1.6)*spacing;
    const a=(x:number)=>mid+spacing*x;
    saddleHarness(pipes,boxes,n*6+4);
    if(n>0)saddleHarness(pipes,boxes,n*6); // Leave the opening shot clear.
    if(n>0)station(boxes,a(-.49),.58,3.04,.84,.53,.42);
    // Cable combs at the outer bends, below the sight line to the rainbow.
    for(const side of [-1,1]){
      const q=side>0?(n===0?-.96:-.41):3.24;
      station(boxes,a(1.44),q+side*.26,3.11,.23,1.04,.38);
      station(boxes,a(3.13),q-side*.25,2.52,.26,1.05,.41);
    }
    if(n>0)station(boxes,a(.64),.55,3.07,.74,.52,.61);
    station(boxes,a(.11),2.67,3.04,1.08,.8,.46);
    if(n>0)station(boxes,a(-.98),-.13,3.02,.68,.63,.32);
    station(boxes,a(1.43),2.46,2.99,.83,.7,.33);
    // Vary the split between the two exposed sections of each lobe.
    const breakAt=2.48+.18*sin(n*2.41);
    station(boxes,a(breakAt),n===0?-1.08:-.53,2.88,.87,.71,.45);
    station(boxes,a(4.4),-.21,2.76,1.05,.93,.51);
    for(const side of [-1,1]){
      const q=side>0?(n===0?-.96:-.41):3.24;
      for(let i=0;i<7;i++){
        const k=(i-3)*.043,offset=.1*cos(i*1.3+n),height=3.08+offset;
        const path=(x:number,u:number,r:number)=>wall(a(x),q+side*(u+k),r);
        const points=[path(.44,-.12,2.77),path(1.01,.03,3.31),path(1.44,.26,3.47),
          path(2.07,.18,height+.21),path(breakAt,-.11,height+.05),path(3.13,-.25,height-.2),
          path(3.86,-.08,height-.06),path(4.42,.17,height-.09),path(4.91,.15,3.12),path(5.12,.14,2.76)];
        conduit(pipes,points,i===3?.071:.041,[steel,ink,lead,'#d88d4d',ink,lead,'#c5d4de'][i],34);
      }
      if(n===0&&side>0)continue;
      // Spring-like branches cross up and over the end of the housing.
      for(let i=0;i<6;i++){
        const k=(i-2.5)*.038;
        const point=(x:number,u:number,r:number)=>wall(a(x),q+side*(u+k),r);
        conduit(pipes,[point(.61,.92,3.22),point(.98,.98,3.6),point(1.27,.92,3.51),
          point(1.62,.56,3.01+i*.068),point(1.86,.25,3.27),point(2.36,-.05,3.05)],i===0?.05:.033,i%3===0?steel:ink,24);
      }
    }
    if(n===0)continue;
    for(let j=0;j<5;j++){
      const u=.25+j*.057;
      conduit(pipes,[wall(a(-.53),u+.36,3.27),wall(a(-.85),u+.33,3.5),wall(a(-1.16),u+.23,3.28),
        wall(a(-1.41),u-.17,3.03),wall(a(-1.63),u-.46,3.03)],.037,j===2?copper:lead);
    }
  }
  boxes.mesh(root,'Raised power cabinets and junction boxes');
  pipes.mesh(root,'Bundled returns and fan-outs');
}

// Tie each high lobe into the service trench. The stems meet the lower
// ports, then split into offset elbows under the front-row parapet.
function outriggers(root:T.Group){
  const trunk=new Facets(),strip=new Facets();
  for(let i=0;i<5;i++){
    const mid=(6*i+1.6)*spacing;
    for(const [offset,angle,size] of [[-.87,-.47,.42],[.42,-.49,.56]]){
      const u=i===0?angle-.35:angle;
      const a=mid+spacing*offset;
      const c=wall(a,u,3.07),n=normal(a,u);
      const path=new T.CatmullRomCurve3([
        c.clone().addScaledVector(n,.78*size),c.clone().addScaledVector(n,1.55*size),
        polar(a,13.55,-1.81),polar(a,13.8,-2.6),polar(a,13.8,-4.17)
      ]);
      const basis=path.computeFrenetFrames(24,false);
      const tube=(j:number,k:number,r:number)=>path.getPointAt(j/24)
        .addScaledVector(basis.normals[j],r*cos(k*tau/12))
        .addScaledVector(basis.binormals[j],r*sin(k*tau/12));
      for(let j=0;j<24;j++)for(let k=0;k<12;k++){
        const clamp=j===5||j===16||j===22;
        const width=size*(clamp?.65:.47),surface=clamp?enamel:k===2?copper:steel;
        trunk.quad(tube(j,k,width),tube(j+1,k,width),tube(j+1,k+1,width),tube(j,k+1,width),surface,
          .29+.69*Math.max(0,cos(k*tau/12-.6)));
        if(clamp)for(const h of [j,j+1])trunk.quad(tube(h,k,width),tube(h,k+1,width),tube(h,k+1,.47*size),tube(h,k,.47*size),lead);
      }
      for(const [r,w,y,h,paint] of [[12.9,1.73,-4.97,.47,lead],[13.03,1.53,-4.5,.14,enamel],[13.29,1.04,-4.36,.34,ink]] as const){
        trunk.step(a-.047,a+.047,r,r+w,y,h,paint,.88);
        for(const side of [-.047,.047]){
          const p=(x:number,z:number)=>polar(a+side,r+x,y+z);
          trunk.quad(p(0,0),p(w,0),p(w,h),p(0,h),paint,.42);
        }
      }
      strip.step(a-.027,a+.027,14.08,14.22,-4.02,.04,hot);
    }
  }
  trunk.mesh(root,'Service returns • five pairs');
  return strip.mesh(root,'Return sockets');
}

export function vessel(root:T.Group){
  const pulse=armour(root);shoulder(root);looms(root);
  const sills=liner(root),sockets=outriggers(root);
  return (t:number,kick:number,ride:number)=>{
    pulse(t,kick);
    sockets.material.color.setScalar((.47+1.69*kick)*(1-.91*ramp(157.97,158.48,t)));
    sills.material.color.setScalar((.44+ride*.53+.82*kick)*(1-.94*ramp(157.97,158.48,t)*(1-ramp(168.55,172.31,t))));
  };
}
