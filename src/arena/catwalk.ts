import * as T from 'three';
import { hash2, smooth } from '../util';
import { tau } from '../spectrum';
import { block, conduit, Facets, polar, V } from './geometry';

const gold='#ffc088',steel='#adb6bf',iron='#363747',dark='#1d1f29',rust='#bd5d32';
const up=new V(0,1,0);

// A trussed maintenance walk projects in front of each wall. Recess the
// services behind its rail, then peel off bundles down the engaged columns.
export function catwalk(parent:T.Group,R:number,y:number,bays:number,inner:boolean,phase=0){
  const frame=new Facets(),pipes=new Facets(),span=tau/bays;
  const walk=R-(inner?1.26:1.87);
  const lights:number[]=[],delays:number[]=[];
  // Sample once along the same centre lines as the copper. The branching
  // signal only lights the existing loom, leaving the spaces between tips dark.
  function trace(points:T.Vector3[],start:number){
    const curve=new T.CatmullRomCurve3(points),length=curve.getLength(),n=Math.ceil(length/.04);
    for(let k=0;k<=n;k++){
      lights.push(...curve.getPointAt(k/n).toArray());delays.push(start+length*k/n/10);
    }
    return start+length/10;
  }
  for(let j=0;j<bays;j++){
    const a=(j+phase)*span,l=a-span/2,h=a+span/2;
    const point=(u:number,r:number,height:number)=>polar(a+u*span,r,y+height);
    const fixture=(u:number,r:number,height:number,w:number,d:number,b:number,c:string)=>{
      const angle=a+u*span;
      block(frame,point(u,r,height),polar(angle+Math.PI/2,w/2,0),polar(angle,d/2,0),
        up.clone().multiplyScalar(b/2),c);
    };
    frame.step(l,h,walk+.17,R+1.76,y-.07,.22,iron);
    frame.step(l,h,walk,walk+.38,y+.11,.09,steel,.77);
    frame.step(l,h,walk+.09,R+.34,y+1.26,.17,dark);
    frame.step(l,h,walk+.02,walk+.22,y+1.38,.08,gold,.88);
    frame.step(l,h,walk+.05,walk+.15,y+1.94,.054,steel);
    frame.step(l,h,walk+.08,walk+.15,y+1.68,.032,iron);
    frame.step(l,h,R-.1,R+.3,y+.07,1.25,dark);
    for(const u of [-.5,0]){
      fixture(u,walk+.1,1.72,.052,.085,.57,steel);
      fixture(u,walk+.65,.74,.13,.23,1.1,iron);
      fixture(u,walk+.65,1.21,.18,.27,.15,rust);
    }
    // Inclined outriggers and dark voids under the walkway give the front
    // lip a second silhouette in both the low and overhead shots.
    const bar=(v:number,r:number,height:number,w:number)=>{
      const p=(x:number,z:number)=>point(v+x,r,z);
      frame.quad(p(-.022,-.71),p(.022,-.71),point(v+.022,w,height),point(v-.022,w,height),iron);
      frame.quad(p(.022,-.71),p(.022,-.51),point(v+.022,w,height+.14),point(v+.022,w,height),steel,.49);
    };
    bar(.5,R-.23,.04,walk+.15);
    const seed=j+3*bays,random=(n:number)=>hash2(seed,n);
    if(j%5===0||random(41)<.18){
      fixture(.48,walk+.22,.7,.67,.56,1.12,iron);
      fixture(.48,walk-.07,.72,.46,.08,.76,steel);
      fixture(.48,walk-.12,.79,.32,.055,.31,dark);
      fixture(.48,walk-.13,.46,.33,.067,.077,gold);
      fixture(.48,R-.49,-2.66,.89,.35,.61,iron);
      fixture(.48,R-.67,-2.66,.64,.13,.39,steel);
      fixture(.48,R-.75,-2.66,.47,.06,.16,rust);
      for(let k=0;k<5;k++){
        const x=.48+(k-2)*.038+.013*random(k+30);
        conduit(pipes,[point(x,walk+.2,.38),point(x+.15*(random(k)-.5),walk-.08,-.27),point(x+.21*(random(11)-.5),R-.85,-.66),
          point(x,R-.52,-1.5),point(x,R-.52,-2.44),point(x,R-.2,-2.65)],
          k===3?.071:.046,k===1?rust:k===3?steel:iron,16);
      }
    }
    // Creeping leads split from the trunk, run over the cornice and
    // fork again below it. Some catch the pier, others end in free air.
    if(random(12)>.39){
      const dir=random(15)>.5?1:-1, length=.76+random(16)*1.87;
      const fork=.23+random(31)*.48,reach=.68+random(22)*.58;
      const path=(u:number,h:number,offset=0)=>point(.5+dir*u,walk-.26+offset,h);
      const root=point(.5,walk+.43,.71),node=path(fork,-.33-.29*length);
      const bend=path(reach,-length),end=point(.5+dir,R-.49,-length-.68);
      const stem=[root,path(.06,.41),path(.16,-.19),node];
      const split=trace(stem,((j+phase)/bays+.04)%1*.676+(inner?0:.155));
      conduit(pipes,stem,.071,iron,16);
      conduit(pipes,[node,bend,end],.071,iron,10);trace([node,bend,end],split);
      for(let k=0;k<2+Math.floor(random(27)*3);k++){
        const q=k+63,sign=k%2?1:-1,drop=.3+random(q)*1.35,run=sign*(.2+.57*random(q+10));
        const b=fork+run*.46,tip=fork+run;
        const joint=path(b,-.43-.29*length-drop*.54,-.16);
        const stop=path(tip,-.72-.29*length-drop,-.17-.3*random(q+23));
        const sleeve=path(tip+.025*sign,-.86-.29*length-drop,-.21-.3*random(q+23));
        const branchTime=trace([node,joint],split),twig=[joint,path(tip,-.42-.29*length-drop),stop];
        const paint=k%3===1?rust:steel,radius=k?.025:.047;
        conduit(pipes,[node,joint],radius,paint,4);conduit(pipes,twig,radius,paint,11);
        trace(twig,branchTime);
        conduit(pipes,[stop,sleeve],.046,k===1?gold:dark,2);
        if(random(q+20)>.38){
          const branch=path(b-.26*sign,-1.08-.29*length-drop*.55,-.32);
          const stemlet=[joint,path(b-.12*sign,-.69-.29*length-drop*.52,-.24),branch];
          conduit(pipes,stemlet,.024,gold,8);trace(stemlet,branchTime);
        }
      }
    }
    if(j%5===3){
      fixture(-.13,walk+.32,.65,.84,.52,.52,iron);
      for(let k=0;k<5;k++)fixture(-.21+k*.039,walk+.044,.67,.066,.042,.33,steel);
    }
  }
  // Shared feeders with unequal slack. Split lines hang from both ends.
  for(let bay=0;bay<bays;bay+=5){
    const point=(u:number,dy:number,dr:number)=>polar(span*(bay+phase+u+.48),walk+dr,y+dy);
    for(let k=0;k<6;k++){
      const seed=bays*13+bay*7+k,z=.3+k*.158,v=.37+.12*hash2(seed,1);
      const wire=Array.from({length:16},(_,i)=>{
        const f=i/15,sag=Math.sin(Math.PI*f),bend=.72*Math.sin(11*f+seed)+.28*Math.sin(20*f+bay);
        const slack=k<3?.14+.92*hash2(seed,91):.16;
        return point(5*f,z+sag*(.26*bend-slack),v-sag*(slack+.2*bend));
      });
      const paint=[iron,rust,steel,iron,gold,steel][k];
      if(k<3&&hash2(seed,11)>.46){
        const i=4+Math.floor(8*hash2(seed,61));
        wire[i].y-=.74;wire[i+1].y-=.43;
        conduit(pipes,wire.slice(0,i+1),.046,paint,3*i);
        conduit(pipes,wire.slice(i+1),.046,paint,3*(15-i));
      }else conduit(pipes,wire,k===0?.082:.047,paint,45);
    }
  }
  frame.mesh(parent,inner?'Podium catwalk':'Upper catwalk');
  pipes.mesh(parent,inner?'Podium cable raceways':'Upper gallery pipes');
  const glow=new T.BufferGeometry(),clock={value:0},power={value:0};
  glow.setAttribute('position',new T.Float32BufferAttribute(lights,3));
  glow.setAttribute('delay',new T.Float32BufferAttribute(delays,1));
  const tips=new T.Points(glow,new T.ShaderMaterial({uniforms:{clock,power},transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float delay;uniform float clock;varying float gain;
      void main(){
        float age=clock-delay;
        gain=step(0.,age)*exp(-mod(age,1.1538)*16.);
        vec4 p=modelViewMatrix*vec4(position,1.);p.z+=.082;
        gl_Position=projectionMatrix*p;gl_PointSize=clamp(172./-p.z,1.,16.);
      }`,
    fragmentShader:`varying float gain;uniform float power;
      void main(){
        float edge=max(0.,1.-2.*length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.58,.23,gain*power*edge*edge);
      }`,
  }));
  parent.add(tips);
  return (t:number,kick:number)=>{
    clock.value=t-152.108;power.value=(.61+.56*kick)*(1-smooth((t-156.7)/1.69));
    tips.visible=clock.value>=0&&power.value>0;
  };
}
