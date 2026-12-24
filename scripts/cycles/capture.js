// Run the MV edit itself so door, paper and iris reveals use the actual cameras.
import * as T from 'three';

function bytes(array) {
  const u=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
  let raw='';
  for(let i=0;i<u.length;i+=16384)raw+=String.fromCharCode(...u.subarray(i,i+16384));
  return btoa(raw);
}
function attr(a){
  if(!a)return;
  if(a.isInterleavedBufferAttribute||a.normalized){
    const flat=new Float32Array(a.count*a.itemSize);
    for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)flat[i*a.itemSize+j]=a.getComponent(i,j);
    return bytes(flat);
  }
  return bytes(a.array instanceof Float32Array?a.array:Float32Array.from(a.array));
}
// Keep the last sample before each movement. Otherwise a long hold will
// become a slow drift when Blender linearly interpolates the keys.
const last=new WeakMap();
function push(track,frame,value,step=false){
  const key=typeof value==='string'?value:JSON.stringify(value);
  const entry=track.at(-1);
  if(entry && key===last.get(track)){entry.end=frame;return}
  if(entry&&!step&&entry.end>entry.start)track.push({start:entry.end,end:entry.end,value:entry.value});
  track.push({start:frame,end:frame,value});
  last.set(track,key);
}

export function sample(cut){
  const {id:shot,source,first,count}=cut;
  const data={shot,fps:30,start:first/30,first,count,frames:[],objects:{},materials:{},geometry:{},textures:{}};
  const sources=new WeakMap(),seen=new Set(),geomV=new Map(),instV=new Map(),texV=new Map(),rippleV=new Map();
  const add=T.Object3D.prototype.add;
  T.Object3D.prototype.add=function(...objects){
    const src=(new Error().stack||'').split('\n').slice(2).map(s=>s.match(/\/src\/([^? :]+)(?:\?[^:]+)?:([0-9]+)/)).find(Boolean);
    if(src)for(const o of objects)if(o&&!sources.has(o))sources.set(o,src.slice(1).join(':'));
    return add.apply(this,objects);
  };
  function texture(map){
    if(!map?.image?.width||map.isRenderTargetTexture||map.isDepthTexture||map.isDataTexture)return;
    if(!data.textures[map.id]){
      const c=document.createElement('canvas');
      c.width=map.image.width;c.height=map.image.height;
      c.getContext('2d').drawImage(map.image,0,0);
      data.textures[map.id]={png:c.toDataURL('image/png').split(',')[1],wrap:[map.wrapS,map.wrapT],flipY:map.flipY,
        resolution:[c.width,c.height]};
      texV.set(map.id,map.version);
    }else if(texV.get(map.id)!==map.version)data.textures[map.id].animated=true;
    return map.id;
  }
  function uniform(v){
    if(v?.isTexture)return texture(v);
    if(Array.isArray(v))return v.map(uniform);
    if(v?.toArray)return v.toArray();
    return typeof v==='object'?null:v;
  }
  function material(m,f){
    let row=data.materials[m.id];
    if(!row){
      row=data.materials[m.id]={name:m.name,type:m.type,side:m.side,transparent:m.transparent,opacity:m.opacity,
        alphaTest:m.alphaTest,depthTest:m.depthTest,depthWrite:m.depthWrite,vertexColors:m.vertexColors,
        map:texture(m.map??Object.values(m.uniforms??{}).find(u=>u.value?.isTexture)?.value),
        specular:m.specular?.toArray(),shininess:m.shininess,metalness:m.metalness,roughness:m.roughness,
        blending:m.blending,size:m.size,track:[]};
    }
    if(row.frame===f)return;
    row.frame=f;
    push(row.track,f,{color:m.color?.toArray(),emissive:m.emissive?.toArray(),emissiveIntensity:m.emissiveIntensity,
      opacity:m.opacity,map:texture(m.map),uv:m.map&&[...m.map.repeat,...m.map.offset],
      uniforms:m.uniforms&&Object.fromEntries(Object.entries(m.uniforms)
        .map(([k,u])=>[k,uniform(u.value)]))});
  }
  function geometry(g,f){
    const {position,normal,uv,color}=g.attributes;
    const row=data.geometry[g.id]??={type:g.type,parameters:{widthSegments:g.parameters?.widthSegments,heightSegments:g.parameters?.heightSegments},
      index:g.index&&bytes(Uint32Array.from(g.index.array)),normal:attr(normal),uv:attr(uv),color:attr(color),
      colorSize:color?.itemSize,groups:g.groups,positions:[],ranges:[]};
    const v=position.version??position.data?.version;
    // The shader repeats the four wave components at each point around
    // the same section. Store just one of these identical samples.
    const ripple=g.getAttribute('ripple');
    if(ripple){
      if(!row.wave)row.wave=[];
      if(rippleV.get(g.id)!==ripple.version){
        const compact=new Float32Array(ripple.count/11*4);
        for(let i=0;i<compact.length;i+=4)compact.set(ripple.array.subarray(i*11,i*11+4),i);
        push(row.wave,f,bytes(compact));
        rippleV.set(g.id,ripple.version);
      }else row.wave.at(-1).end=f;
    }
    if(!geomV.has(g.id)||geomV.get(g.id)!==v){
      geomV.set(g.id,v);push(row.positions,f,attr(position));
    }else row.positions.at(-1).end=f;
    if(isFinite(g.drawRange.count))push(row.ranges,f,[g.drawRange.start,g.drawRange.count]);
  }
  function object(o,f,root){
    if(o.isInstancedMesh&&o.count===0)return;
    seen.add(o.id);
    let row=data.objects[o.id];
    if(!row){
      row=data.objects[o.id]={id:o.id,type:o.type,source:sources.get(o)||'',name:o.name,
        parent:o===root||o.parent===root&&root.isScene?null:o.parent?.id,transform:[],visible:[]};
      if(o.geometry){
        row.geometry=o.geometry.id;row.materials=[].concat(o.material).map(m=>m.id);
      }
      if(o.isInstancedMesh)row.instances={count:o.count,track:[]};
      if(o.isLight)row.light=[];
    }
    push(row.visible,f,true,true);
    let tr=o;
    if(!o.matrixAutoUpdate){
      tr=new T.Object3D();
      o.matrix.decompose(tr.position,tr.quaternion,tr.scale);
    }
    push(row.transform,f,[...tr.position,...tr.quaternion,...tr.scale]);
    if(o.geometry){
      geometry(o.geometry,f);
      for(const m of [].concat(o.material))material(m,f);
    }
    if(o.isLight)push(row.light,f,{color:o.color.toArray(),intensity:o.intensity,distance:o.distance});
    if(row.instances){
      const v=[o.count,o.instanceMatrix.version,o.instanceColor?.version].join('/');
      if(instV.get(o.id)!==v){
        instV.set(o.id,v);
        push(row.instances.track,f,{count:o.count,matrices:bytes(o.instanceMatrix.array.subarray(0,16*o.count)),
          colors:o.instanceColor&&bytes(o.instanceColor.array.subarray(0,3*o.count))});
      }else row.instances.track.at(-1).end=f;
    }
  }
  let intercepted;
  window.recordPass=(file,obj,world,camera)=>{
    camera.updateMatrixWorld();
    if(file===source && camera.isPerspectiveCamera && (obj==='world'||obj.startsWith('t>=transfer'))){
      intercepted={world,camera};
    }
  };
  try{
    const c=document.querySelector('#c');c.width=16;c.height=9;
    for(let f=1;f<=count;f++){
      const time=(first+f-1)/30;
      intercepted=null;
      window.__mv.draw(time);
      if(!intercepted)throw Error('Missing '+shot+' camera at '+time);
      const {world,camera}=intercepted;
      data.background??=world.background?.toArray?.()??[.004,.008,.018];
      data.fog??={density:world.fog?.density??0,color:world.fog?.color.toArray()??data.background};
      data.frames.push({frame:f,time,fov:camera.getEffectiveFOV(),clip:[camera.near,camera.far],
        position:camera.position.toArray(),quaternion:camera.quaternion.toArray()});
      seen.clear();
      world.traverseVisible(o=>{if(o!==world||!world.isScene)object(o,f,world)});
      for(const row of Object.values(data.objects))if(!seen.has(row.id))push(row.visible,f,false,true);
    }
  }finally{T.Object3D.prototype.add=add}
  const parts=['{'];
  // Serialize per entry. A moving instanced set can exceed V8's string limit.
  const summary={};
  for(const [k,v] of Object.entries(data)){
    if(parts.length>1)parts.push(',');
    parts.push('"'+k+'":');
    if(!['materials','objects','geometry','textures'].includes(k)){parts.push(JSON.stringify(v));continue}
    parts.push('{');let size=0,items=0;
    for(const [id,val] of Object.entries(v)){
      if(items++)parts.push(',');
      const str=JSON.stringify(val);
      parts.push('"'+id+'":',str);size+=str.length;
    }
    summary[k]=[items,+(size/1048576).toFixed(2)];parts.push('}');
  }
  parts.push('}');
  window.captured=new Blob(parts);
  return {summary,size:window.captured.size};
}
export async function chunk(offset){
  return bytes(new Uint8Array(await window.captured.slice(offset,offset+3145728).arrayBuffer()));
}
