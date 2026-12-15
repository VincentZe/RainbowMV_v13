import * as T from 'three';
import type { Ctx } from '../draw';
import type { Rail } from './ribbon';
import { W,H,smooth } from '../util';

export const finalFlash=186.337;
// Displacement along and across the beam in pixels, and roll in radians.
const accents=[
  {at:179.217,along:38,across:-35,roll:-.019,force:.91},
  {at:179.999,along:-59,across:34,roll:-.024,force:1.33},
  {at:180.753,along:49,across:27,roll:-.023,force:1},
  {at:183.072,along:-47,across:-31,roll:.022,force:1},
  {at:185.187,along:56,across:-26,roll:.025,force:1},
  {at:finalFlash,along:-52,across:29,roll:-.023,force:1},
];

// One red exposure per accent. A short negative hits first, then the
// registration slips along the rail and settles on a black key plate.
export function impactFrames(){
  const image=new T.Texture();
  image.generateMipmaps=false;image.minFilter=image.magFilter=T.NearestFilter;
  const scene=new T.Scene(),eye=new T.OrthographicCamera(-W/2,W/2,H/2,-H/2,0,2);
  const uniforms={image:{value:image},axis:{value:new T.Vector2()},centre:{value:new T.Vector2()},
    phase:{value:0},variant:{value:0},force:{value:0}};
  const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform sampler2D image;uniform vec2 axis,centre;
      uniform float phase,variant,force;
      float hash(float i){return fract(sin(i*119.67+variant*31.71)*12651.293);}
      void main(){
        vec3 ink=vec3(.013,.006,.021),paper=vec3(1.,.982,.921),red=vec3(1.,.012,.055);
        vec2 px=vec2(1920.,1080.),n=vec2(-axis.y,axis.x);
        vec2 d=v*px-centre;
        float x=dot(d,axis),y=dot(d,n),jolt=force*exp(-phase*3.6);
        float split=hash(floor(y/29.));
        float tear=(split-.5)*step(.82,split)*174.+(hash(floor(y*.43))-.5)*14.;
        vec2 uv=v-(axis*tear+n*(.018*x-6.))*jolt/px;
        vec3 c=texture2D(image,uv).rgb;
        float lum=dot(c,vec3(.28,.53,.19));
        float hot=step(.31,max(max(c.r,c.g),c.b));
        float solid=step(.69,min(min(c.r,c.g),c.b));
        float echo=0.;
        for(int i=1;i<=5;i++){
          vec2 q=uv-axis*(7.+88.*jolt)*float(i)*.2/px;
          echo=max(echo,step(.58,texture2D(image,q).g));
        }
        float slope=y/max(52.,abs(x));
        float radial=hash(floor(slope*237.));
        float slashes=step(.966,radial)*smoothstep(140.,680.,abs(x))*step(phase,.69);
        float core=1.-step(4.+jolt*18.,abs(y+.012*x));
        vec3 print;
        if(phase<.375){
          print=mix(red,ink,max(hot,echo));
          print=mix(print,paper,max(solid,step(.77,lum)));
        }else{
          print=mix(ink,red,max(hot,echo));
          print=mix(print,paper,solid);
          if(mod(variant,2.)>.5)print=mix(mix(ink,paper,max(hot,echo)),red,solid);
        }
        print=mix(print,paper,max(core,slashes));
        gl_FragColor=vec4(print,1.);
      }`});
  const print=new T.Mesh(new T.PlaneGeometry(W,H),material);
  print.position.z=-1;scene.add(print);
  // Hold the red negative for three 60 Hz frames. Leave the last cut
  // pinned to the incoming star so the following tracking shot is intact.
  const start=(at:number)=>at-(at===finalFlash?.026:.006);
  const end=(at:number)=>at===finalFlash?186.44:at+.128;
  return (c:Ctx,gl:T.WebGLRenderer,r:Rail)=>{
    const index=accents.findIndex(({at})=>r.t>=start(at)&&r.t<end(at));
    if(index<0)return;
    const {at,along,across,roll,force}=accents[index],angle=Math.atan(r.slope(W/2,-1,0))-r.roll;
    const y=r.section(W/2).y-H/2;
    uniforms.centre.value.set(W/2+y*Math.sin(r.roll),H/2-y*Math.cos(r.roll));
    uniforms.axis.value.set(Math.cos(angle),-Math.sin(angle));
    uniforms.phase.value=(r.t-start(at))/(end(at)-start(at));
    uniforms.variant.value=index;uniforms.force.value=force;

    // Move the complete print, including its white key line. The first
    // reversal lands on the plate change. Shorten the last ring-down to
    // meet the incoming star with zero displacement and zero velocity.
    const u=Math.max(0,(r.t-at)/(end(at)-at));
    const strength=force*smooth((r.t-start(at))/(at-start(at)))*Math.exp(-2.05*u)*(1-smooth((u-.65)/.35));
    const wave=9.4*u,axis=uniforms.axis.value;
    const dx=along*Math.cos(wave)*strength,dy=across*Math.cos(wave*1.08-.32)*strength;
    print.position.x=axis.x*dx-axis.y*dy;
    print.position.y=axis.y*dx+axis.x*dy;
    print.rotation.z=roll*strength*Math.cos(wave-.49);
    print.scale.setScalar(1+.14*strength);

    image.image=c.canvas;image.needsUpdate=true;
    gl.render(scene,eye);c.drawImage(gl.domElement,0,0);
  };
}
