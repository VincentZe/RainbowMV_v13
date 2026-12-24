import * as T from 'three';
import { clamp, hash2, smooth } from '../util';

// The same speck is projected at both shutter times. A camera-centred cell
// wraps only outside its fade radius. No playback state or path markers.
export function starfield(world:T.Scene) {
  const fade={value:0},velocity={value:0},lastVP={value:new T.Matrix4()};
  const black=new T.Color('#030406'),night=new T.Color('#060a18');
  const background=world.background=black.clone();
  const count=24300, seeds=new Float32Array(count*4);
  for(let i=0;i<count;i++) {
    seeds[i*4]=hash2(i,813);seeds[i*4+1]=hash2(i,214);seeds[i*4+2]=hash2(i,175);
    seeds[i*4+3]=hash2(i,348);
  }
  const geo=new T.InstancedBufferGeometry();
  geo.setIndex([0,1,2,2,1,3]);
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
  geo.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));geo.instanceCount=count;
  const material=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{fade,velocity,lastVP},
    vertexShader:`
      uniform mat4 lastVP;
      uniform float fade,velocity;
      attribute vec4 seed;
      varying vec2 pix;
      varying float trail,core,glint;
      varying vec4 tint;
      void main(){
        gl_Position=vec4(2.,2.,2.,1.);
        float layer=float(gl_InstanceID)/${count}.;
        float nearDust=step(.88,layer),farDust=1.-step(.64,layer);
        float span=mix(92.,26.,nearDust)+farDust*512.;
        vec3 offset=(fract(seed.xyz-cameraPosition/span+.5)-.5)*span;
        float range=length(offset)/span;
        if(range>=.49 || range<.025 || fade<.001)return;
        vec3 world=cameraPosition+offset;
        vec4 now=projectionMatrix*viewMatrix*vec4(world,1.);
        vec4 prev=lastVP*vec4(world,1.);
        if(now.w<.4 || prev.w<.4 || any(greaterThan(abs(now.xy),vec2(now.w*1.65))))return;
        vec2 res=vec2(960.,540.);
        vec2 motion=(now.xy/now.w-prev.xy/prev.w)*res;
        float speed=length(motion);
        float power=pow(seed.w,5.);
        float activeDust=smoothstep(.05,.86,velocity+.29*smoothstep(18.,160.,speed));
        float alpha=(1.-smoothstep(.36,.49,range))*smoothstep(.025,.087,range)*fade;
        alpha*=mix(.29,1.18,power)*mix(.72,1.,nearDust);
        alpha*=mix(.38+.8*activeDust,1.1,farDust);
        if(alpha<.01)return;
        vec2 dir=speed>.001?motion/speed:vec2(1.,0.);
        float stretch=mix(.46,1.57,nearDust)*(1.-.84*farDust)*(.32+power*1.18);
        trail=min(speed*stretch,440.);
        core=(.73+power*1.72)*(.71+.34*nearDust-.10*farDust)*(.74+.099/max(.06,range));
        glint=smoothstep(.72,1.,power)*(1.-smoothstep(2.,42.,trail));
        float pad=core*(3.+glint*7.)+1.;
        pix=position.xy*vec2(trail*.5+pad,pad)-vec2(trail*.5,0.);
        vec2 screen=now.xy/now.w+(dir*pix.x+vec2(-dir.y,dir.x)*pix.y)/res;
        gl_Position=vec4(screen,min(.99995,now.z/now.w),1.);
        vec3 col=mix(vec3(.35,.61,1.),vec3(.95,.86,1.),seed.z);
        if(seed.x<.16)col=vec3(1.,.74,.41);
        if(seed.y>.9)col=vec3(.34,1.,.99);
        tint=vec4(col,alpha);
      }`,
    fragmentShader:`
      varying vec2 pix;
      varying float trail,core,glint;
      varying vec4 tint;
      void main(){
        float life=clamp(1.+pix.x/max(1.,trail),0.,1.);
        vec2 p=vec2(pix.x-clamp(pix.x,-trail,0.),pix.y)/core;
        float r=length(p);
        float light=(1.-smoothstep(.04,1.+.41/core,r))+.23*exp(-r*1.04);
        light*=mix(.06,1.,life)*(1.-.48*smoothstep(20.,170.,trail));
        vec2 q=abs(pix)/core;
        light+=glint*(exp(-min(q.x,q.y)*3.-max(q.x,q.y)*.37)*1.8+.14*exp(-length(q)*.37));
        gl_FragColor=vec4(tint.rgb,light*tint.a);
      }`});
  const dust=new T.Mesh(geo,material);dust.frustumCulled=false;dust.renderOrder=-2;world.add(dust);
  return (cam:T.PerspectiveCamera,prev:T.PerspectiveCamera,shutter:number,t:number)=>{
    fade.value=smooth((t-.77)/.8);
    background.lerpColors(black,night,fade.value);
    velocity.value=clamp((cam.position.distanceTo(prev.position)/shutter-4)/49);
    lastVP.value.multiplyMatrices(prev.projectionMatrix,prev.matrixWorldInverse);
  };
}
