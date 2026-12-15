import * as T from 'three';
import type { Ctx } from '../draw';
import type { rhythm } from '../rhythm';
import { six, tau } from '../spectrum';
import { diamond } from '../starFlight';
import { ramp } from '../sugar/design';
import { hash2, lerp, W, H } from '../util';
import { returnAngle } from './camera';
import { drawBack,lensHit,snapAt } from '../lithography/path';
import { pressure } from './pressure';
import { railAt,ribbon } from './ribbon';
import { abrasion } from './abrasion';
import { impactFrames } from './impact';
import { Facets } from './geometry';

// The last windings open on the camera side. Each cassette has a short strip
// of lit ceramic, a dark inside wall, and individually machined pole faces.
function guideway(root:T.Group){
  const f=new Facets();
  for(let j=0;j<108;j++){
    const a=tau*j/108,b=a+tau/108;
    if(Math.sin(a)>.55)continue;
    const key=j%9===0;
    f.step(a,b,2.7,3.67,-.23,.37,'#40455e');
    f.step(a,b-.002,2.69,2.84,.14,.08,'#e9f7ff',.43);
    f.step(a,b-.007,2.84,3.4,.14,.19,key?'#ff672f':'#545675');
    f.step(a,b,2.67,2.73,-.16,.103,six[Math.floor(j/18)],1.7);
    f.step(a,b,2.95,3.11,-.74,.049,'#b9c6ed',.7);
    if(key)f.step(a,b,2.52,3.27,.33,.07,'#ffdda1');
  }
  const g=f.geometry();g.rotateX(Math.PI/2);
  // Trace only the physical creases of each cassette, without the
  // triangulation across its face. Wire and shell share the same bay.
  const edges=new T.EdgesGeometry(g,12),points=edges.getAttribute('position');
  const colors=[];
  for(let i=0;i<points.count;i+=2){
    const radius=Math.hypot(points.getX(i),points.getY(i));
    const ink=radius<2.716?'#ff6244':radius>3.34?'#6a70d5':'#a5ccff';
    const rgb=new T.Color(ink).toArray();colors.push(...rgb,...rgb);
  }
  edges.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const frames=Array.from({length:19},()=>{
    const bay=new T.Group();root.add(bay);
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,forceSinglePass:true,
      polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
    const shell=new T.Mesh(g,mat);shell.renderOrder=-2;
    const wire=new T.LineSegments(edges,new T.LineBasicMaterial({vertexColors:true,depthWrite:false,transparent:true}));
    wire.renderOrder=-1;bay.add(shell,wire);return {bay,shell,wire};
  });
  return (t:number,travel:number,spread:number,kick:number)=>{
    const move=travel/3.72;
    frames.forEach(({bay,shell,wire},i)=>{
      const id=Math.floor(move)-6+i,z=(move-id)*3.72;
      // A wave of exposed edges runs out along the tube, followed by a
      // second wave that erases the rings. Use continuous depth at wraps.
      const phase=t-z*.022,peel=ramp(177.35,179.97,phase),fade=ramp(181.94,183.73,phase);
      bay.visible=fade<1;if(!bay.visible)return;
      bay.position.z=z;
      bay.rotation.z=(1-spread)*1.047*((id+9)%6-3)+.06*Math.sin(id*2);
      bay.scale.setScalar(1+spread*.65);
      shell.visible=peel<1;
      shell.material.color.setScalar((.88+.34*kick)*(1-.81*spread)*(1-.59*Math.sin(Math.PI*spread)));
      shell.material.opacity=1-peel;shell.material.depthWrite=peel<.58;
      wire.visible=peel>0;
      wire.material.opacity=peel*(1-fade)*(.38+.13*kick);
    });
  };
}

// A short piece of the actual stellarator, expressed in camera coordinates.
// Blend *positions* into the straight run before swinging to a profile view.
// The input cross-section is the ride=1 form of field.ts, including spin.
function strands(world:T.Group){
  const uniforms={torus:{value:new T.Matrix4()},rail:{value:new T.Matrix4()},
    inks:{value:six.map(hex=>new T.Color(hex))},spin:{value:0},head:{value:0},
    pull:{value:0},focus:{value:0},hit:{value:0},travel:{value:0},shine:{value:0}};
  const geom=new T.BufferGeometry(),pts=[],ids=[];
  const sides=12,n=512;
  for(let i=0;i<6;i++)for(let j=0;j<=n;j++)for(let k=0;k<=sides;k++){
    const a=pts.length/3;
    pts.push((j-176)*.098,k*tau/sides,i);
    if(k<sides&&j<n)ids.push(a,a+1,a+sides+1,a+1,a+sides+2,a+sides+1);
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));geom.setIndex(ids);
  for(const glow of [false,true]){
    const material=new T.ShaderMaterial({side:T.DoubleSide,transparent:glow,depthWrite:!glow,
      blending:glow?T.AdditiveBlending:T.NormalBlending,uniforms,defines:{HALO:glow?1:0},
      vertexShader:`uniform mat4 torus,rail;
        uniform float spin,head,pull,focus,travel,hit,shine;
        varying vec3 v; varying float rim,across;
        void main(){
          v=position; float d=v.x,i=v.z,a=head+clamp(d,-1.,7.)*.1;
          float b=3.*a+.32*sin(5.*a)+spin,s=(2.5-i)*.351*.64,h=.1742*cos(a*6.+spin*2.+.69*i);
          float radius=.113*(1.+.09*hit)*(HALO==1?3.9:1.);
          vec2 N=vec2(sin(v.y),cos(v.y));
          vec3 radial=vec3(sin(a),0.,cos(a));
          vec3 P=radial*(9.33+1.24*cos(5.*a)+s*sin(b)+h*cos(b)+radius*N.x);
          P.y=1.3*sin(5.*a)+s*cos(b)-h*sin(b)-.22+radius*N.y;
          vec3 p=(torus*vec4(P,1.)).xyz;
          p.z-=d-clamp(d,-1.,7.);
          float field=1.-focus;
          float phi=.58*d+travel*.14+i*.13;
          vec2 coil=field*vec2(.55*sin(phi),.27*cos(phi*1.4));
          // Flatten the spinning cords into adjoining strips. Only spread
          // them along the local colour axis, keeping the edge-on depth thin.
          float fan=focus;
          float pitch=mix(.214,.108,focus)*(1.-shine*.58)+fan*.26;
          float theta=1.5707963*fan;
          vec2 axis=vec2(-sin(theta),cos(theta));
          vec2 layer=axis*pitch*(2.5-i);
          vec2 crossSection=coil+vec2(.047*field*sin(i+phi),0.)+layer;
          float width=radius*mix(1.,.57,focus)*(1.-shine*.48)*(1.-.47*fan);
          float pack=smoothstep(.0,.36,focus);
          float halfBand=pitch*(HALO==1?.72:.535);
          across=dot(N,axis);
          vec2 offset=N*width+axis*across*pack*max(0.,halfBand-width);
          vec3 q=(rail*vec4(crossSection+offset,-d,1.)).xyz;
          float straight=max(pull,smoothstep(4.,11.,abs(d)));
          vec3 view=mix(p,q,straight);
          vec3 normal=mix(mat3(torus)*(radial*N.x+vec3(0.,N.y,0.)),mat3(rail)*vec3(N,0.),straight);
          rim=abs(dot(normalize(normal),normalize(-view)));
          gl_Position=projectionMatrix*vec4(view,1.);
        }`,
      fragmentShader:`uniform vec3 inks[6]; uniform float travel,hit,focus,shine;
        varying vec3 v; varying float rim,across;
        void main(){
          vec3 base=inks[int(v.z+.5)];
          float stroke=fract(v.x*.178+travel*(.201+.009*v.z)+v.z*.37);
          float flare=pow(1.-stroke,17.)+.16*step(.975,fract(v.y*1.9+v.x*.024));
          float white=shine*(1.-smoothstep(.4,2.7,abs(v.z-2.5)));
          // Stagger the optical pulses on each ray. A hard leading edge
          // travels towards the lens with a softer wake on the far side.
          float lane=fract(v.x*.125+travel*.128+v.z*.413);
          float pulse=focus*pow(1.-lane,6.);
          float fan=focus;
          float filament=pow(.5+.5*cos(9.*v.y+.35*v.x),15.);
          float grain=pow(.5+.5*cos(across*49.+v.z*1.41),18.);
          float flash=pow(1.-fract(v.x*.35+travel*.32+v.z*.33+floor(across*8.)*.72),8.);
          float streak=grain*(.04+.5*flash)+.16*pow(abs(across),9.);
          #if HALO
            gl_FragColor=vec4(base,(.12+.08*hit+.19*flare+.35*pulse)*rim*rim);
          #else
            vec3 color=base*(.56+rim*.58)+vec3(.17*flare+.043*hit+.06*focus+white*.92);
            color=mix(color,base*(1.15-.23*across*across)+vec3(.016+.055*flare+streak),fan);
            color+=vec3(.94,.99,1.)*(pulse*(.93-.55*fan)+.24*filament*focus*(1.-.65*fan));
            gl_FragColor=vec4(color,1.);
          #endif
          #include <colorspace_fragment>
        }`});
    const mesh=new T.Mesh(geom,material);mesh.frustumCulled=false;world.add(mesh);
  }
  return uniforms;
}

function tracers(root:T.Group){
  const p=[],colors=[];
  for(let j=0;j<846;j++){
    const a=hash2(j,19)*tau,r=.38+4.98*hash2(j,58)**2,z=hash2(j,127)*24;
    const col=new T.Color(j%5?six[j%6]:'#fff4c2');
    for(const k of [0,1]){
      p.push(r*Math.cos(a),r*Math.sin(a),z-k*(.085+hash2(j,11)**5*4.3));
      colors.push(...col.clone().multiplyScalar(k?.02:1.5).toArray());
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mat=new T.LineBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
  const sheets=[-2,-1,0,1].map(()=>{const lines=new T.LineSegments(g,mat);root.add(lines);return lines});
  return (travel:number,focus:number)=>{
    mat.opacity=.56+.21*focus;
    sheets.forEach((g,i)=>{g.position.z=(i-3)*24+travel%24;g.scale.y=1-.42*focus});
  };
}

// Share one particle clock across the flash, the edit and the entrance
// lens. Once the camera banks, the origin is the projected beam front.
export function inletStreaks(c:Ctx,t:number,kick:number,x:number,y:number,angle:number,radius:number){
  const fade=1-ramp(188.29,188.46,t);
  if(!fade)return;
  const lock=ramp(lensHit-.13,lensHit,t),age=t-lensHit;
  const sprint=ramp(187.316,187.68,t),rise=Math.max(0,Math.min(t,lensHit)-187.316);
  const time=t-186.099+2.75*rise*(rise+2*Math.max(0,age));
  const tight=ramp(187.03,187.44,t)*(1-ramp(187.48,187.705,t));
  c.save();c.translate(x,y);c.rotate(angle);c.globalCompositeOperation='lighter';
  for(let j=0;j<134;j++){
    const k=hash2(j,11),v=hash2(j,7),u=hash2(j,17),side=j%2?1:-1;
    const length=(68+v*v*546)*(1+.57*sprint),wide=j%4===1;
    const speed=5200+6150*v;
    const progress=(time*speed/3420+u)%1;
    const dx=2730-progress*3420-x;
    const h=(wide?102+398*k*k:12+148*k*k)*(1-.52*tight)+radius;
    const altitude=side*(h+(4+8*kick)*Math.sin(time*82+31*v));
    const slope=side*(wide?.04+.06*v:.008+.024*v)*lock;
    const stop=lock*Math.max(0,Math.min(1,(dx+length)/length));
    const tip=lerp(dx,Math.max(dx,0),lock),tail=dx+length;
    if(tail<=tip)continue;
    const opacity=fade*(wide?.39:.82)*(.29+.7*v)*(1-.48*k)*(1-lock+stop);
    const color=j%3===0?'#fff0dc':six[side>0?4:0];
    c.globalAlpha=opacity;
    c.strokeStyle=color;c.lineWidth=.72+2.22*k*k;
    c.beginPath();c.moveTo(tip,altitude+slope*tip);c.lineTo(tail,altitude+slope*tail);c.stroke();
    if(j%4===0&&(!lock||dx>=0))diamond(c,tip,altitude+slope*tip,3+5*v,slope,color,3.2);
  }
  // The star is the end of the beam. Only its brightness and apparent
  // radius change during the chase, never its position relative to the tip.
  const charge=ramp(186.53,187.38,t),tension=drawBack(t);
  const snap=ramp(snapAt,lensHit-.02,t);
  const burst=ramp(-.02,0,age)*(1-ramp(0,.12,age));
  const star=1-ramp(.006,.102,age);
  if(star>0){
    const size=(97-47*charge+44*sprint+.32*radius+14*kick+111*burst-25*tension)*star;
    c.save();
    const glow=c.createRadialGradient(0,0,0,0,0,size*3.31);
    glow.addColorStop(0,'#fff8e9');glow.addColorStop(.21,'#ff776b81');glow.addColorStop(1,'#6333ff00');
    c.globalAlpha=star;c.fillStyle=glow;c.fillRect(-size*4,-size*4,size*8,size*8);
    // Streamlines peel away from the accelerated tip. Their width follows
    // the projected colour spread rather than a fixed screen-space strip.
    for(let j=0;j<24;j++){
      const k=hash2(j,83),v=hash2(j,9),side=j%2?1:-1;
      const strand=side*(32+174*k)*(1-.81*tight+.28*sprint);
      c.globalAlpha=star*(.21+.56*v)*ramp(186.39,186.7,t);
      c.lineWidth=1.3+3*k;c.strokeStyle=six[j%6];c.beginPath();c.moveTo(0,0);
      c.bezierCurveTo(192,strand,252+167*v,strand*.47,1300,strand*(1.22+.34*Math.sin(j+time*18)));c.stroke();
    }
    c.globalAlpha=star;
    diamond(c,0,0,size*.97,0,'#ffaf77',1.53+.38*sprint+.92*snap*(1-burst));
    diamond(c,0,0,size*.77,0,'#fffdea',1.72+sprint*.44);
    diamond(c,0,0,size*.17,0,'#fffcea',8+3*sprint+22*burst);
    c.restore();
  }
  if(age>=0&&age<.39){
    // Material thrown back from the lens travels against the approaching beam.
    for(let i=0;i<124;i++){
      const k=hash2(i,23),v=hash2(i,12),p=age/(.105+.283*v);
      if(p>=1)continue;
      const a=2.77*(hash2(i,29)-.5),d=(64+574*k)*(1-(1-p)**3);
      const dx=Math.cos(a)*d,dy=Math.sin(a)*d;
      c.globalAlpha=(1-p)**1.35;c.strokeStyle=i%3?six[i%6]:'#fff7d9';c.lineWidth=1+3*v;
      c.beginPath();c.moveTo(dx,dy);c.lineTo(dx*(.72+.27*p),dy*(.72+.27*p));c.stroke();
    }
  }
  c.restore();
}

// As the field collimates, the last streaks skim the two edges of the beam.
// Keep the white core narrow so there is colour on either side of the flare.
function corona(c:Ctx,t:number,roll:number,flow:number,r:ReturnType<typeof rhythm>){
  const heat=ramp(179.84,180.91,t),pinch=ramp(184.69,186.32,t);
  if(!heat)return;
  c.save();c.translate(W/2,H/2);c.rotate(-roll);c.globalCompositeOperation='lighter';
  const height=155+66*r.kick;
  const band=c.createLinearGradient(0,-height,0,height);
  for(const [q,col] of [[0,'#ff133500'],[.36,'#ff4b3636'],[.5,'#fff8cf75'],[.67,'#6950ff38'],[1,'#4467ff00']] as const)
    band.addColorStop(q,col);
  c.globalAlpha=heat*(.24+.71*pinch);c.fillStyle=band;c.fillRect(-1200,-height,2400,height*2);
  // Collapse the outgoing glint into the line on the first kick. The new
  // front approaches from the right while the vocal is still on screen.
  const close=ramp(186.048,186.15,t);
  if(t<186.099)for(let j=0;j<72;j++){
    const h=hash2(j,7),k=hash2(j,11),sign=j%2?1:-1;
    const x=((flow*(.022+.041*h)+hash2(j,17))%1)*2830-1450;
    const y=sign*((81-52*pinch)+k*k*149)*(1+.14*r.snare)+(3+9*r.kick)*Math.sin(flow*1.57+31*k);
    c.globalAlpha=heat*(.35+.62*pinch)*(1-k*.78);
    const color=j%3===0?'#fff0dc':six[sign>0?4:0];
    c.fillStyle=color;c.fillRect(x-76-h*h*650,y,76+h*h*650,.9+2.7*k);
    if(j%4===0)diamond(c,x,y,4+6*h,0,color,2.9);
  }
  const spot=ramp(185.83,186.48,t)*2120-1050;
  const glow=c.createRadialGradient(spot,0,0,spot,0,327);
  glow.addColorStop(0,'#fff8e9');glow.addColorStop(.21,'#ff776b81');glow.addColorStop(1,'#6333ff00');
  c.globalAlpha=pinch*ramp(185.73,186.09,t)*(1-close);c.fillStyle=glow;c.fillRect(spot-330,-330,660,660);
  if(close<1)diamond(c,spot,0,(112+48*r.kick)*(1-close),0,'#ffe2b4',5.3);
  c.restore();
  if(t>=186.099&&t<186.44)inletStreaks(c,t,r.kick,858-(t-186.44)*4420,H/2,-roll,13);
}

export const runout=(t:number)=>ramp(174.63,175.53,t);
// Integrate smoothstep once. The camera reaches cruise at 178 and keeps
// that speed while the view swings from the beam axis to broadside.
export function beamMotion(t:number){
  const a=t-174.63,duration=178-174.63,q=Math.min(1,Math.max(0,a/duration));
  const travel=12.4*a+19.6*(duration*q**3*(1-.5*q)+Math.max(0,t-178));
  const focus=ramp(175.48,176.92,t),flare=ramp(184.21,186.44,t);
  return {travel,focus,flare};
}
export function accelerator(){
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(91,W/H,.047,155);
  const rail=new T.Group(),jet=new T.Group(),cords=new T.Group();
  scene.background=new T.Color('#080b1b');scene.fog=new T.FogExp2('#161530',.059);scene.add(rail,jet,cords);
  const guide=guideway(rail),dust=tracers(rail),u=strands(cords),sheet=ribbon(jet),titles=pressure(jet),flash=impactFrames();
  const direction=new T.Vector3(),forward=new T.Vector3(0,0,-1);
  return (c:Ctx,gl:T.WebGLRenderer,cam:T.PerspectiveCamera,t:number,phase:number,r:ReturnType<typeof rhythm>)=>{
    const {travel,focus,flare}=beamMotion(t);
    eye.fov=lerp(cam.fov,83-19*ramp(177.09,178.56,t)+8*ramp(178.83,180.77,t)+6*flare-1.64*r.kick,focus);
    eye.updateProjectionMatrix();
    const frame=railAt(t,H/2*eye.projectionMatrix.elements[5],travel,focus,flare,r.kick);
    const {turn,side,ox,oy,roll,focal}=frame;
    const distance=2.22+.34*Math.sin(2.7*(t-174.63))*(1-flare);
    jet.rotation.z=roll;
    rail.quaternion.setFromUnitVectors(forward,direction.set((ox-W/2)/focal,(H/2-oy)/focal,-1).normalize());
    rail.rotateZ(.50*turn+side*(t-179)*.16);
    rail.rotateOnWorldAxis(forward,-roll);
    rail.position.set(1.95*turn*(1-side),lerp(-.88+.15*focus,-.48,turn)*(1-side),-lerp(.19+.41*turn,distance,side));
    rail.position.applyAxisAngle(forward,-roll);
    rail.updateMatrixWorld();guide(t,travel,.34*focus+.35*turn+.31*side,r.kick);dust(frame.flow,focus);
    cords.visible=frame.open<1;
    u.rail.value.copy(rail.matrixWorld);u.torus.value.copy(cam.matrixWorldInverse);
    const align=ramp(175.74,175.99,t);
    u.pull.value=lerp(ramp(174.95,176.73,t),1,align);u.focus.value=lerp(focus,1,align);u.spin.value=phase;u.head.value=returnAngle(t);
    u.travel.value=travel;u.shine.value=.075*focus;u.hit.value=r.kick;
    const type=titles(frame,r);sheet(frame,type.cast);
    // During the dissolve keep IN on top of both sides of the splice.
    // Once the tunnel fills the frame the same meshes draw in one pass.
    const dissolve=runout(t);
    if(dissolve<1){
      jet.visible=false;gl.render(scene,eye);jet.visible=true;
      c.save();c.globalAlpha=dissolve;c.drawImage(gl.domElement,0,0);c.restore();
      gl.render(jet,eye);
    }else gl.render(scene,eye);
    c.drawImage(gl.domElement,0,0);
    corona(c,t,roll,frame.flow,r);
    abrasion(c,frame,type);
    flash(c,gl,frame);
  };
}
