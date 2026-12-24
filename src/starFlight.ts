import * as T from 'three';
import { type Ctx } from './draw';
import { beatPulse, feat, liveHit } from './data';
import { rhythm } from './rhythm';
import { cross, micro, paper, six, tau } from './spectrum';
import { starfield } from './effects/starfield';
import { coilStrand, coilSpark } from './scenes/flightCoils';
import { H, W, clamp, hash2, lerp, smooth } from './util';

export const impact = 15.291;
const V = T.Vector3;

// Non-uniform Hermite keys: each key carries a shared velocity on both sides.
function key(x:number, keys:number[][], column=1) {
  let i=0;
  while (i<keys.length-2 && x>keys[i+1][0]) i++;
  const a=keys[Math.max(0,i-1)], b=keys[i], c=keys[i+1], d=keys[Math.min(keys.length-1,i+2)];
  const length=c[0]-b[0], u=clamp((x-b[0])/length);
  const v0=(c[column]-a[column])/(c[0]-a[0]), v1=(d[column]-b[column])/(d[0]-b[0]);
  return lerp(b[column],c[column],smooth(u))+length*u*(1-u)*(v0*(1-u)-v1*u);
}

// Add a straight run-up before station zero. Keep the two crossings on the
// same beats, with increasing forward speed all the way to the first one.
const launch=-34.4;
const pace=[[0,launch],[.82,-24.5],[1.72,-10.2],[2.5,5.5],[2.92,16],[3.205,24],[3.52,33],[4.1,38],
  [4.348,42],[4.777,54],[5.32,61],[6.31,66],[7.02,70],[7.41,78],[7.85,82],
  [8.187,92],[8.55,108],[9.05,116],[9.95,126],[10.51,130],[10.84,136],[11.24,144],
  [11.64,153],[12.04,164],[12.46,170],[13.12,175],[13.75,186],[14.36,216],[14.8,249],[impact,311]];
// Distance, cross-track, elevation, twist of the broad side of the tape.
const route=[[-54,0,0,1.57],[-25,0,0,1.57],[-16,-.4,.74,1.43],[-7,.37,-.49,1.69],
  [0,0,0,1.57],[8,0,0.86,1.5],[16,-1,-0.9,1.64],
  [25,3,2.5,0.95],[35,8,-1,0.25],[45,1,-4,-0.72],[56,-9,1,-0.12],[65,-6,5,0.37],
  [75,4,4,1.2],[83,10,0,2.5],[91,5,-6,3.57],[101,-10,-4,3.1],[110,-14,2,2.45],
  [120,-8,5,3.32],[130,5,2,4.85],[136,9.2,-1.8,5.31],[144,7,-5.1,6.01],
  [153,.2,.55,6.81],[164,-7.2,2.2,6.48],[170,-6,5,6.01],
  [184,5,2,5.61],[195,12,-4,6.38],[214,-2,-2,6.97],[232,-9,4,6.41],
  [255,1,1,6.17],[277,0,0,tau],[350,0,0,tau]];
function path(s:number) { return new V(key(s,route),key(s,route,2),-s); }
function frame(s:number) {
  const tangent=path(s+0.08).sub(path(s-0.08)).normalize();
  const across=new V().crossVectors(tangent,new V(0,1,0)).normalize().applyAxisAngle(tangent,-key(s,route,3));
  return {point:path(s),across,normal:new V().crossVectors(across,tangent)};
}

// Centre of a dyed lane on the tapered surface, also used by the coil roots.
function stripePoint(head:number,d:number,lane:number,wake=1) {
  const s=head-d,{point,across,normal}=frame(s);
  const half=lerp(.014,2.6,wake)*(1-.999*Math.exp(-d*.39))*smooth((s-launch+.2)/2.7);
  return point.addScaledVector(across,(2.5-lane)*half/3).addScaledVector(normal,.038*half);
}

// Time, camera lag along the course, lateral and vertical boom, lens roll,
// optical centre in NDC, vertical angle. The boom pivots about the leading star.
const chase=[
  [0,-2,14,0,0,-.96,0,44],[1.1,.38,12.7,.5,-.035,.84,.27,44],
  [1.56,2.65,9.1,.87,-.14,.68,.35,44],[2.09,5.1,6.7,1.4,-.28,.47,.13,53],
  [2.85,9.1,4.55,2.65,-.08,.18,.009,54],
  [3.205,9.6,3.8,2,.19,.05,.03,79],[3.7,12.9,2.9,2.9,.58,-.38,.29,71],
  [4.12,11,1.8,3.8,.75,-.52,.16,53],[4.348,9.7,1.1,2.1,.51,-.41,.04,82],
  [4.777,13,-1,2.34,-.15,-.12,.4,88],[5.87,11,-2.1,3.9,-.77,.27,.32,52],
  [6.96,8.2,1,2.3,-1.06,.56,-.08,46],[7.48,11.3,3.7,2,-.42,.26,-.29,65],
  [7.86,14.5,5,4,.13,-.03,-.24,54],[8.187,15.5,4.2,4.2,1.18,-.38,.09,88],
  [8.69,14,-1,3.5,1.86,-.4,.35,72],[9.87,11,-3.4,4,.36,.42,.22,56],
  [10.55,9.2,1,3.2,-.69,.26,-.19,48],[10.84,10.8,1.6,3.1,-1.06,.08,-.14,65],
  [11.24,12.6,3,3,-1.23,-.28,.16,74],[11.64,11.3,1.2,3.5,-.44,-.36,.38,62],
  [12.04,15,2,2.2,.32,-.13,.31,86],[12.98,12.8,-2.5,4,.83,.47,.07,48],
  [13.48,12.4,-1.3,7.9,.24,.19,.015,63],[13.92,15.6,-1,4.9,-.25,-.04,-.025,71],
  [14.36,17.8,0,3,-.73,-.14,.06,84],
  [14.8,17,0,2,.035,0,.14,81],[15.08,14,0,1.4,0,0,0,89],[impact,2.7,0,.4,0,0,0,99]
];

// Chase's registration leader: six squared-off tips, each a little behind red.
const leader=[[0,-80,540],[.09,-28,540],[.32,163,540],[.58,620,540],[.84,1150,540],
  [1.00,1460,488],[1.23,1710,358],[1.54,1798,268],[2.3,1540,342]];
function registration(c:Ctx,t:number,lift:number){
  c.save();c.globalAlpha=smooth((t-.04)/.44)*(1-lift);
  for(const x of [70,1850])for(const y of [70,1010])cross(c,x,y,15,paper);
  micro(c,'R F   /   0 6',210,70,paper,20);micro(c,'380  —  750 NM',1688,1010,paper,22);
  c.restore();
}

function position(cam:T.PerspectiveCamera,t:number) {
  const s=key(t,pace), k=(i:number)=>key(t,chase,i);
  cam.position.copy(path(s-k(1))).add(new V(k(2),k(3),0));
  cam.lookAt(path(s)); cam.rotateZ(k(4)); cam.fov=k(7);
  cam.setViewOffset(W,H,-W*k(5)/2,H*k(6)/2,W,H);
  cam.updateMatrixWorld();
  return s;
}

// Only two coils bracket the flight. The intervening beats drive the turns.
const accents=[3.205,4.348,4.777,7.206,8.187,10.84,11.24,11.64,12.04,13.74,14.36,14.8,15.14];
const crossings=[[3.32,4.2,1.30],[14.36,6.6,1.09]];
function buildArcs(world:T.Scene) {
  const eye=new T.PerspectiveCamera(),spark=coilSpark();
  const gates=crossings.map(([at,r,lead],index)=>{
    position(eye,at);
    const gate=new T.Object3D(),centre=eye.position.clone(),first=index===0;
    const group=new T.Group();world.add(group);
    gate.position.copy(centre);
    if(!first){gate.quaternion.copy(eye.quaternion);gate.rotateZ(.16);gate.rotateY(-.23);}
    const bearing=gate.quaternion.clone();
    const strands=six.map(color=>coilStrand(group,color,spark));
    return (t:number,head:number,camera:T.PerspectiveCamera)=>{
      const a=t-at, phase=(a+lead)/lead;
      group.visible=phase>0 && a<.26;
      if(!group.visible)return;
      if(first){
        gate.position.copy(path(head)).lerp(centre,smooth((t-2.76)/.56));
        gate.scale.setScalar(.4+.1*smooth(phase*2)+.15*smooth((t-2.43)/.57)+.48*smooth((t-3)/.32));
      }else{
        const throwAhead=smooth((t-13.55)/.39);
        gate.position.copy(path(head)).lerp(centre,throwAhead);
        gate.quaternion.slerpQuaternions(camera.quaternion,bearing,throwAhead);
        gate.scale.setScalar(lerp(.52,1,throwAhead));
      }
      gate.updateMatrix();
      const spin=smooth((phase-.37)/.6);
      const rotation=first?Math.PI-.46*spin:1.5*Math.PI+.60*spin;
      // The two halves peel in opposite directions, outside lanes first.
      strands.forEach((strand,j)=>{
        const outer=j<3?2-j:j-3, side=j<3?1:-1;
        const progress=(phase-(2-outer)*.066-(side<0 ? .033 : 0))/(first ? .61 : .56);
        strand.group.visible=progress>0;
        if(!strand.group.visible)return;
        const under=first && side<0;
        const d=lerp(under?2.8:first?3.7:4.8,2.3,smooth(progress))+.29*outer;
        const root=stripePoint(head,d,j),pull=stripePoint(head,d-1.44,j);
        const lift=frame(head-d).across.multiplyScalar(side*(under?1.65:first?1.05:2.6));
        root.lerp(camera.position,.009);pull.add(lift).lerp(camera.position,.10);
        const direction=first?-side:side;
        const offset=.15-.11*outer;
        const end=2.9+side*(.26-.31*outer)+.13*smooth(phase);
        strand.draw(camera,gate.matrix,root,pull,r*(1+.22*outer+.045*j),rotation+direction*offset,
          direction*(end-offset),progress,1-smooth((a-.04)/.22));
      });
    };
  });
  return (t:number,head:number,camera:T.PerspectiveCamera)=>{for(const gate of gates)gate(t,head,camera);};
}

// Each filament inherits the heading at release. The difference between a
// straight extrapolation and the bent track gives the outward throw in 3D.
// Bake at fixed song times so scrubbing and rendering produce the same wake.
function buildFilaments(world:T.Scene) {
  const rate=240, length=1.9, samples=Math.ceil(length*rate);
  const tape=Array.from({length:Math.ceil(impact*rate)+1},(_,i)=>{
    const time=i/rate, s=key(time,pace), f=frame(s);
    const speed=(key(time+.19,pace)-key(time-.19,pace))/.38;
    const span=5+3.6*smooth(speed/40);
    const drift=f.point.clone().multiplyScalar(2).sub(path(s-span)).sub(path(s+span));
    drift.multiplyScalar((.47+.64*smooth(speed/35))/(1+drift.length()*.21));
    return {...f,s,time,drift};
  });
  // Dye, attachment on the ribbon, freedom, line weight and lag.
  const threads=[
    [0,1,.45,1.34,.13],[1,.96,.77,1.03,.18],[2,.74,1.13,.85,.24],
    [5,-1,.52,1.53,.15],[4,-.94,.86,1.08,.21],[3,-.64,1.18,.82,.27]
  ].map(([lane,side,loose,width,lag],index)=>{
    const geo=new T.PlaneGeometry(1,1,1,samples);
    const pos=geo.getAttribute('position'),uv=geo.getAttribute('uv');
    const along=new T.BufferAttribute(new Float32Array(pos.count*3),3);
    geo.setAttribute('along',along);
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{color:{value:new T.Color(six[lane]).convertLinearToSRGB()},weight:{value:width}},
      vertexShader:`
        attribute vec3 along;
        uniform float weight;
        varying vec2 edge;
        void main(){
          vec4 p=projectionMatrix*viewMatrix*vec4(position,1.);
          vec4 dp=projectionMatrix*viewMatrix*vec4(along,0.);
          vec2 px=vec2(960.,540.);
          vec2 v=(dp.xy*p.w-p.xy*dp.w)*px;
          vec2 n=vec2(-v.y,v.x)/max(.0001,length(v));
          float w=weight*clamp(12./max(.3,p.w),.65,2.8);
          p.xy+=n*uv.x*(1.+2.7*w)*p.w/px;
          gl_Position=p;
          edge=vec2(uv.x,uv.y*smoothstep(.38,2.4,p.w));
        }`,
      fragmentShader:`
        uniform vec3 color;
        varying vec2 edge;
        void main(){
          float core=1.-smoothstep(.03,.34,abs(edge.x));
          float glow=exp(-edge.x*edge.x*5.);
          gl_FragColor=vec4(color+core*.17,edge.y*(.8*core+.24*glow));
        }`});
    const ribbon=new T.Mesh(geo,material);ribbon.frustumCulled=false;world.add(ribbon);
    const point=new V(),prev=new V(),direction=new V();
    return (t:number,head:number)=>{
      ribbon.visible=t>2.24 && t<15.27;
      if(!ribbon.visible)return;
      const newest=Math.floor(t*rate),fade=smooth((t-2.24)/.68)*(1-smooth((t-14.87)/.4));
      prev.copy(tape[newest].point);
      for(let i=0;i<=samples;i++) {
        const {time,s,point:origin,across,normal,drift}=tape[newest-i];
        const age=t-time, d=head-s;
        const attach=1-Math.exp(-d*.39), swing=age/lag;
        const release=1-Math.exp(-swing*.84)*(Math.cos(swing*1.48)+.568*Math.sin(swing*1.48));
        const phase=s*.16-index*1.5+age*2.2;
        const flare=release*loose*(.53+.26*Math.cos(phase));
        point.copy(origin).addScaledVector(across,side*(2.6*attach+flare))
          .addScaledVector(drift,release*loose).addScaledVector(normal,flare*Math.sin(phase)*1.53);
        const strength=fade*smooth(d/1.5)*(1-smooth((age-1.03)/.85))*(.82+.18*Math.sin(phase*1.4));
        direction.subVectors(point,prev);prev.copy(point);
        for(let j=0;j<2;j++) {
          const k=i*2+j;
          pos.setXYZ(k,point.x,point.y,point.z);uv.setXY(k,j*2-1,strength);
          along.setXYZ(k,direction.x,direction.y,direction.z);
        }
      }
      pos.needsUpdate=uv.needsUpdate=along.needsUpdate=true;
    };
  });
  return (t:number,head:number)=>{for(const thread of threads)thread(t,head);};
}

function createFlight() {
  const world=new T.Scene(), camera=new T.PerspectiveCamera(50,W/H,0.055,125), prior=camera.clone();
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,premultipliedAlpha:true});
  renderer.setSize(W,H,false);renderer.setClearColor(0,0);
  const uniforms={head:{value:0},wake:{value:0},flash:{value:0},time:{value:0},flow:{value:0},
    lift:{value:0},tip:{value:new T.Vector2()},stagger:{value:0},
    start:{value:new T.Vector2()},bend:{value:0},pitch:{value:0},
    inks:{value:six.map(hex=>new T.Color(hex))}};
  // Fixed world-space weave. A tapered moving envelope reveals the six threads
  // from the leading point. Specular streaks follow the local bank, not the lens.
  const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms,
    vertexShader:`
      attribute vec3 across;
      uniform float head,wake,lift,bend,pitch;
      uniform vec2 tip,start;
      varying vec2 mark;
      varying float face,light;
      void main(){
        float age=max(0.,head-uv.y);
        const float origin=${launch};
        float halfWidth = mix(.014,2.6,wake)*mix(.001,1.,1.-exp(-age*.39))*smoothstep(-.2,2.5,uv.y-origin);
        float f=fract(uv.x);
        vec3 p=position+across*(3.-uv.x)*halfWidth/3.+normal*(sin(f*3.14159)*.038*halfWidth);
        vec3 norm=normalize(normal+across*(f-.5)*.19);
        face=abs(dot(normalize(cameraPosition-p),norm));
        light=dot(norm,normalize(vec3(-.53,.81,.25)));
        mark=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        if(lift<1.) {
          float u=(uv.y-origin)/max(.001,head-origin);
          vec2 flatPos=mix(start,tip,u);
          flatPos.y+=pitch*(uv.x-.5)-bend*sin(6.283185*u)*sin(3.14159*u);
          flatPos=flatPos/vec2(960.,-540.)+vec2(-1.,1.);
          gl_Position.xy=mix(flatPos*gl_Position.w,gl_Position.xy,lift);
        }
      }`,
    fragmentShader:`
      uniform vec3 inks[6];
      uniform float head,wake,flash,time,lift,stagger,flow;
      varying vec2 mark;
      varying float face,light;
      float hair(float q,float w){return 1.-smoothstep(w,w+clamp(fwidth(mark.x),.001,.08),abs(q));}
      float hash(vec2 uv){return fract(sin(dot(uv,vec2(15.7231,83.111)))*4137.332);}
      void main(){
        float d=head-mark.y;
        if(d<0.)discard;
        float x=mark.x, f=fract(x), k=clamp(floor(x),0.,5.);
        float behind=d-stagger*k;
        if(behind<0. || (lift<.52 && (x<0.||x>=6.)))discard;
        vec3 pigment=inks[int(k)];
        float strand=mark.y+flow*(.91+.037*k);
        float gleam=pow(max(0.,cos(strand*.59+light*5.+.7*k-time*.92)),15.);
        if(x<0.||x>=6.){
          float g=max(-x,x-6.);
          if(d<.72 || (abs(g-.079)>.011 && (abs(g-.19)>.02 || cos(strand*1.3+k)<-.18))) discard;
        }else{
          pigment*=.73+.22*face+.12*light+.13*sin(f*3.14159)-.22*smoothstep(.75,.96,f);
          pigment+=.1*gleam+.09*pow(1.-face,3.)+.14*hair(f-.081,.037)+.24*hair(f-.17,.006);
          pigment*=1.-.2*hair(f-.845,.009);
          float dist=strand*.238+k*.58;
          vec2 id=vec2(k,floor(dist));
          float begin=hash(id)*.44+.08, len=.15+.33*hash(id+43.);
          float u=clamp((fract(dist)-begin)/len,0.,1.);
          float line=f-.22-.43*hash(id+67.);
          float cap=smoothstep(.0,.072,min(u,1.-u));
          pigment+=cap*(.49+.37*flash)*hair(line,.033)+cap*.47*hair(line-.117,.009);
          float capLight=exp(-behind*9.)*(1.-lift);
          pigment=mix(pigment,vec3(1.,.96,.86),1.-wake*smoothstep(.05,1.45,d)*(1.-capLight));
        }
        gl_FragColor=vec4(pigment,1.);
        #include <colorspace_fragment>
      }`});
  const steps=Math.ceil((pace[pace.length-1][1]-launch)/.086), columns=50;
  const geo=new T.PlaneGeometry(1,1,columns,steps), pos=geo.getAttribute('position'), uv=geo.getAttribute('uv');
  const normal=geo.getAttribute('normal'), width=new T.BufferAttribute(new Float32Array(pos.count*3),3);
  geo.setAttribute('across',width);
  for(let i=0;i<=steps;i++) {
    const s=launch+i*.086, basis=frame(s);
    for(let j=0;j<=columns;j++) {
      const n=i*(columns+1)+j;
      pos.setXYZ(n,...basis.point.toArray()); normal.setXYZ(n,...basis.normal.toArray());
      width.setXYZ(n,...basis.across.toArray());uv.setXY(n,j===0?-.24:j===columns?6.24:(j-1)/8,s);
    }
  }
  const mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;world.add(mesh);
  const glow=document.createElement('canvas');glow.width=W/4;glow.height=H/4;
  const scatter=glow.getContext('2d',{alpha:false})!;
  scatter.filter='blur(8px)';
  return {renderer,world,camera,prior,uniforms,geo,columns,scatter,
    arcs:buildArcs(world),sky:starfield(world),filaments:buildFilaments(world)};
}

export function diamond(c:Ctx,x:number,y:number,r:number,angle:number,color:string,aspect=1) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r*aspect,r);c.fillStyle=color;
  c.beginPath();c.moveTo(0,-1);
  for(let i=0;i<4;i++){c.quadraticCurveTo(.085,-.085,1,0);c.rotate(Math.PI/2);}
  c.fill();c.restore();
}

export function comet(c:Ctx,x:number,y:number,t:number,r:number,heat:number) {
  c.save();c.translate(x,y);c.globalCompositeOperation='lighter';
  const light=c.createRadialGradient(0,0,0,0,0,r*3.2);
  light.addColorStop(0,'#fff5a9');light.addColorStop(.19,'#ffaf5482');light.addColorStop(.56,'#ff894f22');light.addColorStop(1,'#ff427200');
  c.fillStyle=light;c.fillRect(-3.2*r,-3.2*r,6.4*r,6.4*r);
  diamond(c,0,0,r*(1.25+.63*heat),0,'#ffe38b46',2.5);
  const a=t*.78+.17*Math.sin(t*3.2);
  diamond(c,0,0,r*.77,a+.785,'#ffc95f');diamond(c,0,0,r*1.49,a,'#ffcc60');
  diamond(c,0,0,r*.99,a,'#fffcf3');
  c.restore();
}

let flight: ReturnType<typeof createFlight> | undefined;
export function flightRenderer() { return (flight??=createFlight()).renderer; }
export let offlineExposure=false;
export function enableFlightExposure() { offlineExposure=true; }

// The six cuts glow separately until their tips meet at the leading star.
function lightTips(c:Ctx,{uniforms,camera}:ReturnType<typeof createFlight>) {
  const {head,wake,tip,start,stagger,pitch,bend,lift,time}=uniforms;
  const power=smooth((wake.value-.12)/.67)*(1-smooth((lift.value-.64)/.34));
  if(power<=0)return;
  c.save();c.globalCompositeOperation='lighter';
  six.forEach((color,i)=>{
    const d=i*stagger.value,u=1-d/(head.value-launch);
    const p=stripePoint(head.value,d,i,wake.value).project(camera);
    const x=lerp(lerp(start.value.x,tip.value.x,u),(1+p.x)*W/2,lift.value);
    const y=lerp(lerp(start.value.y,tip.value.y,u)+pitch.value*i-bend.value*Math.sin(tau*u)*Math.sin(Math.PI*u),(1-p.y)*H/2,lift.value);
    const r=(26+pitch.value*2.2)*(1+.11*Math.cos(time.value*16-i*1.41));
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,'#fffbe8');glow.addColorStop(.075,'#fffceaaa');
    glow.addColorStop(.24,color+'9c');glow.addColorStop(.58,color+'32');glow.addColorStop(1,color+'00');
    c.globalAlpha=power;c.fillStyle=glow;c.fillRect(x-r,y-r,r*2,r*2);
    diamond(c,x,y,r*.22,0,'#fffcea',.35);
  });
  c.restore();
}

// Only the travelling camera is exposed over time; the leading star and
// registration marks are drawn once. All samples are centred on song time.
function expose(c:Ctx,scene:ReturnType<typeof createFlight>,t:number,heat:number,flash:number) {
  const {world,renderer,camera,prior,uniforms,geo,columns}=scene;
  const run=smooth((t-.77)/.63)*(1-smooth((t-2.97)/.52));
  const shutter=.019+.032*heat+.025*run;
  const span=offlineExposure?smooth((t-1.32)/1.16)*(.004+.0024*heat):0;
  const sample=(time:number,alpha:number)=>{
    const head=position(camera,time);
    position(prior,Math.max(0,time-shutter));
    scene.sky(camera,prior,shutter,time);
    scene.filaments(time,head);scene.arcs(time,head,camera);
    const lift=uniforms.lift.value=smooth((time-.97)/.93);
    uniforms.tip.value.set(key(time,leader),key(time,leader,2));
    uniforms.start.value.set(-8-1270*lift,540+91*smooth((time-.84)/.49));
    uniforms.pitch.value=lerp(.41,24,smooth((time-.68)/.62));
    uniforms.bend.value=92*smooth((time-.84)/.44);
    const length=head-launch;
    uniforms.stagger.value=length*.084*(1-lift)*smooth((time-.74)/.39);
    uniforms.head.value=head;uniforms.wake.value=smooth((time-.72)/.56);
    uniforms.time.value=time;uniforms.flash.value=flash;
    // Integrate a short speed ramp after the first coil. The weave stays put
    // while reflections stream back towards the lens, even in the wide turns.
    const runout=Math.max(0,time-3.205);
    uniforms.flow.value=12*(runout<.3 ? runout*runout/.6 : runout-.15);
    const first=Math.max(0,Math.floor((length-70)/.086));
    geo.setDrawRange(first*columns*6,(Math.ceil(length/.086)-first)*columns*6);
    renderer.render(world,camera);
    c.globalAlpha=alpha;c.drawImage(renderer.domElement,0,0);
  };
  c.save();
  if(span>0){
    // Source-over weights: 1,2,4,2,1. Leave the camera at the actual frame.
    sample(t-span,1);sample(t+span,1/2);sample(t-span/2,1/2);sample(t+span/2,1/3);
  }
  sample(t,span>0 ? .4 : 1);
  c.restore();
  if(t>1){
    const g=scene.scatter;
    g.clearRect(0,0,W/4,H/4);g.drawImage(c.canvas,0,0,W/4,H/4);
    c.save();c.globalCompositeOperation='screen';c.globalAlpha=smooth((t-1)/1.55)*(.16+.092*heat);
    c.drawImage(g.canvas,0,0,W,H);c.restore();
  }
}

export function fly(c:Ctx,t:number) {
  flight??=createFlight();
  const {camera,uniforms}=flight;
  const {kick,snare,hat,bass}=rhythm(t), pulse=beatPulse(t,8)*feat('other',t);
  const dash=smooth((t-13.09)/1.78);
  const pass=accents.reduce((v,at)=>Math.max(v,Math.exp(-(((t-at)/.16)**2))),0);
  const heat=Math.min(1.33,.76*pass+dash+.32*kick+.5*snare+.21*liveHit(t));
  expose(c,flight,t,heat,.3+kick+hat);
  const s=uniforms.head.value, lift=uniforms.lift.value, tip=uniforms.tip.value, rise=smooth((t-2.15)/1.05);
  const h=path(s).project(camera), hx=lerp(tip.x,(1+h.x)*960,lift),hy=lerp(tip.y,(1-h.y)*540,lift);
  if(lift<1)registration(c,t,lift);
  if(lift<1)lightTips(c,flight);
  c.save();c.globalCompositeOperation='lighter';
  for(let i=0;lift>0 && i<144;i++) {
    const birth=Math.floor(t*93)-i, age=t-birth/93;
    if(birth<0) continue;
    const f=frame(key(birth/93,pace)), a=hash2(birth,98)*tau, radius=age*(1.2+4.2*hash2(birth,13));
    const p=f.point.addScaledVector(f.across,radius*Math.sin(a)).addScaledVector(f.normal,radius*Math.cos(a)).project(camera);
    if(p.z>1||p.z<0)continue;
    const r=(1-age/1.56)*(1+Math.pow(hash2(birth,41),5)*13)*(1+.36*heat);
    c.globalAlpha=(1-smooth((age-.28)/1.28))*.86*lift;
    diamond(c,960*(1+p.x),540*(1-p.y),r,t+a,birth%3?six[birth%6]:'#fff1a8');
  }
  c.restore();
  const swell=smooth((t-15.095)/.196)**2;
  const close=clamp(13/camera.position.distanceTo(path(s)),.63,1.42);
  const size=(37+17*rise+13*kick+11*bass+12*snare+11*pulse+10*heat+9*pass)*close;
  if(lift<1){c.save();c.globalAlpha=1-lift;diamond(c,hx,hy,24*smooth((t-.11)/.31),0,paper,1.4);c.restore();}
  const flare=.25*smooth((t-.78)/.5)+.75*lift;
  if(flare>0){c.save();c.globalAlpha=flare;comet(c,hx,hy,t,size+570*swell,heat);c.restore();}
}
