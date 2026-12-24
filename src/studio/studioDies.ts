import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { octagonalDie } from './studioOctagon';

// RF S03 is grouped by finish. Find continuous machined pieces inside each
// primitive, then re-index them by actuator. Keep the original hard normals,
// positions and PBR finishes shared between the two copies of FACTORY.
export type Word='RAINBOW'|'FACTORY';
type Glyph={name:string,origin:T.Vector3,parts:Map<string,T.Group>};
export const dies:Record<Word,Glyph[]>={RAINBOW:[],FACTORY:[]};

// Dimensions and pivot locations are in millimetres relative to each glyph.
function actuator(name:string,bounds:T.Box3){
  const {x,y,z}=bounds.getCenter(new T.Vector3()).multiplyScalar(1000);
  const {x:w,y:h}=bounds.getSize(new T.Vector3()).multiplyScalar(1000);
  const side=x<0?'left':'right',end=y>0?'top':'bottom';
  switch(name){
    case 'R01_R':return x>-8&&y<-10?'leg':y>28||x>11?'bow':'stem';
    case 'R02_A':return y>32?'crown':z>12?'shield':Math.abs(x)<8?'brace':side;
    case 'R03_I':return Math.abs(y)>25?end:h>36?'spring':'lock';
    case 'R04_N':return Math.abs(x)<24||w>40?'latch':side;
    case 'R05_B':return x>8&&Math.abs(y)>10?end:x>-24&&Math.abs(y)<10?'bolt':'stem';
    case 'R06_O':return Math.abs(y)>19?end:'rod';
    case 'R07_W':return Math.abs(x)>24&&y>-37?side:'brace';
    case 'F01_F':return y>32?'top':x>-12?'bar':'stem';
    case 'F02_A':return Math.abs(x)<13||Math.abs(y+20)<6&&Math.abs(x)<26?y>20?'pin':'bar':side;
    case 'F03_C':return x>14?end:z>13?'mask':'back';
    case 'F04_T':return y>30?Math.abs(x)>24?side:'top':'ram';
    case 'F06_R':return x>-10&&y<-9?'leg':y>17||z>10&&x>-18?'bow':'stem';
    case 'F07_Y':return y>6?side:'stem';
    default:throw new Error(`Unknown RF S03 glyph: ${name}`);
  }
}

function partition(glyph:Glyph,source:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>){
  const g=source.geometry,position=g.getAttribute('position'),indices=g.index!.array;
  const parents=new Int32Array(position.count),same=new Map<number,number>();
  // Weld only for adjacency. One micron precision fits the +/-57 mm envelope
  // into three 17-bit fields, including the split vertices on flat-shaded edges.
  for(let i=0;i<parents.length;i++){
    const x=Math.round(position.getX(i)*1e6),y=Math.round(position.getY(i)*1e6),z=Math.round(position.getZ(i)*1e6);
    const key=(x*131072+y)*131072+z;
    parents[i]=same.get(key)??i;
    if(parents[i]===i)same.set(key,i);
  }
  function find(i:number){
    while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}
    return i;
  }
  for(let i=0;i<indices.length;i+=3){
    const a=find(indices[i]);
    parents[find(indices[i+1])]=a;parents[find(indices[i+2])]=a;
  }
  const boxes=new Map<number,T.Box3>(),v=new T.Vector3();
  for(let i=0;i<parents.length;i++){
    const k=find(i);parents[i]=k;
    if(!boxes.has(k))boxes.set(k,new T.Box3());
    boxes.get(k)!.expandByPoint(v.fromBufferAttribute(position,i));
  }
  const batches=new Map<string,number[]>(),target=new Map<number,number[]>();
  for(const [k,box] of boxes){
    const key=actuator(glyph.name,box);
    if(!batches.has(key))batches.set(key,[]);
    target.set(k,batches.get(key)!);
  }
  for(let i=0;i<indices.length;i+=3)target.get(parents[indices[i]])!.push(indices[i],indices[i+1],indices[i+2]);
  for(const [key,index] of batches){
    let part=glyph.parts.get(key);
    if(!part){part=new T.Group();part.name=key;glyph.parts.set(key,part);}
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',position);shape.setAttribute('normal',g.getAttribute('normal'));
    shape.setIndex(index);shape.boundingSphere=g.boundingSphere;
    part.add(new T.Mesh(shape,source.material));
  }
}

// These two sets have direct lights but no environment map. The softbox
// reflections keep the alloy, copper and enamel distinct in the dark hall.
function finish(m:T.MeshStandardMaterial){
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float strip = 1. - smoothstep(.015,.13,abs(ray.x + .24*ray.y - .37));
      float card = 1. - smoothstep(.05,.22,abs(abs(ray.y + .28*ray.x) - .53));
      float fill = .27 + .19*ray.y + strip*.73 + card*.54;
      // Compensate the long throw on the second gate as the camera clears the first.
      float throwFill = smoothstep(6.,15.,length(vViewPosition));
      outgoingLight += diffuseColor.rgb * (.14 + .77*throwFill) * (.38+.62*abs(normal.z));
      outgoingLight += (diffuseColor.rgb*(.33+metalnessFactor*.68)+vec3(.035,.05,.06))*fill;
      #include <opaque_fragment>`);
  };
}

export async function loadStudioType(){
  const url=new URL('../../assets/models/rf-s03-studio.glb',import.meta.url).href;
  const {scene}=await new GLTFLoader().loadAsync(url);
  for(const word of ['RAINBOW','FACTORY'] as const){
    for(const letter of scene.getObjectByName(word)!.children){
      const die:Glyph={name:letter.name,origin:letter.position.clone(),parts:new Map()};
      const finishes=new Map<string,T.MeshStandardMaterial>();
      letter.traverse(mesh=>{
        if(!(mesh instanceof T.Mesh))return;
        finish(mesh.material);
        if(die.name==='F05_O')finishes.set(mesh.material.name,mesh.material);
        else partition(die,mesh);
      });
      if(die.name==='F05_O')die.parts=octagonalDie(finishes);
      dies[word].push(die);
    }
  }
}
