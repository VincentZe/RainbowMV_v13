import * as T from 'three';
import { ramp, silk } from './design';
import type { Rails } from './discharge';

// A single swept section per string keeps the light continuous through
// the twist. Run the highlights in material coordinates, including below.
export function buildTapes(world:T.Scene){
  const section=[[-1,.82,0],[-.7,1,.09],[.7,1,.91],[1,.82,1],[1,-.82,2],[.7,-1,2.09],
    [-.7,-1,2.91],[-1,-.82,3],[-1,.82,4]];
  const stride=section.length;
  const up=new T.Vector3(0,1,0),front=new T.Vector3(),top=new T.Vector3(),v=new T.Vector3();
  const lanes=silk.map((color,i)=>{
    const n=i===5?360:208,geo=new T.BufferGeometry(),count=(n+1)*stride,idx=[];
    const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
    const profile=new T.BufferAttribute(new Float32Array(count*2),2);
    for(let j=0;j<=n;j++)for(let k=0;k<stride;k++){
      const a=j*stride+k;profile.setXY(a,40*j/n-40,section[k][2]);
      if(j<n&&k<stride-1)idx.push(a,a+stride,a+1,a+1,a+stride,a+stride+1);
    }
    geo.setIndex(idx);geo.setAttribute('position',pos);geo.setAttribute('uv',profile);
    const u={ink:{value:new T.Color(color)},packet:{value:-50},phase:{value:0},gain:{value:1},density:{value:0}};
    const strip=new T.Mesh(geo,new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,
      vertexShader:`varying vec2 st;varying float depth;
        void main(){st=uv;vec4 p=modelViewMatrix*vec4(position,1.);depth=-p.z;gl_Position=projectionMatrix*p;}`,
      fragmentShader:`uniform vec3 ink;uniform float packet,phase,gain,density;
        varying vec2 st;varying float depth;
        void main(){
          float x=st.x,band=floor(st.y),v=fract(st.y);
          float f=fract(v*5.),w=fwidth(v)*5.;
          float filament=(1.-smoothstep(.015,.05+w,abs(f-.5)))*(1.-smoothstep(.12,1.,w));
          float flow=fract(x*.199-phase*(1.+.08*band)+floor(v*5.)*.423);
          float dash=smoothstep(.61,.98,flow)*(1.-smoothstep(.98,1.,flow));
          float glint=pow(abs(v*2.-1.),12.);
          float flash=smoothstep(-2.4,0.,x-packet)*(1.-smoothstep(0.,.13,x-packet));
          float lum=(band<1.?1.:band<2.?.91:band<3.?.46:.68);
          vec3 col=ink*(lum*(.79+.23*sin(v*3.14159))+.56*flash+.45*glint);
          col+=gain*(.62*flash*flash+(.043+.54*dash)*filament+.115*glint);
          float d=density*depth;
          gl_FragColor=vec4(mix(vec3(.0056,.017,.036),col,exp(-d*d)),1.);
          #include <colorspace_fragment>
        }`}));
    strip.frustumCulled=false;world.add(strip);
    return {pos,u,n};
  });
  return (rails:Rails,t:number,distance:number,density:number)=>{
    for(const {sample,at,packet,i,loose,accent,ink} of rails){
      const {pos,u,n}=lanes[i];
      u.ink.value.set(ink);u.gain.value=Math.min(1,1.55*Math.max(...u.ink.value.toArray()));
      u.phase.value=distance*.29+t*.52+i*.133;u.packet.value=t>at?packet:-50;u.density.value=density;
      let p=sample(-40),prev=p;
      for(let j=0;j<=n;j++){
        const next=sample(40*(j+1)/n-40);
        v.subVectors(next,prev).normalize();front.crossVectors(v,up).normalize();top.crossVectors(front,v);
        const surge=t>at?ramp(-2.4,0,p.x-packet)*(1-ramp(0,.19,p.x-packet)):0;
        const h=.073+.067*loose+.02*accent+.059*surge;
        for(let k=0;k<stride;k++){
          const [y,z]=section[k];
          v.copy(p).addScaledVector(front,z*.174).addScaledVector(top,y*h);
          pos.setXYZ(j*stride+k,v.x,v.y,v.z);
        }
        prev=p;p=next;
      }
      pos.needsUpdate=true;
    }
  };
}
