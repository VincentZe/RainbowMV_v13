import * as T from 'three';
import { tau } from '../spectrum';
import { hash2 } from '../util';
import { Facets, polar } from './geometry';

// A second, broken rhythm behind the stone piers. At an oblique angle the
// nearer rail crosses a doorway well before the distant wires do.
export function passage(parent:T.Group,R:number,bays:number,phase:number,level:(angle:number)=>number,h:number){
  const rails=new Facets(),step=tau/bays,vertices:number[]=[],colours:number[]=[];
  const stroke=(a:T.Vector3,b:T.Vector3,paint:string)=>{
    const col=new T.Color(paint);
    vertices.push(...a.toArray(),...b.toArray());colours.push(...col.toArray(),...col.toArray());
  };
  for(let j=0;j<bays;j++){
    const a=(j+phase-.5)*step,b=a+step;
    const base=level(a+step*.5);
    const p=(u:number,r:number,v:number)=>polar(a+step*u,R+r,base+h*v);
    // Narrow sills, receding stringers and open guard rails. No back wall.
    rails.step(a,b,R+1.32,R+3.43,base-.14,.145,'#483644');
    rails.step(a,b,R+3.12,R+3.22,base+h*.22,.061,'#e6ac77');
    rails.step(a,b,R+3.13,R+3.19,base+h*.15,.036,'#728094');
    rails.step(a-.002,a+.002,R+3.1,R+3.23,base,h*.23,'#c29d81');
    for(const u of [.16,.84])stroke(p(u,1.23,.004),p(u,3.4,.004),'#d2af8d');
    for(let k=0;k<5;k++){
      const dist=5.4+1.86*k;
      const wire=(u:number)=>p(u,dist,.4+.09*k+.21*Math.sin(3*(a+u*step)+k*.56)+.07*Math.cos(9*(a+u*step)+k));
      stroke(wire(0),wire(.5),k%2?'#e6a570':'#7fbace');
      stroke(wire(.5),wire(1),k%2?'#e6a570':'#7fbace');
    }
    if(j%3===0){
      const x=hash2(j,bays);
      stroke(p(x,7.1,-1.4),p(x,7.1,1.26),'#8ea3b5');
      stroke(p(x,7.1,1.04),p(x+1.56,9.9,-.27),'#ac8566');
    }
  }
  rails.mesh(parent,'Open ambulatory • sills & railings');
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  parent.add(new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,fog:false})));
}
