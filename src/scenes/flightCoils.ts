import * as T from 'three';
import { lerp, smooth } from '../util';

export function coilSpark() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d')!;
  c.translate(64,64);
  const corona=c.createRadialGradient(0,0,0,0,0,64);
  corona.addColorStop(0,'#fff9e1');corona.addColorStop(.31,'#ffcd7c61');corona.addColorStop(1,'#ffb15800');
  c.fillStyle=corona;c.fillRect(-64,-64,128,128);
  c.fillStyle='#fffce8';c.beginPath();c.moveTo(0,-35);
  for(let i=0;i<4;i++){c.quadraticCurveTo(4,-4,35,0);c.rotate(Math.PI/2);}
  c.fill();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

// A single strip from the moving colour lane to the circular sweep. The
// spark draws the front first; the back only unhooks once the arc has formed.
export function coilStrand(parent:T.Group,color:string,spark:T.Texture) {
  const group=new T.Group(),steps=128;
  const strip=new T.PlaneGeometry(1,1,1,steps),geo=new T.InstancedBufferGeometry();
  const pos=strip.getAttribute('position'),uv=strip.getAttribute('uv');
  const width=new T.BufferAttribute(new Float32Array(pos.count*3),3);
  geo.setIndex(strip.index);geo.setAttribute('position',pos);geo.setAttribute('uv',uv);
  geo.setAttribute('widthAxis',width);geo.instanceCount=6;
  const centre=new T.Vector3(),pole=new T.Vector3();
  const dye=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    uniforms:{ink:{value:new T.Color(color)},opacity:{value:1},centre:{value:centre},pole:{value:pole},
      phase:{value:0},radius:{value:1}},
    vertexShader:`
      attribute vec3 widthAxis;
      uniform vec3 centre,pole,ink;
      uniform float phase,radius;
      varying vec2 edge;
      varying float fibre;
      float rand(float n){return fract(sin(n*12.76+dot(ink,vec3(3.,6.,9.)))*4283.1);}
      void main(){
        edge=uv;fibre=-1.;
        vec3 p=position,across=widthAxis;
        if(gl_InstanceID>0){
          // A loose filament loses centripetal acceleration. Its separation
          // from the parent strand grows quadratically with flight time.
          float i=float(gl_InstanceID),h=rand(i),k=rand(i+7.);
          float age=uv.y-.015-.13*h+max(0.,phase-.82)*(.14+.26*k);
          float v=clamp(age/(.25+.51*k),0.,1.);
          float spread=v*v*(.24+.54*h);
          vec3 arm=p-centre;
          vec3 radial=normalize(arm-pole*dot(arm,pole)+vec3(.00001));
          float wave=.045*v*sin(11.*v+6.*h-5.*phase);
          p+=radius*(radial*(spread+wave)+pole*(k-.5)*v*.63);
          fibre=smoothstep(0.,.12,v)*(1.-smoothstep(.53,1.,v))*smoothstep(.08,.4,phase);
          fibre*=.68+.31*h;
          float z=abs((viewMatrix*vec4(p,1.)).z);
          across=widthAxis/max(.00001,length(widthAxis))*z*(1.65+1.6*k)/(540.*projectionMatrix[1][1]);
        }
        gl_Position=projectionMatrix*viewMatrix*vec4(p+across*uv.x,1.);
      }`,
    fragmentShader:`
      varying vec2 edge;
      varying float fibre;
      uniform vec3 ink;
      uniform float opacity;
      void main(){
        float u=abs(edge.x),aa=clamp(fwidth(u),.005,.46);
        float mainLine=1.-smoothstep(.57-aa,.57+aa,u);
        float filament=1.-smoothstep(.05,.05+aa,abs(edge.x-.84));
        float energy=exp(-90.*edge.y);
        vec3 dye=ink*(1.-.36*u)+.19*exp(-26.*abs(edge.x+.35));
        dye+=.58*exp(-8.*u)*(1.-smoothstep(.1,.4,edge.y));
        gl_FragColor=vec4(mix(dye,vec3(1.,.98,.88),energy),opacity*max(mainLine,.76*filament));
        if(fibre>=0.)gl_FragColor=vec4(ink+.31*exp(-6.*u),opacity*fibre*exp(-3.65*u*u));
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(geo,dye);mesh.frustumCulled=false;
  const tip=new T.Sprite(new T.SpriteMaterial({map:spark,blending:T.AdditiveBlending,depthWrite:false}));
  tip.renderOrder=2;group.add(mesh,tip);parent.add(group);
  const points=Array.from({length:steps+1},()=>new T.Vector3());
  const toEye=new T.Vector3(),side=new T.Vector3(),offset=new T.Vector3(),velocity=new T.Vector3();
  const tangent=new T.Vector3(),axisX=new T.Vector3(),axisY=new T.Vector3();
  function draw(camera:T.PerspectiveCamera,gate:T.Matrix4,root:T.Vector3,pull:T.Vector3,
    radius:number,start:number,sweep:number,progress:number,opacity:number) {
    const release=Math.max(0,progress-.73),loose=smooth(release/.43);
    const kick=.086*Math.sin(9*release)*Math.exp(-3.1*release)*smooth(release/.14);
    const front=smooth(progress)+kick,back=.087*loose;
    const size=radius*gate.getMaxScaleOnAxis();
    centre.setFromMatrixPosition(gate);pole.setFromMatrixColumn(gate,2).normalize();
    axisX.setFromMatrixColumn(gate,0).multiplyScalar(radius);axisY.setFromMatrixColumn(gate,1).multiplyScalar(radius);
    const orbit=(out:T.Vector3,a:number)=>out.copy(centre).addScaledVector(axisX,Math.cos(a)).addScaledVector(axisY,Math.sin(a));
    // Solve the damped displacement from a circular guide along the strand.
    // At u=0 both position and velocity match the moving ribbon. The free end
    // overshoots and springs back, with a delayed pulse when the root lets go.
    const drag=5.9,frequency=5.7+.33*radius;
    offset.subVectors(root,orbit(tangent,start));
    tangent.copy(axisX).multiplyScalar(-Math.sin(start)*sweep).addScaledVector(axisY,Math.cos(start)*sweep);
    velocity.subVectors(pull,root).multiplyScalar(2.3).sub(tangent).addScaledVector(offset,drag).divideScalar(frequency);
    for(let i=0;i<=steps;i++){
      const u=lerp(back,front,i/steps),a=start+sweep*u;
      const p=orbit(points[i],a),decay=Math.exp(-drag*u)*(1-loose);
      const age=Math.max(0,progress-.26-.53*u);
      const spring=.16*Math.sin(age*10)*Math.exp(-4.7*age)*smooth(u/.35)*smooth(age/.13);
      p.lerp(centre,-spring).addScaledVector(offset,decay*Math.cos(frequency*u))
        .addScaledVector(velocity,decay*Math.sin(frequency*u));
      p.addScaledVector(pole,size*.095*Math.sin(6*u-4*progress)*Math.sin(Math.PI*u)*smooth(u/.19));
    }
    for(let i=0;i<=steps;i++){
      const p=points[i],u=lerp(back,front,i/steps);
      const w=size*lerp(.015,.063,smooth((u-.13+.19*loose)/.36)*smooth((progress-.19)/.53));
      const taper=lerp(.12,1,smooth(i/9));
      toEye.subVectors(camera.position,p);
      side.subVectors(points[Math.min(steps,i+1)],points[Math.max(0,i-1)]).cross(toEye).setLength(w*taper);
      pos.setXYZ(2*i,p.x,p.y,p.z);pos.setXYZ(2*i+1,p.x,p.y,p.z);
      width.setXYZ(2*i,side.x,side.y,side.z);width.setXYZ(2*i+1,side.x,side.y,side.z);
      uv.setXY(2*i,-1,front-u);uv.setXY(2*i+1,1,front-u);
    }
    pos.needsUpdate=uv.needsUpdate=width.needsUpdate=true;
    dye.uniforms.radius.value=size;dye.uniforms.phase.value=progress;
    dye.uniforms.opacity.value=opacity*smooth(progress/.09);
    tip.position.copy(points[steps]);tip.material.opacity=dye.uniforms.opacity.value;
    tip.material.rotation=start+sweep*front;
    tip.scale.setScalar(size*lerp(.16,.39,smooth(progress)));
  }
  return {group,draw};
}
