import * as T from 'three';

export const V=T.Vector3;
export const polar=(a:number,r:number,y:number)=>new V(Math.sin(a)*r,y,Math.cos(a)*r);

// Bake flat light per face, then draw each assembly in one batch.
export class Facets {
  vertices:number[]=[];
  rgb:number[]=[];
  indices:number[]=[];
  quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,paint:string,gain=1){
    const i=this.vertices.length/3, col=new T.Color(paint).multiplyScalar(gain);
    for(const p of [a,b,c,d]){this.vertices.push(p.x,p.y,p.z);this.rgb.push(col.r,col.g,col.b)}
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  // A slice of a cylindrical wall or horizontal annulus.
  step(a:number,b:number,r:number,s:number,y:number,h:number,paint:string,shade=1){
    const p=polar(a,r,y),q=polar(b,r,y),u=polar(a,r,y+h),v=polar(b,r,y+h);
    const l=polar(a,s,y+h),m=polar(b,s,y+h);
    this.quad(p,q,v,u,paint,shade*.47);this.quad(u,v,m,l,paint,shade);
    this.quad(l,m,polar(b,s,y),polar(a,s,y),paint,shade*.34);
  }
  geometry(){
    const g=new T.BufferGeometry();g.setIndex(this.indices);
    g.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    return g;
  }
  mesh(parent:T.Object3D,name:string){
    const m=new T.Mesh(this.geometry(),new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
    m.name=name;parent.add(m);return m;
  }
}

// Swept tubing for the two sets of looms. Parallel transport keeps the
// highlights on one side even at the inflection of an S-shaped return.
export function conduit(f:Facets,points:T.Vector3[],radius:number,paint:string,steps=18,sides=6){
  const curve=new T.CatmullRomCurve3(points);
  const {normals,binormals}=curve.computeFrenetFrames(steps,false);
  const key=new V(-.41,.89,.21).normalize();
  let ring:T.Vector3[]=[];
  for(let j=0;j<=steps;j++){
    const c=curve.getPointAt(j/steps),next:T.Vector3[]=[];
    for(let k=0;k<sides;k++){
      const u=2*Math.PI*k/sides;
      next.push(c.clone().addScaledVector(normals[j],radius*Math.cos(u)).addScaledVector(binormals[j],radius*Math.sin(u)));
    }
    if(j)for(let k=0;k<sides;k++){
      const b=(k+1)%sides,u=2*Math.PI*(k+.5)/sides;
      const n=Math.cos(u)*key.dot(normals[j])+Math.sin(u)*key.dot(binormals[j]);
      f.quad(ring[k],ring[b],next[b],next[k],paint,.19+.78*Math.max(0,n)+.55*Math.max(0,n)**8);
    }
    ring=next;
  }
}

// Centre and local half-axes of a box. The top face points along Z.
export function block(f:Facets,c:T.Vector3,x:T.Vector3,y:T.Vector3,z:T.Vector3,paint:string,k=1){
  const p=(a:number,b:number,d:number)=>c.clone().addScaledVector(x,a).addScaledVector(y,b).addScaledVector(z,d);
  const low=[p(-1,-1,-1),p(1,-1,-1),p(1,1,-1),p(-1,1,-1)];
  const high=[p(-1,-1,1),p(1,-1,1),p(1,1,1),p(-1,1,1)];
  f.quad(low[0],low[1],low[2],low[3],paint,k*.26);
  f.quad(high[0],high[1],high[2],high[3],paint,k);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    f.quad(low[i],low[j],high[j],high[i],paint,k*[.26,.45,.82,.61][i]);
  }
}
