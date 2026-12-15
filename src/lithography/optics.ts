import * as T from 'three';
import { node, machining, black, oxide, steel, nickel, porcelain, copper, aqua } from '../machining';
import { plate } from '../reactor/works';
import { sin,cos,tau,PI,ramp } from '../sugar/design';
import { activation, arrivals, chargeAt, gateOpen, intensity, normals, path, radii, releaseAt, slit } from './path';

const front=new T.Vector3(0,0,1);

// Twelve sliding clamps tension the entrance lens on the double kick.
// When it releases, both rings counter-rotate and the glass clears.
function diaphragm(head:T.Group){
  const cage=node(head),rim=machining(cage);
  for(const z of [-.44,-.21,.31])rim.ring(z,2.31,1.66,.105,steel);
  rim.ring(.381,2.257,2.09,.062,black);
  rim.ring(.385,2.319,2.286,.082,nickel);
  rim.ring(.372,1.947,1.82,.063,oxide);
  for(let j=0;j<36;j++){
    const a=tau*j/36;
    if(j%3===0)rim.bolt(2.163*cos(a),2.163*sin(a),.415,.069);
    else rim.block(2.164*cos(a),2.164*sin(a),.42,.055,.23,.031,j%5?steel:copper,a);
    rim.block(1.88*cos(a),1.88*sin(a),.404,.087,.028,.022,j%3?steel:aqua,a,j%3===0);
  }
  rim.ring(.355,1.78,1.58,.079,nickel);
  rim.ring(.39,1.637,1.602,.032,aqua,true);
  for(let j=0;j<120;j++){
    const a=tau*j/120;
    rim.block(1.713*cos(a),1.713*sin(a),.407,j%5?.054:.126,.014,.035,j%5?black:porcelain,a);
  }
  rim.finish();
  const clamps=Array.from({length:12},(_,i)=>{
    const mount=node(cage);mount.rotation.z=i*tau/12;
    const jaw=node(mount),k=machining(jaw);
    k.block(0,0,.157,.71,.38,.19,oxide);
    k.block(-.27,0,.21,.193,.323,.194,steel);
    k.block(-.387,0,.187,.061,.232,.15,nickel);
    k.block(-.325,0,.311,.081,.277,.022,i%3?aqua:copper,0,true);
    for(const s of [-1,1])k.rod(.122,.096*s,.245,.032,.54,nickel,'x');
    k.bolt(-.164,0,.276,.05);k.finish();return jaw;
  });
  return (t:number)=>{
    const arm=.25*ramp(186.7,186.87,t)+.28*ramp(187.03,187.12,t)+.22*ramp(187.41,187.5,t)+.25*ramp(187.61,187.7,t);
    const open=ramp(188.24,gateOpen,t);
    cage.rotation.z=.34*arm-.83*ramp(188.22,188.69,t);
    for(const jaw of clamps)jaw.position.x=1.93-.64*arm+.72*open;
  };
}

function barrel(scene:T.Scene,i:number){
  const head=node(scene),gate=i===1;
  head.position.copy(path[i]);head.quaternion.setFromUnitVectors(front,normals[i]);
  const k=machining(head),r=radii[i];
  if(gate){
    head.scale.z=.64;
    k.ring(-.69,r*1.38,r,1.14,black);
    k.ring(-1.31,r*1.37,r,.055,steel);
    k.ring(-1.34,r*1.1,r,.04,aqua,true);
  }else{
    k.rod(0,0,-.69,r*1.38,1.14,black);
    k.rod(0,0,-.093,r,.18,'#4c4f7f');
  }
  k.ring(-.071,r*1.14,r*.99,.23,nickel);
  k.ring(-.021,r*1.046,r,.145,'#c49cff',true);
  k.ring(-.28,r*1.462,r*1.18,.36,steel);
  k.ring(-.646,r*1.441,r*1.35,.23,porcelain);
  k.ring(-1.17,r*1.52,r*1.32,.28,nickel);
  for(let j=0;j<32;j++){
    const a=j*tau/32,x=cos(a)*r,y=sin(a)*r;
    k.bolt(1.368*x,1.368*y,-.091,.091);
    if(j%4)continue;
    k.block(x*1.242,y*1.242,.032,.31,.41,.35,oxide,a);
    k.block(x*1.242,y*1.242,.205,.138,.269,.036,j%8?aqua:copper,a,true);
    k.rod(x*1.48,y*1.48,-.56,.114,1.32,nickel);
    k.block(x*1.538,y*1.538,-.51,.31,.56,.77,steel,a);
    k.bolt(1.54*x,1.54*y,-.073,.102);
  }
  k.finish();
  const actuate=gate?diaphragm(head):null;
  const uniforms={age:{value:0},level:{value:0},unlock:{value:0},charge:{value:0},fire:{value:0}};
  // A second ring faces outwards, so the release is readable even on
  // the far side of the mirror when the camera pulls level with the bank.
  const signal=new T.Mesh(new T.CylinderGeometry(1.48*r,1.48*r,.19,80,1,true).rotateX(PI/2),
    new T.ShaderMaterial({uniforms,vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float level,charge,fire;varying vec2 v;
        void main(){
          float slots=step(.12,fract(v.x*64.));
          float fill=step(abs(fract(v.x*4.)-.5)*2.,charge);
          vec3 tint=mix(vec3(.22,.48,.97),vec3(1.,.56,.22),charge);
          gl_FragColor=vec4((tint*(.15+fill*1.16)+vec3(1.65)*fire)*slots*level,1.);
        }`}));
  signal.position.z=-.27;head.add(signal);
  const glass=new T.Mesh(new T.CircleGeometry(r,96),new T.ShaderMaterial({uniforms,
    transparent:gate,depthWrite:!gate,side:gate?T.DoubleSide:T.FrontSide,forceSinglePass:true,
    vertexShader:`varying vec2 p;varying vec3 ray;
      void main(){vec4 eye=modelViewMatrix*vec4(position,1.);p=uv*2.-1.;
        ray=reflect(normalize(eye.xyz),normalMatrix*normal);
        gl_Position=projectionMatrix*eye;}`,
    fragmentShader:`uniform float age,level,unlock,charge,fire;varying vec2 p;varying vec3 ray;
      float ring(float r,float radius,float k){return exp(-abs(r-radius)*k);}
      float pulse(float r,float dt){
        return ring(r,dt*2.27,56.)*smoothstep(-.02,.08,dt)*(1.-smoothstep(.26,.5,dt));
      }
      void main(){
        float r=length(p),a=atan(p.y,p.x),b=dot(ray,vec3(.61,.37,.77));
        float coat=.5+.5*cos(3.7*b+r*1.7-.55*p.x);
        float shine=exp(-abs(p.x*.8+p.y*.4-.37+b)*9.);
        float tick=step(.8,cos(a*72.))*smoothstep(.86,.87,r);
        float halo=.14*ring(r,.42,48.)+.26*ring(r,.81,83.)+ring(r,.92,91.);
        vec3 col=vec3(.024,.031,.1)+vec3(.067,.093,.23)*coat+vec3(.38,.49,.62)*shine;
        col+=vec3(.29,.43,.81)*(halo+.57*tick);
        float wave=pulse(r,age)+pulse(r,age-.19)*.45+pulse(r,age-.385)*.4;
        wave+=charge*(pulse(r,age-.57)+pulse(r,age-1.32));
        float full=step(1.-charge,fract(.75+a/6.28318))*ring(r,.745,72.);
        // Short radial caustics race outwards over the coating on impact.
        float sector=floor(a*61.);
        float jitter=fract(sin(sector*71.16)*2654.8);
        float streak=pow(max(0.,cos(a*383.274)),7.)*step(.56,jitter);
        float spread=r-.16*jitter;
        float scatter=streak*(ring(spread,age*2.27,11.)+charge*(ring(spread,(age-.57)*2.27,11.)
          +ring(spread,(age-1.32)*2.27,11.)));
        float marks=smoothstep(.06,.12,age)*step(1.-clamp(age*2.1,0.,1.),fract(.75+a/6.28318));
        vec3 rainbow=.56+.44*cos(vec3(-.31,1.72,3.67)-a*2.+age*3.);
        col+=level*(vec3(.57,.75,1.)*wave*3.2+rainbow*(full*4.+charge*(tick*1.4+.22)+marks*tick*1.9));
        col+=level*(vec3(.24,.18,.57)*exp(-r*r*2.4)+rainbow*scatter*6.);
        col+=fire*vec3(1.,.73,.48)*(.83+4.*ring(r,.89,20.));
        gl_FragColor=vec4(col,1.-unlock*.88*(1.-smoothstep(.61,.995,r)));
        #include <colorspace_fragment>
      }`}));
  head.add(glass);
  const iris=node(head),d=machining(iris);
  for(let j=0;j<18;j++){
    const a=j*tau/18;
    d.block(r*1.092*cos(a),r*1.092*sin(a),.079,.086,.149,.085,j%3?black:porcelain,a+.35);
  }
  d.finish();
  return (t:number)=>{
    const age=t-arrivals[i];
    uniforms.age.value=age;uniforms.level.value=ramp(-.02,.005,age)*intensity(t);
    uniforms.charge.value=chargeAt(t,i);uniforms.fire.value=releaseAt(t,i);
    if(actuate){
      actuate(t);uniforms.unlock.value=ramp(188.31,188.59,t);
    }
    iris.rotation.z=.42*ramp(0,.13,age)+.82*ramp(-.135,.066,t-activation[i]);
  };
}

// Rack on the far side of the optical bench, with paired service looms,
// ceramic covers and cable glands. The near side is open for the camera.
function rack(world:T.Group){
  const k=machining(world);
  k.block(0,1,-7.72,48,28,1,black);
  k.block(0,11.5,0,43,1,16,oxide);
  for(const sx of [-1,1]){
    const enclosure=node(world,sx<0?-26.4:22.5,3,0);enclosure.rotation.y=-sx*PI/2;
    const panel=machining(enclosure);
    panel.block(0,0,-.43,24,17,.62,black);
    for(let j=-5;j<=5;j++){
      const x=1.89*j;
      panel.block(x,0,0,1.68,15.94,.31,oxide);
      panel.rod(x-.57,0,.212,.11,16,nickel,'y');
      for(let f=-2;f<=2;f++){
        panel.block(x,f*3.11,.31,1.18,1.57,.42,steel);
        for(let i=0;i<5;i++)panel.block(x,f*3.11-.47+.229*i,.55,.79,.126,.051,i===3?aqua:oxide,0,i===3);
      }
    }
    panel.finish();
  }
  for(let j=-7;j<=5;j++){
    const x=j*3.23;
    k.block(x,1,-6.78,3.15,22,.76,oxide);
    k.rod(x+1.45,1,-5.71,.117,21,nickel,'y');
    for(let y=-6;y<11;y+=4){
      const z=-6+sin(x+y)*.36-(y===-6?.67:0);
      k.block(x,y,z,2.53,3.32,1.13,steel);
      k.block(x,y,z+.55,2.35,3.21,.33,(y+j)%3?oxide:nickel);
      for(const side of [-1,1])for(const b of [-1,1])k.bolt(x+side*.99,y+b*1.33,z+.74);
      for(let m=0;m<8;m++)k.block(x,y+.99-m*.163,z+.733,1.56,.091,.082,black);
      k.block(x-.37,y-.91,z+.75,1,.089,.038,j%3?aqua:copper,0,true);
    }
  }
  for(let j=0;j<3;j++){
    const y=8.77-j*5.39;
    k.block(0,y,-4.95,37,.54,.73,black);
    for(let m=0;m<3;m++)k.rod(0,y+.21*m,-4.49,.079,37,m===1?steel:nickel,'x');
    for(let l=-4;l<=5;l++)k.block(l*3.76,y+.16,-4.52,.31,.96,.47,nickel);
  }
  for(let j=-2;j<=2;j++){
    const x=j*6.7+.45;
    k.block(x,4.52,-3.97,.63,13.48,1.17,oxide);
    k.block(x,4.52,-3.36,.102,13.48,.021,nickel);
    for(let i=0;i<7;i++){
      const dx=x+1.13+i*.155,dy=8.48-.159*i;
      k.cable([[dx,11,-3.94],[dx,dy,-3.9],[dx-.71,dy-.52,-3.78],[x-.97,dy-.78,-3.27],
        [x-1.41-.153*i,dy-1.73,-3.1],[x-1.65-.155*i,-1,-3.09],[x-.85,-2.23-i*.131,-5.53]],.066,i===2?copper:i%3?black:steel);
    }
  }
  for(let i=1;i<slit;i++){
    const p=path[i],x=-p.x+normals[i].x*.77,y=p.y-normals[i].y*.77;
    if(i===1){
      k.block(x-.36,y,-3.42,1.53,2.82,2.23,oxide);
      for(let j=0;j<6;j++){
        const dx=x-.85+j*.173;
        k.rod(dx,y+1.28,-2.71,.111,.55,nickel,'y');
        k.cable([[dx,y+1.42,-2.71],[dx,y+1.91,-2.71],[dx-1,y+2.32,-3.74],
          [dx-2,y+2.61,-3.93],[dx-2.4,y+3.47,-3.94]],.068,j===4?copper:j%2?steel:black);
      }
      continue;
    }
    k.block(x,y,-3.21,2.08,2.65,2.66,steel);
    k.rod(x,y,-1.63,.83,2.01,oxide);
    for(let j=0;j<6;j++){
      const dy=y+(j-2.5)*.183;
      k.rod(x,dy,-1.79,.113,.489,nickel);
      k.cable([[x,dy,-1.68],[x+1.2,dy,-1.23],[x+(2.3+.22*j),dy+.84,-1.02],
        [x+(2.71+.18*j),dy+2.67,-1.15],[x+3.1,dy+3.41,-3.89]],.07,j===4?copper:j%2?steel:black);
    }
  }
  // Near-side pillars frame the stepped bank. Keep a clear inlet above
  // the first support for the camera to overtake the crest of the pulse.
  for(const x of [-11.72,2.65]){
    const h=x<0?4.19:11;
    k.block(x,h/2-.44,2.72,.91,h,1.21,black);
    for(const s of [-1,1]){
      k.rod(x+.51*s,h/2-.44,2.95,.104,h,nickel,'y');
      k.rod(x+.56*s,h/2-.44,2.57,.066,h,steel,'y');
    }
    for(let j=0;j<h-1;j++){
      const y=j+.03;
      k.block(x,y,2.72,1.33,.21,1.38,steel);
      k.block(x,y,3.45,1.13,.141,.16,oxide);
      k.block(x,y+.45,3.37,.76,.56,.15,oxide);
      for(const s of [-1,1])k.bolt(x+.47*s,y,3.55);
      if(j%3===0)k.block(x,y+.49,3.46,.4,.062,.022,copper,0,true);
    }
  }
  k.finish();
}

function objective(world:T.Group){
  const head=node(world,0,-1.42,0);head.rotation.x=PI/2;
  const k=machining(head);
  k.ring(0,2.02,.91,.69,oxide);k.ring(.36,1.87,.86,.16,nickel);
  k.ring(.51,1.38,.83,.23,steel);k.ring(.65,1.26,.79,.09,black);
  k.ring(.702,1.19,1.11,.028,'#d3acff',true);
  k.ring(.78,1.09,.76,.175,nickel);
  for(let j=0;j<48;j++){
    const a=tau*j/48,x=cos(a),y=sin(a);
    k.bolt(1.66*x,1.66*y,.459,.065);
    k.block(1.94*x,1.94*y,0,.39,.14,.676,j%4?steel:nickel,a);
  }
  for(const s of [-1,1]){
    k.block(s*3.46,0,0,3.4,3.25,.71,steel);
    k.block(s*3.46,0,.42,3.13,3.04,.26,oxide);
    for(let i=0;i<21;i++)k.block(s*(2.25+i*.126),0,.53,.081,2.62,.14,nickel);
    for(const b of [-1,1]){
      k.block(s*5.06,b*1.63,.72,.48,.38,2.48,black);
      k.rod(s*5.06,b*1.63,.75,.18,2.83,nickel);
    }
    k.block(0,s*1.47,1.65,14.5,.37,.45,oxide);
    for(let j=-28;j<=28;j++){
      k.block(j*.248,s*1.485,1.887,.179,.293,.057,j%6?steel:nickel);
      k.block(j*.248,s*1.67,1.68,.188,.039,.241,j%6?steel:copper);
    }
    k.block(0,s*1.70,1.565,14.2,.02,.026,'#e9f9ff',0,true);
    k.rod(0,s*1.46,1.93,.115,14.58,nickel,'x');
  }
  k.finish();
  // A slotted mask shuttles against the direction of the wafer stage.
  const mask=node(head,0,0,1.49),m=machining(mask);
  for(const s of [-1,1]){
    m.block(0,s*1.12,0,8.9,.348,.48,steel);
    m.block(3.719*s,0,0,1.52,2.76,.51,nickel);
    m.block(3.781*s,0,.263,1.18,2.59,.132,black);
    m.block(s*3.738,0,.344,.985,1.82,.092,steel);
    for(const b of [-1,1]){
      m.block(s*3.4,b*1.479,0,1.23,.55,.56,oxide);
      m.bolt(s*3.37,b*1.47,.319,.092);
    }
  }
  for(let j=-24;j<=24;j++){
    m.block(j*.122,0,0,j%8?.014:.065,2,.027,j%8?steel:oxide);
    m.block(j*.174,-1.143,.255,.079,.233,.057,j%6?black:aqua,0,j%6===0);
  }
  m.finish();return mask;
}

export function optics(world:T.Scene){
  // Reflect the mounting frame only. The optical path and printed plate
  // stay in world coordinates so the label still reads from the front.
  const frame=node(world);frame.scale.x=-1;rack(frame);
  const mirrors=path.slice(1,slit).map((_,i)=>barrel(world,i+1)),mask=objective(frame);
  const marker=plate(world,'RF  /  013',2.06,.433,porcelain);marker.position.set(-3.38,-1.42,1.648);
  return (t:number,offset:number)=>{
    mirrors.forEach(move=>move(t));mask.position.x=-offset*.87;
  };
}
