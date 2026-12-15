import * as T from 'three';
import type { Ctx } from '../draw';
import type { Rail } from './ribbon';
import { W,H } from '../util';

// Snare, kick, kick, then the double accent. Times from audio.json. A short
// hold at each transient survives both 30 fps sampling and arbitrary seeks.
const accents=[179.217,183.072,185.187,186.099];

// Colour-separate the complete frame, including the spray over the type.
// Keep the dark field dark. The displaced red plate follows the beam.
export function impactFrames(){
  const image=new T.Texture();
  image.generateMipmaps=false;image.minFilter=image.magFilter=T.NearestFilter;
  const scene=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const uniforms={image:{value:image},offset:{value:new T.Vector2()},reverse:{value:0}};
  const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;uniform sampler2D image;uniform vec2 offset;uniform float reverse;
      void main(){
        vec3 ink=vec3(.013,.008,.022),paper=vec3(1.,.986,.948),red=vec3(.985,.028,.088);
        vec3 c=texture2D(image,v).rgb;
        float white=min(min(c.r,c.g),c.b),hi=max(max(c.r,c.g),c.b);
        float light=dot(c,vec3(.28,.53,.19));
        vec3 trail=texture2D(image,v-offset).rgb;
        float ghost=smoothstep(.51,.63,dot(trail,vec3(.28,.53,.19)));
        float bright=smoothstep(.73,.79,white);
        float hot=max(smoothstep(.28,.35,hi),ghost);
        float core=smoothstep(.76,.86,light)*smoothstep(.18,.37,hi-white);
        vec3 body=mix(red,paper,reverse);
        vec3 print=mix(ink,body,hot);
        print=mix(print,mix(paper,red,reverse),max(core,bright));
        gl_FragColor=vec4(print,1.);
      }`});
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
  return (c:Ctx,gl:T.WebGLRenderer,r:Rail)=>{
    const index=accents.findIndex(at=>r.t>=at-.008&&r.t<at+.054);
    if(index<0)return;
    const angle=Math.atan(r.slope(W/2,-1,0))-r.roll;
    const shift=33-(r.t-accents[index])*415;
    uniforms.offset.value.set(Math.cos(angle)*shift/W,-Math.sin(angle)*shift/H);
    uniforms.reverse.value=index%2;
    image.image=c.canvas;image.needsUpdate=true;
    gl.render(scene,eye);c.drawImage(gl.domElement,0,0);
  };
}
