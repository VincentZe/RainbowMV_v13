import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Machined parts share one finish. Long soft boxes reflected in the bevels
// travel with the view, even when the machine is stationary.
export const oxide='#111421', black='#050713', nickel='#a9b5ce', steel='#525e78',
  porcelain='#dee1eb', copper='#ff6630', aqua='#6df6ff';
export const metal=new T.MeshPhongMaterial({specular:0x8994aa,shininess:80});
metal.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float panel=abs(ray.y+.21*ray.x-.14*ray.z);
    float reflection=.17*smoothstep(.32,.8,panel)+.43*(1.-smoothstep(.01,.11,abs(panel-.63)))
      +.68*(1.-smoothstep(.0,.037,abs(ray.x+.32*ray.z-.34)));
    float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    outgoingLight+=vec3(.87,.92,1.)*(sqrt(diffuseColor.rgb)+.021+edge*.35)*reflection;
    #include <opaque_fragment>`);
};
const lamp=new T.MeshBasicMaterial();
const box=new T.BoxGeometry(1,1,1,3,3,3);
const pos=box.getAttribute('position'),normal=box.getAttribute('normal');
for(let i=0;i<pos.count;i++){
  const v=new T.Vector3().fromBufferAttribute(pos,i);
  const n=v.clone().multiplyScalar(2).round().normalize();
  v.set(Math.sign(v.x),Math.sign(v.y),Math.sign(v.z)).multiplyScalar(.466).addScaledVector(n,.034);
  pos.setXYZ(i,v.x,v.y,v.z);normal.setXYZ(i,n.x,n.y,n.z);
}
const pin=new T.CylinderGeometry(1,1,1,16).rotateX(Math.PI/2);
const shaft=new T.CylinderGeometry(1,1,1,64).rotateX(Math.PI/2);
const socket=new T.CylinderGeometry(1,1,1,6).rotateX(Math.PI/2);
const rings=new Map<number,T.BufferGeometry>();
export function node(parent:T.Object3D,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
type Point=[number,number,number];
// Local XY is the face of a machine part. The turning axis points along +Z.
export function machining(parent:T.Object3D){
  const groups=new Map<T.BufferGeometry,{matrix:T.Matrix4,col:T.Color,lit:boolean}[]>();
  const at=new T.Object3D(),wires:T.BufferGeometry[]=[];
  function add(geo:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,
    col:string,rz=0,ry=0,rx=0,lit=false){
    at.position.set(x,y,z);at.scale.set(w,h,d);at.rotation.set(rx,ry,rz,'ZXY');at.updateMatrix();
    if(!groups.has(geo))groups.set(geo,[]);
    groups.get(geo)!.push({matrix:at.matrix.clone(),col:new T.Color(col),lit});
  }
  function block(x:number,y:number,z:number,w:number,h:number,d:number,col:string,rz=0,lit=false){
    add(box,x,y,z,w,h,d,col,rz,0,0,lit);
  }
  function rod(x:number,y:number,z:number,r:number,len:number,col:string,axis:'x'|'y'|'z'='z',lit=false){
    add(r>.32?shaft:pin,x,y,z,r,r,len,col,0,axis==='x'?Math.PI/2:0,axis==='y'?Math.PI/2:0,lit);
  }
  function bolt(x:number,y:number,z:number,r=.082){
    add(pin,x,y,z,r,r,r*.66,nickel);
    add(socket,x,y,z+r*.33,r*.55,r*.55,.009,black,x+y);
  }
  function ring(z:number,r:number,bore:number,h:number,col:string,lit=false){
    const a=bore/r,b=Math.min((1-a)*.24,.012);
    if(!rings.has(a)){
      const profile=[[a,-.5],[1-b,-.5],[1,-.42],[1,.42],[1-b,.5],[a+b,.5],[a,.42],[a,-.5]];
      rings.set(a,new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),80).rotateX(Math.PI/2));
    }
    add(rings.get(a)!,0,0,z,r,r,h,col,0,0,0,lit);
  }
  function cable(points:Point[],radius:number,col:string){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const geo=new T.TubeGeometry(path,points.length*5,radius,8);
    const color=new T.Color(col),colors=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));wires.push(geo);
  }
  function finish(){
    for(const [geo,items] of groups)for(const lit of [false,true]){
      const parts=items.filter(p=>p.lit===lit);if(!parts.length)continue;
      const mesh=new T.InstancedMesh(geo,lit?lamp:metal,parts.length);
      parts.forEach(({matrix,col},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,col);});parent.add(mesh);
    }
    if(wires.length){
      const mat=metal.clone();mat.onBeforeCompile=metal.onBeforeCompile;mat.vertexColors=true;
      parent.add(new T.Mesh(mergeGeometries(wires),mat));
    }
    groups.clear();wires.length=0;
  }
  return {block,rod,bolt,ring,cable,finish};
}

// Profile-cut yokes, apertures and mounting feet. Batch the extrusions
// together in local space but keep their bevels and the walls of the holes.
export function castings(root:T.Object3D){
  const parts:T.BufferGeometry[]=[];
  function plate(points:number[][],z:number,thickness:number,color:string,holes:number[][]=[]){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    for(const [x,y,r] of holes){
      const cut=new T.Path();cut.absarc(x,y,r,0,Math.PI*2,true);shape.holes.push(cut);
    }
    const b=Math.min(.034,thickness*.21);
    const g=new T.ExtrudeGeometry(shape,{depth:thickness-2*b,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:16});
    g.translate(0,0,z-thickness/2+b);
    const colors=new Float32Array(3*g.attributes.position.count),rgb=new T.Color(color);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(g);
  }
  function finish(){
    const material=metal.clone();material.onBeforeCompile=metal.onBeforeCompile;material.vertexColors=true;
    root.add(new T.Mesh(mergeGeometries(parts),material));
  }
  return {plate,finish};
}
