import * as T from 'three';
import { tau } from '../spectrum';
import { block, conduit, Facets, polar, V } from './geometry';

const gold='#ffc088',steel='#adb6bf',iron='#363747',dark='#1d1f29',rust='#bd5d32';
const up=new V(0,1,0);

// A trussed maintenance walk projects in front of each wall. Recess the
// services behind its rail, then peel off bundles down the engaged columns.
export function catwalk(parent:T.Group,R:number,y:number,bays:number,inner:boolean,phase=0){
  const frame=new Facets(),pipes=new Facets(),span=tau/bays;
  const walk=R-(inner?1.26:1.87);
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
    if(j%5===0){
      fixture(.48,walk+.22,.7,.67,.56,1.12,iron);
      fixture(.48,walk-.07,.72,.46,.08,.76,steel);
      fixture(.48,walk-.12,.79,.32,.055,.31,dark);
      fixture(.48,walk-.13,.46,.33,.067,.077,gold);
      fixture(.48,R-.49,-2.66,.89,.35,.61,iron);
      fixture(.48,R-.67,-2.66,.64,.13,.39,steel);
      fixture(.48,R-.75,-2.66,.47,.06,.16,rust);
      for(let k=0;k<5;k++){
        const x=.48+(k-2)*.038;
        conduit(pipes,[point(x,walk+.2,.38),point(x,walk+.13,-.27),point(x,R-.75,-.66),
          point(x,R-.52,-1.5),point(x,R-.52,-2.44),point(x,R-.2,-2.65)],
          k===3?.071:.046,k===1?rust:k===3?steel:iron,16);
      }
    }
    if(j%5===3){
      fixture(-.13,walk+.32,.65,.84,.52,.52,iron);
      for(let k=0;k<5;k++)fixture(-.21+k*.039,walk+.044,.67,.066,.042,.33,steel);
    }
  }
  // Give the tubes real diameter. Jogs are staggered so the bundle opens
  // around a junction and returns to a common level at each flange.
  for(let bay=0;bay<bays;bay+=5){
    const point=(u:number,dy:number,dr:number)=>polar(span*(bay+phase+u+.48),walk+dr,y+dy);
    for(let k=0;k<7;k++){
      const z=.287+k*.132,v=.42+.049*(k%2),d=k>3?.1:-.071;
      conduit(pipes,[point(0,z,v),point(.55,z,v),point(1.06,z,v),point(1.26,z+d,v-.16),
        point(1.49,z+d,v-.16),point(2.35,z+d,v-.16),point(2.72,z,v),point(3.65,z,v),
        point(4.02,z,.35),point(4.69,z,v),point(5,z,v)],k===4?.073:.045,
        [iron,steel,rust,steel,iron,gold,steel][k],40);
    }
  }
  frame.mesh(parent,inner?'Podium catwalk':'Upper catwalk');
  pipes.mesh(parent,inner?'Podium cable raceways':'Upper gallery pipes');
}
