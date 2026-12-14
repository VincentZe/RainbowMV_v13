import * as T from 'three';
import { chord } from '../data';
import { land, rhythm, strike } from '../rhythm';
import { hash2, lerp } from '../util';
import { PI, tau, cos, sin, ramp, mod, silk } from '../sugar/design';
import { ceramic, coal, iron, kit, steel, warm, white } from './works';
import { deck } from './approach';
import { mouthRadius } from './layout';

// The six shutter sectors unlock on the fill before the vortex downbeat.
function shutters(world:T.Group){
  const hits=[135.229,135.420,135.805,136.001,136.38,136.578];
  const sectors=hits.map((at,i)=>{
    const pivot=new T.Group(),blade=new T.Group();world.add(pivot);pivot.add(blade);
    pivot.rotation.y=i*PI/3;
    const shell=new T.CylinderGeometry(5.99,5.99,.54,26,1,false,-.515,1.03);
    blade.add(new T.Mesh(shell,new T.MeshPhongMaterial({color:ceramic,specular:0x778899,shininess:29})));
    const k=kit(blade);
    for(let j=0;j<10;j++){
      const a=(j-4.5)*.1;
      k.radial(a,5.16,.32,.47,.13,.95,iron);
      k.radial(a,5.31,.42,.31,.08,.24,j%3?white:silk[i],true);
      k.radial(a,1.39,.43,.14,.33,2.21,coal);
    }
    k.box(0,.37,3.29,2.3,.24,2.14,steel);k.box(0,.53,3.29,2.11,.12,1.99,coal);
    for(let j=0;j<4;j++)k.box(0,.61,2.64+j*.41,1.69,.12,.19,silk[i],true);
    for(const s of [-1,1])k.radial(s*.45,3,.31,.12,.1,5,warm,true);
    k.finish();return {at,blade};
  });
  return (t:number)=>{
    for(const {at,blade} of sectors){
      const lift=land(t-at,.14),slide=ramp(at,at+.54,t);
      blade.visible=slide<1;
      blade.position.set(0,deck-.135+1.72*lift-2.94*slide,6.42*slide);
      blade.scale.set(1-slide,.5,1-slide);
    }
  };
}

// A conical sheet, open at the bottom. Its throat expands to disclose the
// travelling block wave; bands on the sheet share its angular phase.
function whirlpool(world:T.Group){
  const u={clock:{value:0},spin:{value:0},beat:{value:0},bore:{value:0},
    dyes:{value:silk.map(hex=>new T.Color(hex))}};
  const geo=new T.PlaneGeometry(1,1,192,86);
  const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,
    vertexShader:`uniform float clock,beat,bore;varying vec2 v;
    void main(){v=uv;float a=uv.x*6.2831853,t=uv.y;
      float amp=sin(3.14159*t)*(1.-bore*.79);
      float r=mix(.46+5.59*bore,6.22,t)+amp*.105*sin(a*6.-clock*3.+t*11.);
      float y=mix(mix(-2.92,4.8,bore),5.71,pow(t,.42));
      y+=amp*(.19*sin(6.*a+clock*4.-t*12.)+.157*sin(19.*t-clock*8.)+beat*.31);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*r,y,cos(a)*r,1.);}`,
    fragmentShader:`uniform float spin,clock,beat,bore;uniform vec3 dyes[6];varying vec2 v;
    void main(){float r=v.y,a=v.x*6.2831853;
      float curve=(v.x+.685*pow(1.-r,1.52)+.012*sin(5.*a+clock*2.+4.*r)+spin)*12.;
      float f=fract(curve);vec3 dye=dyes[int(mod(floor(curve),6.))];
      float line=1.-smoothstep(.0001,.024,abs(f-.12));
      float foam=smoothstep(.83,.995,cos(31.41593*f+2.*sin(21.*r+clock*4.)))*.12;
      float crest=smoothstep(.54,.99,sin(26.*r+12.56637*f+clock*7.));
      float glint=smoothstep(.4,.97,cos(53.*r-clock*6.+mod(floor(curve),6.)*7.));
      vec3 c=dye*(.58+.32*sin(3.14*f)+.4*crest+.16*beat)*(1.-.74*smoothstep(.89,1.,f));
      c+=vec3(.97,.96,.87)*(.52*line+foam+.41*glint*(line+smoothstep(.95,.996,f)));
      c*=mix(.09,1.,smoothstep(0.,.43,r)+bore*(1.-smoothstep(0.,.43,r)));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`});
  const funnel=new T.Mesh(geo,mat);funnel.frustumCulled=false;world.add(funnel);
  const chips=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),132);
  chips.frustumCulled=false;world.add(chips);
  const obj=new T.Object3D();
  for(let j=0;j<chips.count;j++)chips.setColorAt(j,new T.Color(j%4?white:silk[j%6]));
  return (t:number,drive:number,kick:number)=>{
    const spin=(t-137)*.152+drive*.019;
    const bore=.47*ramp(139.46,140.45,t)+.53*ramp(140.65,142.64,t)-.41*ramp(145.52,147.44,t)+.41*ramp(147.7,148.65,t);
    u.clock.value=t;u.beat.value=kick;u.spin.value=spin;u.bore.value=bore;
    chips.visible=funnel.visible=t>134.9&&t<149.24&&bore<.998;
    if(!chips.visible)return;
    for(let j=0;j<chips.count;j++){
      const v=mod(hash2(j,4)-t*(.16+.17*hash2(j,7))-.036*drive,1);
      const a=(hash2(j,9)-spin-.685*(1-v)**1.52)*tau;
      const r=lerp(.46+5.59*bore,6.22,v),h=lerp(lerp(-2.92,4.8,bore),5.71,v**.42);
      const size=(j%5?.047:.18)*sin(PI*v)*(1-bore);
      obj.position.set(sin(a)*r,h+.24+.54*hash2(j,3),cos(a)*r);
      obj.rotation.set(v*5,a,hash2(j,2)+t*1.5);obj.scale.set(size,size,size*(j%5?4:1));
      obj.updateMatrix();chips.setMatrixAt(j,obj.matrix);
    }
    chips.instanceMatrix.needsUpdate=true;
  };
}

// Break the liquid into six strings, then individual square drops. The
// last few drops land at the centre just as the first radial wave departs.
function streams(world:T.Group){
  const count=88,bit=new T.Object3D(),next=new T.Vector3(),last=new T.Vector3();
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),6*count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;world.add(mesh);
  const bright=new T.Color(white),dyes=silk.map(hex=>new T.Color(hex));
  const color=new T.Color();
  return (t:number,drive:number,kick:number)=>{
    mesh.visible=t>140.58&&t<143.18;
    if(!mesh.visible)return;
    const spin=(t-137)*.152+drive*.019;
    for(let i=0;i<6;i++){
      const start=ramp(140.58,141.85,t-i*.035),finish=ramp(142.21,143.105,t-i*.013);
      const track=(v:number,p:T.Vector3)=>{
        const angle=(i/6-spin)*tau-3.63*v;
        const r=lerp(mouthRadius-.1,.37,v**1.67)+.12*sin(13*v+3*t+i);
        return p.set(sin(angle)*r,5.22-9.85*v**1.12,cos(angle)*r);
      };
      for(let j=0;j<count;j++){
        const v=mod(j/count+.63*t+.037*drive,1);
        track(v,last);track(v+.0115,next);
        const p=ramp(finish-.056,finish,v)*(1-ramp(start-.051,start,v));
        const flash=ramp(.76,1,mod(j/18-i/6,1));
        const size=p*(.066+.044*kick+.09*flash+.072*v);
        bit.position.lerpVectors(last,next,.5);bit.lookAt(next);
        bit.scale.set(size,size,last.distanceTo(next)*(1.06-.63*ramp(.14,.86,v)));
        bit.updateMatrix();mesh.setMatrixAt(i*count+j,bit.matrix);
        mesh.setColorAt(i*count+j,color.copy(dyes[i]).lerp(bright,.81*flash));
      }
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true;
  };
}

// Keep the travelling phase and diagonal colour order of the original
// isometric 27 x 27 print. A circular mask seats it in the actual bore.
function lattice(world:T.Group){
  const grid:{x:number;z:number;d:number;a:number;i:number}[]=[];
  for(let x=-13;x<=13;x++)for(let z=-13;z<=13;z++){
    const d=Math.hypot(x,z);if(d<13.45)grid.push({x,z,d,a:Math.atan2(x,z),i:mod(x+z,6)});
  }
  const geom=new T.BoxGeometry(),box=new T.Object3D(),ink=new T.Color(),flash=new T.Color(white);
  // Faceted steel falls into shadow below the coloured ceramic cap.
  const steelBlock=geom.clone(),tint=[];
  const {normal,position}=steelBlock.attributes;
  for(let i=0;i<position.count;i++){
    const face=Math.abs(normal.getX(i))>.5?'#334354':'#70828a';
    const shade=new T.Color(position.getY(i)>0?face:coal);tint.push(shade.r,shade.g,shade.b);
  }
  steelBlock.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  const sides=new T.InstancedMesh(steelBlock,new T.MeshBasicMaterial({vertexColors:true}),grid.length);
  const caps=new T.InstancedMesh(geom,new T.MeshBasicMaterial(),grid.length);
  const lights=new T.InstancedMesh(geom,new T.MeshBasicMaterial(),grid.length);
  for(const m of [sides,caps,lights]){m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);world.add(m);}
  return (t:number,kick:number,drive:number,hat:number)=>{
    sides.visible=caps.visible=lights.visible=t>=139;
    if(!sides.visible)return;
    const levels=chord(t),phase=drive-strike('kick',155.02).travel,spiral=1-ramp(145.45,148.55,t);
    const release=ramp(148.39,149.04,t)*(1-ramp(151,153,t));
    const end=ramp(157.68,158.46,t);
    grid.forEach(({x,z,d,a,i},j)=>{
      const wave=d*.88-t*4.1-phase*.32;
      const rise=(1+lerp(sin(wave),sin(wave+a*3+.035*d*d),spiral))**2*.52;
      const shock=Math.exp(-(((t-143.105)*17.2-d)**2)*.43);
      const h=.55+(rise*(1+.55*levels[i]+.26*kick)+1.01*levels[i+6])*(1-release)*(1-end)+release*1.2+.84*shock;
      const top=-5.76+h;
      box.position.set(x*.466,top-2.66,z*.466);box.scale.set(.413,5.26,.413);box.updateMatrix();sides.setMatrixAt(j,box.matrix);
      box.position.y=top;box.scale.set(.425,.062,.425);box.updateMatrix();caps.setMatrixAt(j,box.matrix);
      box.position.y=top-.26;box.scale.set(.424,.037,.424);box.updateMatrix();lights.setMatrixAt(j,box.matrix);
      ink.set(silk[i]).lerp(flash,Math.max(shock,hat>.4&&rise>1.97?.84:.14*kick));
      caps.setColorAt(j,ink);lights.setColorAt(j,ink.multiplyScalar(.65));
    });
    for(const m of [sides,caps,lights]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
  };
}

export function core(world:T.Group){
  const crown=new T.Group();world.add(crown);
  crown.scale.set(mouthRadius/6,1,mouthRadius/6);
  const hatch=shutters(crown),vortex=whirlpool(crown),pour=streams(world),field=lattice(world);
  return (t:number,r:ReturnType<typeof rhythm>)=>{
    hatch(t);vortex(t,r.drive,r.kick);
    pour(t,r.drive,r.kick);
    field(t,r.kick,r.drive,r.hat);
  };
}
