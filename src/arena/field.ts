import * as T from 'three';
import { tau, six } from '../spectrum';
import { ramp } from '../sugar/design';
import { hash2 } from '../util';
import { Facets } from './geometry';
import { axis, spacing, winding } from './path';
import { vessel } from './vessel';
import type { rhythm } from '../rhythm';

const {sin,cos}=Math;

// Silver windings sit inside a second set of orange mounting shoes. The
// shoulders of each shoe bridge the air gap down to the winding in four places.
function windings(root:T.Group){
  const frames=new Facets(),lamps=new Facets(),ribs=new Facets();
  for(let i=0;i<30;i++){
    const a=i*spacing,main=i%2===0,depth=main?.34:.235;
    for(let j=0;j<56;j++){
      const u=j*tau/56,v=(j+1)*tau/56;
      const strip=(r:number,z:number,s:number,w:number,paint:string,k=1,batch=frames)=>{
        batch.quad(winding(a,u,r,z),winding(a,u,s,w),winding(a,v,s,w),winding(a,v,r,z),paint,k);
      };
      const shine=.43+.47*sin(u+2.5*a+.88),edge=main?1.164:1.126;
      strip(1,-depth,1,depth,'#454553');
      strip(.996,-.7*depth,.996,.7*depth,'#a45932');
      strip(.986,-depth*.32,.986,depth*.32,j%7?'#ff8031':'#ffcf83',1,lamps);
      if(main&&j%7===3)strip(.982,-depth*.62,.982,depth*.62,'#ffefc3',1,lamps);
      strip(edge,-depth*.8,edge,depth*.8,'#a9bdcb',.46+shine);
      for(const side of [-1,1]){
        const z=depth*side;
        strip(1,z,1.039,z,'#fff3db',.5+.52*shine);
        strip(1.039,z,edge-.028,z,'#a3b4c6',.26+.84*shine);
        strip(edge-.028,z,edge,z*.8,'#eff7f8',.38+shine);
        strip(edge+.003,z*.39,edge+.003,z*.51,'#363847');
      }
      // A cut in the first saddle frames the two-dimensional hand-off.
      const bearing=u+2.5*a+.23;
      if(!main || (i===0 && cos(bearing-.26)>.41))continue;
      const foot=j%14<3,ri=foot?edge:1.244,ro=foot?1.427:1.381,d=foot?.38:.263;
      strip(ri,-d,ri,d,'#772b1e',.76,ribs);
      strip(ro,-d,ro,d,'#ff6625',.76+.54*shine,ribs);
      for(const side of [-1,1]){
        const z=side*d;
        strip(ri,z,ro-.022,z,'#f15317',.64+.68*shine,ribs);
        strip(ro-.022,z,ro,z,'#ffac53',.67+.54*shine,ribs);
        if(foot)strip(1.265,z*1.015,1.349,z*1.015,j%14===1?'#302731':'#a03e22',1,ribs);
      }
      if(j%14===2||j%14===13){
        const q=j%14===2?v:u;
        ribs.quad(winding(a,q,edge,-.38),winding(a,q,1.427,-.38),winding(a,q,1.427,.38),winding(a,q,edge,.38),'#9e391f');
      }
    }
  }
  frames.mesh(root,'Titanium windings');ribs.mesh(root,'Orange saddle frames');
  return lamps.mesh(root,'Ceramic field windows');
}

// Same cross section as the vertex shader at the hand-off from 2D strings.
export function plasma(a:number,lane:number,phase:number){
  const b=3*a+.32*sin(5*a)+phase, s=(2.5-lane)*.351;
  const h=.26*cos(a*6+phase*2+.69*lane);
  return axis(a,s*sin(b)+h*cos(b),s*cos(b)-h*sin(b));
}
function ribbons(root:T.Group){
  const uniforms={clock:{value:0},spin:{value:0},hit:{value:0},fading:{value:0},live:{value:3},
    ride:{value:0},echo:{value:0},inks:{value:six.map(x=>new T.Color(x))}};
  const geo=new T.BufferGeometry(),verts=[],ids=[],coords=[];
  const sections=480,sides=10;
  for(let lane=0;lane<6;lane++)for(let j=0;j<=sections;j++){
    const a=j*tau/sections;
    for(let k=0;k<=sides;k++){
      const id=verts.length/3;
      verts.push(...axis(a).toArray());coords.push(j/sections,k/sides,lane);
      if(k<sides && j<sections)ids.push(id,id+1,id+sides+1,id+1,id+sides+2,id+sides+1);
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setAttribute('strand',new T.Float32BufferAttribute(coords,3));geo.setIndex(ids);
  for(const glow of [false,true]){
    const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:glow,depthWrite:!glow,
      blending:glow?T.AdditiveBlending:T.NormalBlending,uniforms,defines:{GLOW:glow?1:0},
      vertexShader:`attribute vec3 strand;varying vec3 v;varying float edge,heat;
        uniform float spin,hit,clock,live,fading,ride,echo;
        void main(){
          v=strand;float a=v.x*6.2831853,angle=v.y*6.2831853;
          float b=3.*a+.32*sin(5.*a)+spin,s=(2.5-v.z)*.351;
          float h=.26*cos(a*6.+spin*2.+.69*v.z);
          float front=fract(v.x+.04);
          float reverb=smoothstep(front,front+.18,(clock+.21)*1.48)*echo;
          heat=max(reverb,1.-smoothstep(live-.87,live+.04,v.z));
          s*=1.-.36*ride;h*=1.-.33*ride;
          float width=(.023+.148*heat)*(1.-.34*ride)*(1.+.118*hit+.061*sin(9.*a-clock*13.))*(1.-.73*fading);
          vec3 radial=vec3(sin(a),0.,cos(a));vec3 normal=radial*sin(angle)+vec3(0.,cos(angle),0.);
          vec3 pos=position+radial*(s*sin(b)+h*cos(b))+vec3(0.,s*cos(b)-h*sin(b)-.22*ride,0.);
          edge=abs(dot(normal,normalize(cameraPosition-pos)));
          pos+=normal*width*(GLOW==1?3.3:1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
        }`,
      fragmentShader:`varying vec3 v;varying float edge,heat;
        uniform float clock,hit,fading;uniform vec3 inks[6];
        void main(){
          vec3 col=mix(vec3(.31,.31,.33),inks[int(v.z+.5)],heat);
          float t=fract(7.*v.x-clock*(1.85+.089*v.z)+.18*v.z);
          float spark=smoothstep(.66,.99,t);
          float trace=step(.962,fract(v.y*4.+v.x*8.+v.z*.3));
          #if GLOW
            gl_FragColor=vec4(col,(.021+.158*heat)*edge*edge*(1.+.4*hit)*(1.-fading));
          #else
            col=col*(.55+.65*edge)+vec3(.008+.19*trace+spark*(.11+.49*trace)+.036*hit);
            col+=vec3(.69)*step(.984,fract(10.*v.x-2.8*clock+v.z*.24))*heat;
            gl_FragColor=vec4(col,1.);
          #endif
          #include <colorspace_fragment>
        }`});
    const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;root.add(mesh);
  }
  return (t:number,phase:number,kick:number,lit:number,ride:number,echo:number)=>{
    uniforms.clock.value=t-152.318;uniforms.spin.value=phase;uniforms.hit.value=kick;
    uniforms.live.value=lit;uniforms.ride.value=ride;uniforms.echo.value=echo;
    uniforms.fading.value=ramp(158.34,159.08,t);
  };
}

function particles(root:T.Group){
  const count=700,geo=new T.BufferGeometry();
  const xyz=new T.BufferAttribute(new Float32Array(6*count),3),tints:number[]=[];
  const seeds=Array.from({length:count},(_,j)=>{
    const col=new T.Color(j%4===0?'#ff6730':j%3?'#ffa74a':'#fff0ce');
    tints.push(...col.toArray(),...col.toArray());
    return [hash2(j,3)*tau,hash2(j,9)*tau,.74+.82*hash2(j,11),hash2(j,37)];
  });
  geo.setAttribute('position',xyz);geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  const line=new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  line.frustumCulled=false;root.add(line);
  return (clock:number,kick:number,hat:number)=>{
    seeds.forEach(([a,u,r,v],j)=>{
      const head=a+clock*(1.4+2.53*v), dir=u+clock*1.24;
      for(let n=0;n<2;n++){
        const q=head-n*(.004+.013*v*v+.012*hat+.006*kick),b=dir-q*3;
        const p=axis(q,r*cos(b),r*sin(b));xyz.setXYZ(j*2+n,p.x,p.y,p.z);
      }
    });xyz.needsUpdate=true;
    line.material.opacity=.68+.3*kick;
  };
}

export function stellarator(world:T.Scene){
  const root=new T.Group();world.add(root);
  const housing=vessel(root),lamps=windings(root),pulse=ribbons(root),spark=particles(root);
  return (t:number,r:ReturnType<typeof rhythm>,phase:number,lit:number,ride:number,echo:number)=>{
    housing(t,r.kick,ride);
    pulse(t,phase,r.kick,lit,ride,echo);spark(t-152,r.kick,r.hat);
    lamps.material.color.setScalar((.67+1.24*r.kick+.35*r.snare)*(1-.85*ramp(158.26,158.54,t)));
  };
}
