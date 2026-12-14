import * as T from 'three';
import { kit, plate, iron, coal, ice, warm, steel, white } from '../reactor/works';
import { PI, cos, sin, ramp } from '../sugar/design';
import { hash2 } from '../util';
import { arcY, unitX, unitY, dock, paperTravel } from './path';

function arc(r:number,a:number){return new T.Vector2(unitX*r*cos(a),arcY+unitY*r*sin(a));}
function sector(outer:number,inner:number){
  const shape=new T.Shape();
  for(let i=0;i<=96;i++){
    const p=arc(outer,i*PI/96);if(!i)shape.moveTo(p.x,p.y);else shape.lineTo(p.x,p.y);
  }
  for(let i=96;i>=0;i--){const p=arc(inner,i*PI/96);shape.lineTo(p.x,p.y);}
  shape.closePath();return shape;
}

// Both paper faces share the original printed registration and UVs. The
// punched-out sector has its own thickness, so the camera can pass through it.
function dieCut(parent:T.Group,map:T.Texture){
  const blank=new T.Shape();blank.moveTo(-4,-2.25);blank.lineTo(-4,2.25);
  blank.lineTo(4,2.25);blank.lineTo(4,-2.25);blank.closePath();
  const cut=sector(152,92);blank.holes.push(cut);
  const print=new T.MeshBasicMaterial({map,fog:false});
  const edge=new T.MeshBasicMaterial({color:'#b2a894'});
  function solid(shape:T.Shape){
    const geo=new T.ExtrudeGeometry(shape,{bevelEnabled:false,depth:.036});
    const uv=geo.getAttribute('uv'),pos=geo.getAttribute('position');
    for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getX(i)/8,.5+pos.getY(i)/4.5);
    const mesh=new T.Mesh(geo,[print,edge]);parent.add(mesh);mesh.position.z=-.036;return mesh;
  }
  solid(blank);const scrap=solid(cut);
  // The failed scan draws the die line on the waste, so the arc falls
  // away with the slug instead of sticking to the opening.
  const guide=new T.Mesh(new T.ShapeGeometry(sector(151,93)),new T.ShaderMaterial({
    uniforms:{sweep:{value:0}},
    vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float sweep;varying vec2 p;void main(){
      vec2 d=vec2(p.x/${unitX},(p.y+${-arcY})/${unitY});
      float a=atan(max(0.,d.y),d.x)/3.14159265, i=a*44.;
      if(a>sweep)discard;
      vec3 colour=vec3(.035,.072,.108);
      if(abs(length(d)-122.)<21. && abs(fract(i)-.5)<.283)
        colour=mod(floor(i),5.)<1.?vec3(1.,.314,.107):vec3(.34,.48,.55);
      if(sweep-a<.035)colour=vec3(.5,1.,1.);
      gl_FragColor=vec4(colour,1.);
    }`
  }));
  guide.position.z=.037; scrap.add(guide);
  const rim=new T.Group();parent.add(rim);const marks=kit(rim);
  for(let i=0;i<58;i++){
    const a=(i+.5)*PI/58,p=arc(86,a),q=arc(152,a);
    marks.box(p.x,p.y,.003,.009,.016,.003,i%5?coal:warm,true,0,0,a);
    marks.box(q.x,q.y,-.02,.004,.009,.012,'#e5dbc5',true,0,0,a);
  }
  marks.finish();
  const chips=new T.InstancedMesh(new T.BoxGeometry(.015,.037,.007),new T.MeshBasicMaterial({color:white}),86);
  parent.add(chips);chips.frustumCulled=false;
  const chip=new T.Object3D();
  const knife=new T.Group();parent.add(knife);const teeth=kit(knife);
  for(let i=0;i<28;i++){
    const a=(i+.5)*PI/28;
    for(const r of [96,148]){
      const p=arc(r,a);teeth.box(p.x,p.y,0,.028,.109*r*unitX,.069,i%4?iron:warm,true,0,0,a);
    }
  }
  teeth.finish();
  return (t:number)=>{
    const score=ramp(121.946,122.134,t),fall=ramp(122.134,122.62,t);
    guide.visible=t>120.029;guide.material.uniforms.sweep.value=1.06*ramp(120.029,120.375,t);
    rim.visible=chips.visible=t>122.125;
    knife.visible=score>0&&fall<.55;knife.position.z=-.186+.199*score-.51*fall;
    scrap.position.set(-.83*fall,-2.8*fall,-.036-1.54*fall);scrap.rotation.x=1.62*fall;
    scrap.visible=fall<1;
    if(!chips.visible)return;
    for(let i=0;i<chips.count;i++){
      const u=hash2(i,16),v=hash2(i,3),a=u*PI,d=Math.max(0,t-122.117-.102*u);
      const p=arc(i%2?151:92,a),s=1-ramp(.16,.37+.22*v,d);
      chip.position.set(p.x+d*(v-.5)*3.2,p.y+d*(1.65*sin(i)+1.1)-d*d*4,d*(.22+1.72*v)-d*d*2);
      chip.scale.setScalar(s);chip.rotation.set(d*i,d*17,i+d*10);chip.updateMatrix();chips.setMatrixAt(i,chip.matrix);
    }
    chips.instanceMatrix.needsUpdate=true;
  };
}

function scanner(root:T.Group){
  const base=new T.Group(),bar=new T.Group(),counter=new T.Group();root.add(base,bar,counter);
  const k=kit(base),beam=kit(bar),index=kit(counter);
  const grippers:T.Group[]=[];
  for(const s of [-1,1]){
    k.box(0,2.62*s,-.34,9.04,.58,.56,iron,true);
    k.box(0,2.39*s,-.062,8.93,.08,.06,steel,true);
    for(let j=-13;j<=13;j++)k.box(.332*j,s*2.63,-.048,.18,.092,.02,j%5?steel:white,true);
    for(const [w,h,d,z,col] of [[.8,.47,.25,.21,coal],[.69,.4,.13,.36,steel],[.62,.33,.07,.46,iron],[.38,.22,.02,.505,ice]] as const)
      beam.box(0,s*2.37,z,w,h,d,col,true);
    const claw=new T.Group();root.add(claw);grippers.push(claw);const block=kit(claw);
    block.box(0,0,.1,.51,1.76,.28,coal,true);
    block.box(-s*.15,0,.215,.17,1.59,.11,steel,true);
    for(let j=-3;j<=3;j++)block.box(0,.199*j,.26,.14,.083,.02,warm,true,0,0,-.38);
    block.finish();
  }
  k.finish();
  beam.box(0,0,.039,.098,4.55,.028,iron,true);beam.box(-.019,0,.065,.042,4.55,.02,ice,true);
  beam.finish();
  const beamGlow=new T.Mesh(new T.PlaneGeometry(.83,4.64),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 p;void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){float halo=exp(-abs(p.x-.48)*9.);gl_FragColor=vec4(.17,.98,1.,halo*.55);}`
  }));beamGlow.position.z=.091;bar.add(beamGlow);
  const gleams=Array.from({length:5},(_,i)=>{
    const flash=new T.Mesh(new T.PlaneGeometry(.92,.37),new T.MeshBasicMaterial({
      color:'#affbff',transparent:true,blending:T.AdditiveBlending,depthWrite:false
    }));
    flash.position.set((-419+167*i)*unitX,-318*unitY,.013);root.add(flash);
    const tick=new T.Mesh(new T.PlaneGeometry(.87,.035),new T.MeshBasicMaterial({color:'#fcffec'}));
    tick.position.set(0,.16,.005);flash.add(tick);
    return flash;
  });
  // Mechanical readout sits directly over the sixth ink well.
  counter.position.set(416*unitX,-319*unitY,.119);
  index.box(0,0,0,1.2,.604,.057,warm,true);index.box(0,0,.043,1.08,.484,.044,coal,true);
  index.box(0,.57,.05,.068,.61,.047,warm,true);index.finish();
  plate(counter,'06',.49,.32,white).position.z=.076;
  const digits=plate(counter,'05/06',2.18,1.04,warm);digits.position.set(-.27,1.29,.073);
  return (t:number)=>{
    const scan=ramp(119.047,120.029,t),clear=ramp(120.839,121.331,t);
    const arm=ramp(119.91,120.029,t)*(1-ramp(120.93,121.156,t));
    bar.position.x=-4.26+6.843*scan+2.77*clear;bar.visible=clear<1;
    gleams.forEach(light=>{
      const d=bar.position.x-light.position.x;
      light.visible=d>-.49&&t<120.91;
      light.material.opacity=.53*Math.exp(-d*d*2.3)+.065;
      light.scale.x=ramp(-.49,.41,d)*(1-ramp(120.77,120.91,t));
    });
    counter.visible=arm>.16;counter.scale.set(.72+.28*arm,arm,1);
    digits.scale.y=ramp(119.913,120.029,t)+.08*sin(PI*ramp(120.029,120.2,t));
    for(let i=0;i<2;i++)grippers[i].position.x=(2*i-1)*(4.82-.79*ramp(118.732,119.083,t));
  };
}

function reject(root:T.Group){
  const print=new T.Group(),head=new T.Group();root.add(print);print.add(head);
  print.position.set(0,.24,.01);print.rotation.z=.19;print.scale.set(.715,.715,1);
  const shadow=new T.Mesh(new T.PlaneGeometry(5.75,1.71),new T.MeshBasicMaterial({
    color:coal,transparent:true,opacity:.24,depthWrite:false
  }));
  root.add(shadow);shadow.rotation.z=print.rotation.z;shadow.scale.copy(print.scale);
  const die=kit(head),ink=kit(print);
  ink.box(0,0,0,5.57,1.43,.005,warm,true);ink.box(0,0,.004,5.44,1.32,.005,coal,true);
  plate(print,'REJECT',5.35,1.24,coal,warm).position.z=.009;
  for(const [w,h,z,c] of [[5.64,1.56,.14,coal],[5.73,1.67,.24,steel],[5.45,1.48,.43,iron]] as const)
    die.box(0,0,z,w,h,.21,c,true);
  for(const s of [-1,1]){
    die.cylinder(s*2.19,0,.56,.5,.22,coal,true,PI/2);
    die.cylinder(s*2.19,0,.7,.38,.17,steel,true,PI/2);
    die.cylinder(s*2.19,0,.801,.21,.1,warm,true,PI/2);
    for(let j=-3;j<=3;j++)die.box(.35*j,.64*s,.559,.17,.147,.021,warm,true,0,0,-.48);
  }
  die.finish();ink.finish();plate(head,'REJECT',3.12,.77,white).position.z=.57;
  return (t:number)=>{
    print.visible=t>121.256;
    const lift=1-ramp(121.267,121.564,t)+ramp(121.582,121.85,t);
    head.visible=lift<1;head.position.set(2.4*lift,4.85*lift,1.37*lift);
    shadow.visible=head.visible;shadow.material.opacity=.28*(1-lift);
    shadow.position.set(1.22*lift+.042,.196+3.4*lift,.008);
    for(const piece of print.children)if(piece!==head)piece.visible=t>=121.56;
  };
}

export function inspection(world:T.Scene,map:T.Texture){
  const root=new T.Group();root.rotation.x=-PI/2;root.position.set(0,.116,dock);world.add(root);
  const sheet=new T.Group();root.add(sheet);
  const punch=dieCut(sheet,map),scan=scanner(root),stamp=reject(sheet);
  return {root,update(t:number){sheet.position.y=paperTravel(t);punch(t);scan(t);stamp(t);}};
}
