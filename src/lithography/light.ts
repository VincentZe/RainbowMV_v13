import * as T from 'three';
import { W,H,hash2 } from '../util';
import { ramp, silk } from '../sugar/design';
import { reflections } from './reflections';
import { across, approach, arrivals, chargeAt, front, galleryRun, inletPitch, intensity, last, lensHit, normals, path, pitch, releaseAt, slit, spans } from './path';

// The hardware pass supplies the actual distance to the first solid along
// the view ray. It also lets us rack focus without softening the spectrum.
const depth=`
  uniform sampler2D hardwareDepth;
  uniform vec2 size,clip;
  float eyeDepth(vec2 uv){
    float d=texture2D(hardwareDepth,uv).r;
    return clip.x*clip.y/mix(clip.y,clip.x,d);
  }`;
const volume=`${depth}
  varying vec3 world;
  uniform float clock,hit,power;
  vec3 ray;
  float wall(){
    ray=normalize(world-cameraPosition);
    return eyeDepth(gl_FragCoord.xy/size)/max(.001,-(mat3(viewMatrix)*ray).z);
  }`;
const vertexShader=`varying vec3 world;
  void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;

// Analytic chords through six circular cross sections. The box is only
// a bound for the fragment shader. Both ends clip to real mirror planes,
// even looking along a ray, through the gate or past the moving reticle.
const beamShader=`${volume}
  uniform vec3 origin,axis,side,dye[6];
  uniform vec2 cut;
  uniform float reach,span,spacing,travel,heat,curve;
  void trim(inout vec2 range,float offset,float rate){
    if(abs(rate)<.00001){if(offset<0.)range.y=-1.;return;}
    float t=-offset/rate;
    if(rate>0.)range.x=max(range.x,t);else range.y=min(range.y,t);
  }
  void main(){
    vec2 windowT=vec2(0.,wall());
    vec3 rel=cameraPosition-origin;
    vec3 p=vec3(dot(rel,side),rel.z,dot(rel,axis));
    vec3 d=vec3(dot(ray,side),ray.z,dot(ray,axis));
    float endSlope=mix(cut.x,cut.y,reach);
    trim(windowT,p.z-cut.x*p.x,d.z-cut.x*d.x);
    trim(windowT,reach*span+endSlope*p.x-p.z,endSlope*d.x-d.z);
    if(windowT.x>=windowT.y)discard;
    // A travelling front is convex. Clip the same view ray to the tangent
    // planes of the parabola, then flatten it against the entrance glass.
    if(curve>0.){
      for(int j=-6;j<=6;j++){
        float y=float(j)*.5*spacing;
        float slope=endSlope-2.*curve*y;
        trim(windowT,reach*span+curve*y*y+slope*p.x-p.z,slope*d.x-d.z);
      }
      if(windowT.x>=windowT.y)discard;
    }
    float inv=inversesqrt(max(dot(d.xy,d.xy),.0000001));
    vec2 tangent=d.xy*inv,perp=vec2(-tangent.y,tangent.x);
    float r=spacing*.507,alpha=0.;vec3 sum=vec3(0.);
    for(int j=0;j<6;j++){
      float id=float(j);
      vec2 q=p.xy-vec2((2.5-id)*spacing,0.);
      float line=dot(q,perp)/r;
      float c=-dot(q,tangent)*inv;
      float closest=clamp(c,windowT.x,windowT.y);
      float nearest=length(q+closest*d.xy)/r;
      if(nearest>3.3)continue;
      float halfChord=r*inv*sqrt(max(0.,1.-line*line));
      float thickness=max(0.,min(windowT.y,c+halfChord)-max(windowT.x,c-halfChord))/r;
      float core=1.-exp(-1.36*thickness);
      float glow=exp(-nearest*nearest*.48)*min(1.,(windowT.y-windowT.x)/r);
      float s=p.z+closest*d.z;
      float dist=travel+s-mix(cut.x,cut.y,s/span)*((2.5-id)*spacing);
      float phase=dist*.18-clock*7.55;
      float wave=pow(.5+.5*cos(phase*6.28318),10.);
      float edge=exp(-abs(line-.68)*16.)+.47*exp(-abs(line+.89)*23.);
      float hair=pow(.5+.5*cos(36.*line+id),6.)*pow(fract(phase+floor(line*7.)*.37),3.);
      float x=p.x+closest*d.x;
      float tip=smoothstep(0.,min(2.,.037*span),span*(1.-reach))*exp(-abs(reach*span+(endSlope-curve*x)*x-s)*6.);
      float grain=pow(max(0.,1.-abs(line)),.46);
      float runner=pow(.5+.5*cos(6.28318*(dist*.31-clock*11.1+id*.19)),16.);
      vec3 col=mix(dye[j],vec3(1.,.96,.87),heat);
      vec3 white=vec3(.03*hit+.26*wave*grain+.19*edge+.56*hair+.56*runner*edge);
      sum+=core*(col*(.73+.24*grain)+white)+glow*(col*.11+vec3(1.,.87,.8)*tip*.53);
      alpha+=core;
    }
    gl_FragColor=vec4(sum*power,min(1.,alpha)*min(1.,power)*.89);
  }`;

// Six small volumes in the plane of incidence plus a wider scattering
// lobe. Clamp their integrals at the hardware surface, including at the
// wafer. A bright spot behind a strut cannot bleed over its silhouette.
const scatterShader=`${volume}
  uniform vec3 origin,stride,dye[6];
  uniform float burst,charge;
  void main(){
    float limit=wall();vec3 rel=origin-cameraPosition;
    vec3 col=vec3(0.);
    for(int i=0;i<6;i++){
      vec3 v=rel+stride*(2.5-float(i));
      float t=clamp(dot(v,ray),0.,limit);
      vec3 q=v-ray*t;
      float d2=dot(q,q);
      vec3 band=dye[i];
      col+=vec3(1.53,1.49,1.46)*exp(-d2*846.)+band*(.94*exp(-d2*111.)+.102*exp(-d2*9.));
    }
    vec3 delta=rel-ray*clamp(dot(rel,ray),0.,limit);
    vec2 xy=(mat3(viewMatrix)*delta).xy;
    float r=length(delta);
    float shine=exp(-r*(3.64-.57*charge))*(.29+.74*burst)+.098*exp(-r*r*.99);
    float flare=exp(-abs(xy.y+.12*xy.x)*65.-2.4*r)+.41*exp(-abs(xy.x-.42*xy.y)*39.-3.2*r);
    col+=vec3(.75,.59,1.)*(shine+flare*(.63+burst));
    gl_FragColor=vec4(col*power*(1.-smoothstep(1.47,1.98,r)),1.);
  }`;

// A single, seekable field of short filaments travels with the light.
// Carry its phase over the folds and intersect each end with the same
// oblique cuts as the six volumes. The mask and lens occlude the trails.
function filamentGeometry(tiles=1){
  const seeds=[];
  for(let i=0;i<114*tiles;i++){
    for(const end of [0,1])seeds.push(i*2+end,hash2(i%114,71),hash2(i%114,32));
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  return geo;
}
const filamentVertex=`
  uniform vec3 origin,axis,side,dye[6];uniform vec2 cut;
  uniform float clock,hit,reach,span,spacing,travel;
  varying vec3 light;varying float z;
  void main(){
    float id=floor(position.x*.5),k=position.y,f=position.z;
    float tile=floor(id/114.),tail=mod(position.x,2.);id=mod(id,114.);
    float tip=mod((clock*(31.+k*32.)-travel)+19.*f,19.)+tile*19.;
    float s=tip-tail*(.28+2.32*k*k);
    float u=clamp(s/span,0.,reach);
    float signY=mod(id,2.)<1.?-1.:1.;
    float off=signY*(3.*spacing+.019+f*f*.45+.032*sin(id*2.+clock*47.));
    off*=.74+.26*sin(3.14159*u);
    float advance=u*span+off*mix(cut.x,cut.y,u);
    vec3 p=origin+axis*advance+side*off;
    p.z+=.32*sin(id*45.1)+.032*sin(28.*clock+id);
    vec4 eye=viewMatrix*vec4(p,1.);z=-eye.z;gl_Position=projectionMatrix*eye;
    vec3 shade=signY>0.?dye[0]:dye[4];
    if(mod(floor(id*.5),3.)<1.)shade=vec3(1.,.87,.75);
    light=shade*(1.-.93*tail)*(.38+.68*k+.25*hit);
  }`;
const filamentFragment=`${depth}
  uniform float power;varying vec3 light;varying float z;
  void main(){
    if(z>eyeDepth(gl_FragCoord.xy/size))discard;
    gl_FragColor=vec4(light*power,1.);
  }`;

export function lightPath(world:T.Scene,cam:T.PerspectiveCamera){
  const target=new T.WebGLRenderTarget(W,H,{depthTexture:new T.DepthTexture(W,H),colorSpace:T.SRGBColorSpace});
  const shine=reflections(world);
  target.texture.generateMipmaps=true;target.texture.minFilter=T.LinearMipmapLinearFilter;
  const scene=new T.Scene();
  const shared={hardwareDepth:{value:target.depthTexture},size:{value:new T.Vector2(W,H)},
    clip:{value:new T.Vector2(cam.near,cam.far)},clock:{value:0},hit:{value:0},
    dye:{value:silk.map(c=>new T.Color(c).convertLinearToSRGB())}};
  const background={...shared,sweep:{value:new T.Vector3()},source:{value:target.texture},focus:{value:5},grade:{value:1},aisle:{value:0}};
  const back=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:background,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`${depth}
      varying vec2 v;uniform sampler2D source;uniform vec3 sweep;uniform float focus,grade,aisle;
      void main(){
        float z=eyeDepth(v);
        float radius=min(10.+16.*aisle,max(0.,abs(z-focus)/max(1.,z)-.115)*(12.+aisle*11.))*grade;
        float lod=max(0.,log2(max(1.,radius*.57)));
        vec3 rgb=textureLod(source,v,lod).rgb;
        // Project the opening shutter's displacement at this pixel's
        // hardware depth. The near clamps streak, the distant wall stays legible.
        if(sweep.x!=0.){
          vec2 delta=(sweep.xy+(v-.5)*sweep.z)/max(.51,z);
          float level=max(lod*.65,log2(max(1.,length(delta*size)*.064)));
          for(int i=1;i<=12;i++)rgb+=textureLod(source,v+delta*(float(i)/12.-.54),level).rgb;
          rgb/=13.;
        }else if(radius>.36){
          vec2 tap=vec2(radius,0.);
          for(int i=0;i<12;i++){
            tap=mat2(-.7374,.6755,-.6755,-.7374)*tap;
            rgb+=textureLod(source,v+tap/size*sqrt(float(i+1)/12.),lod).rgb;
          }
          rgb/=13.;
        }
        // Let the iris and nickel edges catch light in a dark machine bay.
        rgb*=mix(vec3(1.),vec3(.28,.235,.38),grade);
        rgb=mix(rgb,rgb*rgb*4.+rgb*.38,aisle);
        rgb*=1.-aisle*.61*smoothstep(.19,.61,length(v-.5));
        gl_FragColor=vec4(rgb,1.);
        gl_FragColor=sRGBTransferOETF(gl_FragColor);
      }`}));
  back.frustumCulled=false;scene.add(back);
  // Diffuse just the hot part of the image through several scales. This
  // lets the glints bloom into the out-of-focus foreground in the aisle.
  const plate=new T.WebGLRenderTarget(W,H,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  // Carry the collapsed white rail into the lens shot in display space.
  // The projected crest and its continuous particle field are drawn once.
  const composite=new T.Scene(),arrival={value:1},shock={value:new T.Vector3()};
  const acrossBeam={value:new T.Vector2()},through=new T.Vector3();
  const diffuser=new T.Mesh(back.geometry,new T.ShaderMaterial({depthTest:false,depthWrite:false,
    uniforms:{image:{value:plate.texture},arrival,shock,acrossBeam,size:shared.size,aisle:background.aisle,grade:background.grade},
    vertexShader:back.material.vertexShader,
    fragmentShader:`varying vec2 v;uniform sampler2D image;uniform float aisle,grade,arrival;
      uniform vec3 shock;uniform vec2 size,acrossBeam;
      // The front starts compressed against the glass and rounds out as it
      // crosses the chamber. Bend both the fittings and the six colour bands.
      vec3 pressureWave(){
        float u=shock.z;
        vec2 p=v*size-shock.xy;
        vec2 axis=vec2(acrossBeam.y,-acrossBeam.x);
        float stretch=.32*(1.-u)*(1.-u);
        vec2 q=p+axis*(stretch*dot(p,axis));
        float radius=1420.*u*(1.66-.66*u);
        float d=length(q)-radius;
        float width=28.+62.*u;
        if(d>2.*width||d< -4.*width)return textureLod(image,v,0.).rgb;
        float a=atan(q.y,q.x);
        float glint=.55+.23*sin(5.*a+6.*u)+.14*sin(11.*a-4.*u)+.08*sin(31.*a);
        float x=d/width+.08*sin(7.*a+3.*u)+.045*sin(17.*a-8.*u);
        float force=smoothstep(0.,.043,u)*(1.-smoothstep(.16,1.,u));
        float crest=exp(-3.6*x*x),wake=exp(-1.36*(x+1.12)*(x+1.12));
        vec2 n=q+axis*(stretch*dot(q,axis));
        vec2 normal=n/max(length(n),1.);
        // Flare the outer strands on compression, then pinch them in the wake.
        float side=dot(p,acrossBeam)/170.;
        float spread=smoothstep(.7,1.,dot(normal,axis))*side*exp(-.52*side*side);
        vec2 bend=(normal+.91*spread*acrossBeam)*force/size;
        vec2 uv=v-bend*(43.*crest-24.*wake);
        vec2 fringe=bend*(5.*crest+1.8*wake);
        vec3 col=vec3(textureLod(image,uv-fringe,0.).r,textureLod(image,uv,0.).g,textureLod(image,uv+fringe,0.).b);
        vec3 rim=mix(vec3(.35,.72,1.),vec3(1.,.55,.49),.5+.5*normal.y);
        float edge=exp(-abs(x-.23)*14.);
        col*=1.-.39*force*wake;
        col+=force*(.24+glint)*(rim*(.32*crest+.094*wake)+vec3(.8,.93,1.)*edge);
        return col;
      }
      vec3 glow(float lod){
        vec2 r=exp2(lod)*vec2(.00031,.00055);
        vec3 a=textureLod(image,v+r,lod).rgb+textureLod(image,v-r,lod).rgb;
        a+=textureLod(image,v+vec2(r.x,-r.y),lod).rgb+textureLod(image,v+vec2(-r.x,r.y),lod).rgb;
        a*=.25;return a*smoothstep(.23,.72,max(a.r,max(a.g,a.b)));
      }
      void main(){
        vec3 col=shock.z>0.&&shock.z<1.?pressureWave():textureLod(image,v,0.).rgb;
        vec3 haze=glow(3.4)*.21+glow(5.3)*.51+glow(6.8)*.92;
        vec3 violet=vec3(.89,.38,1.08)*dot(haze,vec3(.36,.42,.32));
        // Preserve chroma on the six over-bright cores, even when
        // two bounces overlap in projection.
        float hot=smoothstep(.61,1.,max(col.r,max(col.g,col.b)));
        col+=mix(haze,violet,.79)*(.14*grade+.59*aisle)*(1.-hot*.84);
        col*=1.-.27*aisle*smoothstep(.27,.6,length(v-.5));
        if(arrival<1.){
          float dy=abs(v.y-.5)*1080.;
          vec3 strip=vec3(.032,.043,.106)+exp(-dy*.017)*(v.y<.5?vec3(.22,.18,.46):vec3(.52,.18,.14));
          strip=mix(strip,vec3(1.,.974,.928),1.-smoothstep(10.,12.,dy));
          col=mix(strip,col,arrival);
        }
        gl_FragColor=vec4(col,1.);
      }`}));
  diffuser.frustumCulled=false;composite.add(diffuser);
  const box=new T.BoxGeometry(),filaments=filamentGeometry();
  // Keep the old phase origin at X=28, so extending the inlet does not
  // retime any highlights downstream of the entrance glass.
  const longSpray=filamentGeometry(Math.ceil((spans[0].length+2.6)/19));
  let distance=28-path[0].x;
  const beams=spans.map(({start,axis,side,length,cut})=>{
    const u={...shared,origin:{value:start},axis:{value:axis},side:{value:side},cut:{value:cut},
      span:{value:length},reach:{value:0},spacing:{value:pitch},power:{value:0},heat:{value:0},curve:{value:0},travel:{value:distance}};
    const mesh=new T.Mesh(box,new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader:beamShader,
      transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}));
    mesh.position.copy(start).addScaledVector(axis,length/2);
    mesh.rotation.z=Math.atan2(axis.y,axis.x);mesh.scale.set(length+2.4,1.66,.69);
    mesh.renderOrder=1;scene.add(mesh);distance+=length;
    const spray=new T.LineSegments(start===path[0]?longSpray:filaments,new T.ShaderMaterial({uniforms:u,vertexShader:filamentVertex,
      fragmentShader:filamentFragment,transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false}));
    spray.frustumCulled=false;spray.renderOrder=2;scene.add(spray);
    return {mesh,u,spray};
  });
  const spots=spans.map((_,j)=>{
    const i=j+1;
    const u={...shared,origin:{value:new T.Vector3()},stride:{value:new T.Vector3()},power:{value:0},
      burst:{value:0},charge:{value:0}};
    const halo=new T.Mesh(box,new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader:scatterShader,
      side:T.BackSide,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending}));
    halo.scale.setScalar(4);halo.renderOrder=2;scene.add(halo);
    const bulb=new T.PointLight(0xba88ff,0,5);
    world.add(bulb);
    return {halo,bulb,u,i};
  });
  return (gl:T.WebGLRenderer,t:number,kick:number,pulse:number,focus:number,inside:boolean,arrive:number)=>{
    arrival.value=arrive;
    shine(t,inside);
    const alive=intensity(t),inlet=inletPitch(t);
    shared.clock.value=t-186;shared.hit.value=kick;
    background.aisle.value=inside?1:0;
    const sweep=background.sweep.value,proj=cam.projectionMatrix.elements;
    // A short shutter keeps individual guide lights legible at full speed.
    const shutter=.0019+.0066*ramp(lensHit-.152,lensHit-.038,t);
    const dx=approach(t)-approach(t+shutter),view=cam.matrixWorldInverse.elements;
    sweep.set(dx*view[0],dx*view[1],dx*view[2]);
    sweep.x*=.5*proj[0];sweep.y*=.5*proj[5];
    background.focus.value=focus;background.grade.value=1-.85*ramp(193.5,195,t)-.15*ramp(201.5,204,t);
    // Advect the fine filaments with the front so they still overtake
    // the camera. The original phase resumes at the entrance glass.
    beams[0].u.travel.value=28-path[0].x+galleryRun(t);
    beams.forEach(({mesh,u,spray},i)=>{
      u.reach.value=front(t,i);
      u.curve.value=i?0:.49*ramp(186.5,186.69,t)*(1-ramp(lensHit-.22,lensHit-.08,t))/inlet;
      u.power.value=alive*(i===slit?.76+.31*pulse:1);
      u.spacing.value=i?pitch:inlet;u.heat.value=i?0:(1-inlet/pitch)*(1-.93*ramp(186.48,186.87,t)+.42*ramp(187.22,187.7,t));
      mesh.visible=alive>0&&u.reach.value>0;
      spray.visible=mesh.visible&&t>=186.69;
    });
    for(const {halo,bulb,u,i} of spots){
      const beam=beams[i-1].u,progress=beam.reach.value;
      halo.visible=progress>0&&alive>0;
      if(!halo.visible){bulb.intensity=0;continue;}
      // Carry the same six hot points from the moving wavefront into
      // each mirror. Only the contact itself emits a full strength flash.
      halo.position.lerpVectors(path[i-1],path[i],progress);
      u.origin.value.copy(halo.position);
      across(i-1,progress,u.stride.value).multiplyScalar(beam.spacing.value);
      const age=t-arrivals[i],touch=ramp(-.045,0,age);
      const landing=touch*Math.exp(-Math.max(0,age)*14);
      const impact=landing*(i===1||i===last?1:.33)+1.29*releaseAt(t,i);
      u.charge.value=chargeAt(t,i);u.burst.value=impact*1.6;
      const level=alive*ramp(0,.09,progress)*(i===last?.62+.48*pulse:i===1?.025+.975*touch:1);
      u.power.value=level*(.51+.21*touch+.1*kick+.51*impact+.51*u.charge.value);
      bulb.position.copy(halo.position).addScaledVector(normals[i],.56*touch);bulb.position.z+=inside?-.69:.69;
      bulb.intensity=u.power.value*(i===last?4:14);
    }
    const output=gl.getRenderTarget();
    gl.setRenderTarget(target);gl.render(world,cam);gl.setRenderTarget(plate);gl.render(scene,cam);
    // Project after the camera recoil. Only the entrance hit launches a wave.
    const age=(t-lensHit)/.33;
    if(age>0&&age<1){
      const contact=shock.value.copy(path[1]).project(cam);
      through.copy(path[2]).project(cam);
      acrossBeam.value.set((through.y-contact.y)*H,(contact.x-through.x)*W).normalize();
      contact.set((1+contact.x)*W/2,(1+contact.y)*H/2,age);
    }else shock.value.z=0;
    gl.setRenderTarget(output);gl.render(composite,cam);
  };
}
