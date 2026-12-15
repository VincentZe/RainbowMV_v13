import * as T from 'three';
import { front, intensity, spans } from './path';

// The mirror train is a row of finite strip lights. Find the closest
// point of each lit segment to the reflection ray, then evaluate a soft
// specular lobe. A segment cannot appear in metal before it has fired.
export function reflections(world:T.Scene){
  const coating={value:0},lamp=spans.map(({start})=>start),lit=spans.map(()=>new T.Vector3());
  const count=spans.length;
  const materials=new Map<boolean,T.MeshPhongMaterial>();
  world.traverse(obj=>{
    if(!(obj instanceof T.Mesh)||!(obj.material instanceof T.MeshPhongMaterial))return;
    const vertexColors=obj.material.vertexColors;
    if(!materials.has(vertexColors)){
      const mat=obj.material.clone() as T.MeshPhongMaterial;
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,{coating,lamp:{value:lamp},lit:{value:lit}});
        shader.fragmentShader=`uniform vec3 lamp[${count}],lit[${count}];uniform float coating;\n`+
          shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 eye=normalize(vViewPosition);
          vec3 dir=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          vec3 norm=inverseTransformDirection(normal,viewMatrix);
          vec3 pos=cameraPosition-vViewPosition*mat3(viewMatrix);
          float edge=pow(1.-abs(dot(normal,eye)),3.);
          vec3 finish=sqrt(diffuseColor.rgb)+.057+edge*.38;
          float strip=abs(dir.y+.25*dir.x-.22*dir.z);
          float roof=.54*smoothstep(.51,.66,strip)*(1.-smoothstep(.66,.7,strip))
            +.84*(1.-smoothstep(.002,.035,abs(dot(dir,vec3(.41,.32,.85))-.29)))
            +.67*(1.-smoothstep(.003,.023,abs(dir.y+.19*dir.x-.21)));
          vec3 spill=vec3(0.);
          for(int i=0;i<${count};i++){
            vec3 ab=lit[i],q=lamp[i]-pos;
            float len2=dot(ab,ab);
            if(len2<.0001)continue;
            vec3 off=ab-dot(dir,ab)*dir;
            float u=clamp(-dot(q,off)/max(.0001,dot(off,off)),0.,1.);
            vec3 v=q+u*ab;
            float d2=dot(v,v),size=.23+.0025*d2;
            float along=max(dot(v,dir),0.);
            float miss=max(0.,d2-along*along)/size;
            float spec=10.*exp(-miss*1.88)+.46/(1.+miss*.24);
            float face=max(0.,dot(norm,v)*inversesqrt(d2+.0001));
            vec3 hue=mix(vec3(.44,.18,1.),vec3(1.,.22,.63),smoothstep(-.4,.4,dir.y));
            spill+=(hue*(spec+.058*face)+vec3(1.4,.97,2.3)*exp(-miss*3.))
              *smoothstep(0.,.11,len2)/(1.+.036*d2);
          }
          outgoingLight=outgoingLight*mix(.68,.115,coating)+finish*(vec3(.87,.88,1.)*roof*mix(.73,.87,coating)
            +spill*(1.15+2.4*coating));
          #include <opaque_fragment>`);
      };
      materials.set(vertexColors,mat);
    }
    obj.material=materials.get(vertexColors)!;
  });
  return (t:number,inside:boolean)=>{
    coating.value=Number(inside);
    spans.forEach(({axis,length},i)=>lit[i].copy(axis).multiplyScalar(length*front(t,i)*intensity(t)));
  };
}
