import * as T from 'three';
import type { rhythm } from '../rhythm';
import { beamShader, vertexShader, volume } from '../effects/spectralBeam';
import { ramp, silk } from '../sugar/design';
import { H, W } from '../util';
import { mouthRadius, tankAxis, tankHeight, tankRadius } from './layout';
import { releases } from './hatch';
import launch from './launch.json';

import { convergence, tankPulse } from './launch';

const voxels=256*48*48;
let density:Uint8Array;
export async function loadRimSmoke(){
  const src=await fetch(new URL('./rim-density.bin',import.meta.url));
  if(!src.ok||!src.body)throw Error('Reactor smoke cache unavailable');
  const stream=src.body.pipeThrough(new DecompressionStream('gzip'));
  density=new Uint8Array(await new Response(stream).arrayBuffer());
  if(density.length!==67*voxels)throw Error('Incomplete reactor smoke cache');
}

function field(){
  const map=new T.Data3DTexture(null,256,48,48);
  map.format=T.RedFormat;
  map.wrapS=T.RepeatWrapping;
  map.minFilter=map.magFilter=T.LinearFilter;
  return map;
}

// A stationary grain field in the rotating fluid frame, for the small
// folds that would be lost at the resolution of the transport grid.
function eddies(){
  const data=new Uint8Array(32**3*4);
  let seed=2783;
  for(let i=0;i<data.length;i++){
    seed=Math.imul(1664525,seed)+1013904223|0;
    data[i]=seed>>>24;
  }
  const map=new T.Data3DTexture(data,32,32,32);
  map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping;
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

const smokeShader=`${volume}
  uniform highp sampler3D early,late,eddies;
  uniform float phase,spin,height,rim,bore,release[6];
  uniform vec3 dye[6];
  const float tau=6.283185307;
  float densityAt(vec3 uv){
    return mix(texture(early,uv).r,texture(late,uv).r,phase);
  }
  float shutter(float a){
    float s=mod(a*6.,6.);
    int i=int(floor(s));
    return mix(release[i],release[(i+1)%6],smoothstep(.38,.62,fract(s)));
  }
  vec3 spectrum(float a){
    float k=mod(a*12.-.5,6.);
    int i=int(floor(k));
    return mix(dye[i],dye[(i+1)%6],smoothstep(.12,.88,fract(k)));
  }
  void main(){
    float limit=wall();
    float begin=max(0.,(height+4.4-cameraPosition.y)/ray.y);
    float end=min(limit,(-3.5-cameraPosition.y)/ray.y);
    if(ray.y>=-.001||end<=begin)discard;
    vec3 start=cameraPosition+ray*begin;
    float stepSize=max(.068,(end-begin)/74.);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 rgb=vec3(0.);
    float trans=1.;
    for(int j=0;j<74;j++){
      float d=(float(j)+jitter)*stepSize;
      if(d>end-begin||trans<.012)break;
      vec3 p=start+d*ray;
      float r=length(p.xz),inner=(.46+5.59*bore)*1.77666667;
      if(r>rim+1.8||r<inner*.84)continue;
      float x=(rim-r)/max(.8,rim-inner),v=clamp(x,0.,1.);
      float h=p.y-height+(8.63-7.72*bore)*(1.-pow(1.-v,.42));
      if(h<-.25||h>3.7)continue;
      float a=atan(p.x,p.z)/tau;
      float gate=shutter(a);
      if(gate<.002)continue;
      float birth=clock-v*(1.53-.23*v);
      float u=a+spin+.685*pow(v,1.52);
      float angle=u*tau;
      float lift=(1.05+.39*sin(7.*angle+birth*1.62)+.26*sin(13.*angle-birth))*(1.-.41*v);
      // Use integral repeats around the seam. Different frequencies in
      // each coordinate break up the three repeats of the simulation.
      vec3 q=vec3(sin(angle)*7.,cos(angle)*7.,h*1.44-birth*4.);
      vec3 curl=texture(eddies,q*.073).xyz-.5;
      curl+=.49*(texture(eddies,q*.186+.11*curl).xyz-.5);
      curl+=.29*(texture(eddies,q*.49+.19*curl).xyz-.5);
      curl+=.12*(texture(eddies,q*1.14+.27*curl).xyz-.5);
      float strand=smoothstep(.55,.93,.5+.5*cos(7.*angle+.63*sin(3.*angle+birth*3.)+1.25*curl.x));
      float axisH=(.9+.25*cos(5.*angle+birth*4.))*lift;
      vec3 uv=vec3(u*3.+.03*cos(4.*angle)+.008*h,.5+(h-axisH)/(3.2*lift),.16+.65*x);
      uv+=curl*vec3(.025,.18,.12);
      float rho=densityAt(uv);
      if(rho<.008)continue;
      float fringe=smoothstep(.3,1.5,h);
      float pulse=.60+.40*cos(8.3*birth+3.*angle);
      float taper=mix(.92,(.005+2.74*strand)*pulse,smoothstep(.015,.32,v));
      float open=gate*smoothstep(-.22,.09,h)*smoothstep(135.35,135.98,birth)*taper;
      open*=smoothstep(-.16,.02,x)*(1.-smoothstep(.76,1.03,x));
      float scatter=densityAt(uv+vec3(.002,.056,.063));
      float highlight=clamp(.24+2.24*(rho-scatter)+.21*fringe+.26*curl.z,0.,1.);
      float shine=.52+.24*sin(5.*angle+clock)+.21*cos(8.*angle-.7*clock);
      vec3 hue=spectrum(u+.012*sin(5.*a*tau+clock*2.+4.)+.017*curl.x+.009*h);
      vec3 light=pow(hue,vec3(1.28))*(.095+1.12*highlight+.35*shine);
      light+=vec3(.99,.91,.84)*pow(highlight,4.)*(.15+.5*shine);
      float opacity=1.-exp(-stepSize*rho*open*power*(1.58+2.14*fringe));
      rgb+=trans*opacity*light*(1.+hit*.13);
      trans*=1.-opacity;
    }
    gl_FragColor=vec4(rgb,1.-trans);
  }`;

// Additive emission about the common focus. The distance to the closest
// point on the *visible* ray keeps the flare behind the moving latches.
const focusShader=`${volume}
  uniform vec3 focus;
  void main(){
    float stop=wall();
    vec3 toFocus=focus-cameraPosition;
    float at=dot(toFocus,ray);
    vec3 delta=ray*clamp(at,0.,stop)-toFocus;
    float r2=dot(delta,delta);
    if(r2>4.)discard;
    float core=exp(-r2*28.);
    float inner=exp(-r2*4.2);
    float veil=exp(-r2*1.25);
    vec3 tint=.5+.5*cos(vec3(0.,-2.094,2.094)+atan(delta.x,delta.z+.00001));
    vec3 glow=vec3(1.,.98,.91)*core*1.65
      +vec3(.69,.89,1.)*inner*.49
      +mix(vec3(.54,.69,1.),tint,.54)*veil*.21;
    gl_FragColor=vec4(power*glow,0.);
  }`;

// Both passes read the actual first opaque surface, including each
// sliding shutter. The same depth test works over a Cycles plate.
export function reactorEnergy(cam:T.PerspectiveCamera){
  const plate=new T.WebGLRenderTarget(W,H,{depthTexture:new T.DepthTexture(W,H),
    colorSpace:T.SRGBColorSpace,samples:4});
  const fx=new T.Scene(),box=new T.BoxGeometry();
  const common={hardwareDepth:{value:plate.depthTexture},size:{value:new T.Vector2(W,H)},
    clip:{value:new T.Vector2(cam.near,cam.far)},clock:{value:0},hit:{value:0},
    dye:{value:silk.map(c=>new T.Color(c).convertLinearToSRGB())}};
  const blend={transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,
    blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,side:T.BackSide,vertexShader} as const;
  const back=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms:{source:{value:plate.texture}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 v;uniform sampler2D source;void main(){gl_FragColor=sRGBTransferOETF(texture2D(source,v));}'}));
  back.frustumCulled=false;fx.add(back);

  function feed(origin:T.Vector3,to:T.Vector3,side:T.Vector3,id:number){
    const span=origin.distanceTo(to),axis=to.clone().sub(origin).normalize();
    const normal=new T.Vector3().crossVectors(axis,side);
    const dye=id<6?{value:Array(6).fill(common.dye.value[id])}:common.dye;
    const u={...common,dye,origin:{value:origin},axis:{value:axis},side:{value:side},normalAxis:{value:normal},
      cut:{value:new T.Vector2()},span:{value:span},reach:{value:0},spacing:{value:0},
      power:{value:0},heat:{value:0},curve:{value:0},travel:{value:id*1.79}};
    const mesh=new T.Mesh(box,new T.ShaderMaterial({...blend,uniforms:u,fragmentShader:beamShader,
      defines:{RF_INLET:id===6?'1.42':'1.15'}}));
    mesh.position.lerpVectors(origin,to,.5);
    mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,normal,axis));
    mesh.scale.set(id===6?6.4:3,2.8,span+.6);
    mesh.renderOrder=id+1;fx.add(mesh);
    return (reach:number,power:number,width:number,heat:number,twist?:number)=>{
      mesh.visible=power>.001&&reach>0;
      if(twist!==undefined&&mesh.visible){
        side.set(Math.cos(twist),0,-Math.sin(twist));
        normal.crossVectors(axis,side);
        mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,normal,axis));
      }
      u.reach.value=reach;u.power.value=power;u.spacing.value=width/6;
      u.heat.value=heat;
    };
  }
  // Keep the convergence point below the flange so the six incoming
  // rays can actually reach it without crossing the reactor casing.
  const hub=convergence;
  const spokes=silk.map((_,i)=>{
    const a=tankAxis(i),s=Math.sin(a),c=Math.cos(a),r=tankRadius+3.51;
    return feed(new T.Vector3(r*s,tankHeight-2.14,r*c),hub,
      new T.Vector3(c,0,-s),i);
  });
  const beam=feed(hub,new T.Vector3(0,-45,0),new T.Vector3(1,0,0),6);
  const focus={...common,focus:{value:hub},power:{value:0}};
  const glow=new T.Mesh(box,new T.ShaderMaterial({...blend,uniforms:focus,fragmentShader:focusShader}));
  glow.scale.setScalar(4.1);glow.position.copy(hub);glow.renderOrder=8;fx.add(glow);
  const smoke={...common,early:{value:field()},late:{value:field()},eddies:{value:eddies()},
    power:{value:0},phase:{value:0},spin:{value:0},height:{value:0},rim:{value:0},bore:{value:0},release:{value:new Float32Array(6)}};
  const cloud=new T.Mesh(box,new T.ShaderMaterial({...blend,uniforms:smoke,fragmentShader:smokeShader}));
  cloud.scale.set(30,15,30);cloud.position.y=3.5;
  fx.add(cloud);
  let frame=-1;
  return (gl:T.WebGLRenderer,t:number,r:ReturnType<typeof rhythm>,draw:()=>void)=>{
    cloud.visible=t>135.48&&t<141.55;
    // Keep the same colour buffer while the additive flares are alive,
    // so that switching to the depth pass never bumps their exposure.
    if(t<=129.42){draw();return;}
    const dt=t-launch.strike,hit=Math.exp(-((dt*9)**2));
    common.clock.value=t;
    common.hit.value=Math.max(hit,r.kick);
    spokes.forEach((run,i)=>{
      const {gain,reach,pulse}=tankPulse(i,t);
      run(reach,gain*(.74+.28*hit+.09*r.kick+.28*pulse),gain*(1.32+.21*hit+.23*pulse),.08*hit+.12*pulse);
    });
    beam(ramp(launch.strike,launch.full,t),.96+.09*r.kick,3.2+.42*hit,.09*hit,dt*1.64);
    const flash=Math.exp(-(((dt-.013)*15)**2));
    focus.power.value=ramp(-.062,0,dt)*(1+.062*Math.cos(dt*16.34)+1.54*flash);
    glow.visible=focus.power.value>.001;
    // The camera is now inside the sealed upper drum. The feeds stay
    // live below its floor, but the block shot uses its direct colour pass.
    if(t>=142.14){draw();return;}
    if(cloud.visible){
      const key=(t-135)*10,n=Math.floor(key);
      if(n!==frame){
        for(const [j,slot] of [smoke.early,smoke.late].entries()){
          slot.value.image.data=density.subarray((n+j)*voxels,(n+j+1)*voxels);
          slot.value.needsUpdate=true;
        }
        frame=n;
      }
      const rise=ramp(137.055,137.5,t);
      smoke.phase.value=key-n;
      smoke.spin.value=(t-137)*.152+r.drive*.019;
      smoke.rim.value=(5.83+.39*rise)*mouthRadius/6-.65;
      smoke.bore.value=.47*ramp(139.46,140.45,t)+.53*ramp(140.65,142.64,t);
      smoke.height.value=3.32+2.39*rise;
      smoke.power.value=(.95+.16*r.kick+.38*r.snare)*(1-ramp(139.97,141.55,t));
      releases.forEach((at,i)=>smoke.release.value[i]=ramp(at+.16,at+.49,t));
    }
    const dest=gl.getRenderTarget();
    gl.setRenderTarget(plate);
    try{draw();}finally{gl.setRenderTarget(dest);}
    gl.render(fx,cam);
  };
}
