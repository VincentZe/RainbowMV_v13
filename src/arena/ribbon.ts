import * as T from 'three';
import { runoff,type Projection } from './runoff';
import { ramp } from '../sugar/design';
import { lerp, W,H } from '../util';

export type Rail=ReturnType<typeof railAt>;
export type Lip=-1|1;
const {sin,cos,max}=Math;

// Work in the camera's unbanked frame. Each section has a signed width:
// rolling through zero swaps the near and far colours at the waist. The
// two edges are also the baselines used by the type and the spark trails.
export function railAt(t:number,focal:number,travel:number,focus:number,flare:number,kick:number){
  const turn=ramp(177.09,178.23,t),clear=ramp(178.59,179.29,t);
  const side=ramp(178.83,180.94,t),bank=ramp(182.03,183.88,t)-ramp(184.04,185.72,t);
  const roll=-.117*sin(Math.PI*turn)-.134*side+.276*bank+.134*flare;
  const ox=lerp(960,208,turn)-side*(820+6000*side**5)+5950*bank;
  const oy=lerp(540-focal*Math.tan(.279*focus),689,turn)-149*clear;
  // Flatten the last coil before the type catches the light. The fan
  // widens and contracts on this very rail, with no second rainbow plate.
  const open=ramp(175.91,176.064,t),load=(1-clear)*(1-side);
  const wash=ramp(176.027,176.29,t)*(1-ramp(177.05,177.465,t));
  const spread=1.354+1.53*ramp(175.977,176.29,t)*(1-ramp(176.99,177.49,t));
  const pulse=(t-178.58)*5.6;
  const angle=(1-ramp(177.09,177.93,t))*Math.PI/2,ca=cos(angle),sa=sin(angle);
  const start=max(-460,ox),radius=(1-.88*flare)*(1+.056*kick);
  const twist=(x:number)=>{
    const d=x-208;
    const saddle=(2.87-1.63*clear)*(1-ramp(60,900,d))-.54*ramp(825,1785,d);
    return lerp(Math.PI,saddle+.19*sin(pulse-d*.002+1.5),turn)*(1-side)
      +side*(.41+.34*bank)*sin(.0041*d-travel*.086);
  };
  function section(x:number){
    const d=x-ox,near=x-208;
    const phi=twist(x);
    const span=lerp(.242*near*(1-.52*clear),94+bank*(x-960)*.037,side);
    const h=lerp(spread*d,span,turn)*cos(phi)*radius;
    const center=turn*(load*(near*.065+.000057*max(0,near-825)**2)
      +side*(1-flare)*(14+28*bank)*sin(.0031*near-travel*.064));
    return {x:ox+d*ca-center*sa,y:oy+d*sa+center*ca,h,bend:.24*sin(phi)};
  }
  function edge(x:number,lip:Lip){
    const p=section(x);
    return p.y+p.h*lip*(1+p.bend*lip);
  }
  // Perspective scale remains finite in profile, including the bank back
  // towards the last ring. A constant altitude follows a single torn fibre.
  const scale=(x:number)=>lerp(.78+.00032*(x-208),1,side-.48*bank);
  const track=(x:number,lip:Lip,alt:number)=>edge(x,lip)+lip*alt*scale(x);
  const slope=(x:number,lip:Lip,alt:number)=>(track(x+2,lip,alt)-track(x-2,lip,alt))/4;
  const depth=(x:number)=>focal*2.75/max(42,(x-ox)*(1-.8*side));
  // Integrate the extra velocity so the streaks do not jump as the camera
  // swings into profile. The tube and letter baselines keep their timing.
  const dt=max(0,t-177.2),u=Math.min(dt,1);
  const flow=travel+29*(u**3*(1-.5*u)+dt-u);
  return {t,focal,travel,flow,turn,clear,side,bank,roll,ox,oy,start,open,flare,kick,wash,spread:spread*radius,
    ca,sa,section,edge,track,scale,slope,depth,twist};
}

// Reconstruct camera-space vertices from an art-directed perspective profile.
// Both meshes live on the same moving rail and use the same perspective eye.
export function vertex(buf:T.BufferAttribute,index:number,x:number,y:number,z:number,focal:number){
  buf.setXYZ(index,(x-W/2)*z/focal,(H/2-y)*z/focal,-z);
}

export function ribbon(root:T.Group){
  const segments=276,rows=18;
  const geom=new T.PlaneGeometry(1,1,segments,rows);
  const p=geom.getAttribute('position') as T.BufferAttribute;
  p.setUsage(T.DynamicDrawUsage);
  const uniforms={travel:{value:0},open:{value:0},hot:{value:0},kick:{value:0},
    exposure:{value:0},phase:{value:0},ink:{value:null as T.CanvasTexture|null},pad:{value:new T.Vector2()},
    source:{value:new T.Vector2()},rect:{value:new T.Vector4()}};
  const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,forceSinglePass:true,depthTest:false,depthWrite:false,uniforms,
    vertexShader:`varying vec2 v,pixel;
      void main(){v=vec2(uv.x,1.-uv.y);
        pixel=vec2(960.,540.)+position.xy*vec2(960.*projectionMatrix[0][0],-540.*projectionMatrix[1][1])/(-position.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v,pixel;uniform float travel,open,hot,kick;
      const vec3 dye[6]=vec3[6](vec3(1.,.14,.26),vec3(1.,.41,.12),vec3(1.,.81,.07),
        vec3(.02,.88,.63),vec3(.13,.49,1.),vec3(.52,.25,.98));
      float rand(float id){return fract(sin(id*33.15+.31)*6573.4);}
      ${runoff}
      void main(){
        float q=v.y*6.,f=fract(q),i=floor(q),s=v.x;
        vec3 col=dye[int(clamp(i,0.,5.))];
        float strand=floor(q*13.);
        float z=s*1.88-travel*(.055+.027*rand(strand))+rand(strand+2.);
        float glow=pow(1.-fract(z),4.);
        float fine=pow(.5-.5*cos(q*81.6814),4.)*(1.-smoothstep(.012,.047,fwidth(q)));
        float pulse=pow(.5+.5*cos((s*2.63-travel*.096+.723*i)*6.28318),14.);
        float rim=1.-smoothstep(0.,max(.012,fwidth(q)),min(f,1.-f));
        col+=vec3(.025+.09*kick+.112*pulse+(.11+.48*glow)*fine+.44*rim);
        col=mix(col,vec3(1.,.99,.945),hot*(1.-smoothstep(.32,3.62,abs(q-3.))));
        float alpha=open;
        if(exposure>0.){
          float distanceY=(pixel.y-rect.y)/rect.w;
          float weight=exposure*smoothstep(-.49,.035,distanceY);
          col=mix(col,projectLight(pixel,v.y),weight);
          alpha*=1.-weight*smoothstep(.42,.5,abs(v.y-.5));
        }
        gl_FragColor=vec4(col,alpha);
      }`});
  const mesh=new T.Mesh(geom,mat);mesh.frustumCulled=false;mesh.renderOrder=2;root.add(mesh);
  return (r:Rail,cast?:Projection)=>{
    mesh.visible=r.open>0;if(!mesh.visible)return;
    uniforms.exposure.value=cast?.amount??0;
    if(cast){
      uniforms.phase.value=(r.t-175)*16;
      uniforms.ink.value=cast.ink;uniforms.pad.value.set(20/cast.ink.image.width,20/cast.ink.image.height);
      uniforms.rect.value.set(cast.x,cast.y,cast.w,cast.h);uniforms.source.value.set(r.ox,r.oy);
    }
    uniforms.travel.value=r.flow;uniforms.open.value=r.open;
    uniforms.hot.value=.21*r.side+.78*r.flare;uniforms.kick.value=r.kick;
    for(let i=0;i<=segments;i++){
      const x=lerp(r.start,2460,i/segments),s=r.section(x),z=r.depth(x);
      for(let j=0;j<=rows;j++){
        const v=j*2/rows-1,w=s.h*v*(1+s.bend*v);
        vertex(p,j*(segments+1)+i,s.x-r.sa*w,s.y+r.ca*w,z*(1-s.bend*v),r.focal);
      }
    }
    p.needsUpdate=true;
  };
}
