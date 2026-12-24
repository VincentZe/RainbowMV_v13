import {seatBounce} from './internals';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { aqua, black, copper, machining, nickel, node, oxide, steel } from '../studio/machining';
import { ramp, silk } from '../sugar/design';
import { chipY, gold, packages } from './package';
import { hingeHeight, populate, receiver } from './internals';

const signs=[-1,1],graphite='#282f3d';
export const slot=1.54,travel=15.4;

// Draw the perforated grille once, including the punched apertures that
// become too fine for individual geometry on the other trays in the rack.
let grille:T.CanvasTexture;
export function vents(){
  if(grille)return grille;
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=192;
  const c=canvas.getContext('2d')!;
  const gradient=c.createLinearGradient(0,0,1250,390);
  ['#564d4b','#b9a588','#645855','#cabc9d','#615657'].forEach((v,i)=>gradient.addColorStop(i/4,v));
  c.fillStyle=gradient;c.fillRect(0,0,1536,192);
  for(let i=0;i<10;i++)for(let j=0;j<126;j++){
    const x=16+j*12+(i%2)*6,y=12+10*i;
    c.fillStyle='#1a1720';c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill();
  }
  for(const start of [73,1113])for(let i=0;i<4;i++){
    const x=start+i*93;
    c.fillStyle='#10121c';c.fillRect(x,48,82,60);c.fillStyle='#585961';c.fillRect(x+6,55,70,4);
    c.fillStyle='#deb888';for(let j=0;j<8;j++)c.fillRect(x+11+j*8,91,4,7);
    c.fillStyle='#002727';c.fillRect(x,112,24,8);
  }
  c.fillStyle='#28232a';c.beginPath();c.roundRect(553,124,430,46,21);c.fill();
  c.fillStyle='#ebddc4';c.font='bold 22px monospace';c.fillText('RF    /    013',676,154);
  grille=new T.CanvasTexture(canvas);grille.colorSpace=T.SRGBColorSpace;grille.anisotropy=8;return grille;
}
function chassis(root:T.Group){
  const m=machining(root);
  m.block(0,0,-.072,10,14,.135,nickel);
  for(let j=0;j<21;j++)m.block(0,j*.647-6.42,.014,9.5,.027,.032,steel);
  for(const s of signs){
    m.block(s*4.91,0,.421,.18,14.1,1.05,nickel);
    m.block(s*4.878,0,.925,.238,13.92,.092,graphite);
    m.block(s*5.038,0,.27,.08,13.94,.16,black);
    for(let j=0;j<26;j++){
      const y=j*.517-6.47;
      m.rod(s*5.006,y,.679,.067,.035,j%4?black:gold,'x');
      if(j%3===0)m.bolt(s*4.89,y,.971,.075);
    }
    m.block(s*4.615,0,.103,.144,13.88,.22,oxide);
    // Clear the rear edge for the power cartridges, network and cooling.
    for(const y of [-6.19,-3.631]){
      m.block(s*4.623,y,(hingeHeight-.027)/2,.167,.312,hingeHeight-.083,steel);
      m.rod(s*4.534,y,hingeHeight,.065,.22,nickel,'y');
    }
  }
  m.finish();
  const gate=node(root),g=machining(gate);g.block(0,-7,.476,10,.18,1.23,'#d0bfa2');g.finish();
  const panel=new T.Mesh(new T.PlaneGeometry(9.94,1.196),new T.MeshBasicMaterial({map:vents()}));
  panel.rotation.x=Math.PI/2;panel.position.set(0,-7.095,.476);gate.add(panel);
  const handles=signs.map(s=>{
    const hinge=node(gate,s*5.026,-7.16,.46),h=machining(hinge);
    h.rod(0,0,0,.155,1.25,gold);
    h.block(-s*.837,-.063,0,1.74,.126,.148,nickel);
    h.block(-s*1.681,-.073,0,.205,.19,.46,gold);h.finish();return hinge;
  });
  const lamps=node(root);const l=machining(lamps);
  for(const s of signs)for(let i=0;i<4;i++)l.block(s*(2.368+.60*i),-7.103,.36,.139,.02,.056,i===2?copper:aqua,0,true);
  for(let i=0;i<6;i++)l.block((i-2.5)*.432,-7.102,.902,.412,.018,.075,silk[i],0,true);
  l.finish();
  return (t:number)=>{
    root.visible=t>207.23;root.position.z=-12*(1-ramp(207.23,208.434,t));
    gate.position.z=-1.39*(1-ramp(209.01,209.225,t));
    handles.forEach((h,i)=>h.rotation.z=(i?1:-1)*1.33*(1-ramp(215.16,215.335+i*.066,t)));
    lamps.visible=t>=212.258;
  };
}

// The offline Match compositor places moving pulses on these same splines.
export function traceLoom(fibre:(i:number,points:number[][],r:number,start:number)=>void){
  for(const s of signs){
    for(let j=0;j<3;j++){
      const i=s<0?j:5-j,d=(1-j)*.122;
      const x=s*(.318+d),tip=s*(1.012+d);
      fibre(i,[[tip,-5.79,.97],[tip,-5.43,1.097],[tip-.13*s,-5.18+d,1.16],
        [x+.125*s,-4.57+d,1.12],[x,-4.22,1.075],[x,-3.66,1.058],
        [x,-2.63,1.19],[x,-1.84,1.067]],.052,0);
      for(let k=0;k<2;k++){
        const y=chipY+k*3,offset=d*.78,run=s*((k?.154:.48)+offset);
        const path=[[s*((k?.189:.473)+offset),-.41,1.06],[run,.011,1.165]];
        if(k)path.push([run,.86,1.054],[run,2.03,1.007],[run,2.82,1.158]);
        path.push([run,y-.37,1.074],[run+s*.083,y-.093-offset,1.026],
          [s*.645,y+.059-offset,.956],[s*.83,y+.067-offset,.82]);
        fibre(i,path,.041,5.16);
      }
    }
  }
}

// Detachable optical harness. A pair of three-fibre looms from the front
// cages fan out at the switch to four short links, each with its own ferrule.
function harness(parent:T.Group){
  const spine=node(parent),b=machining(spine),fibres:T.TubeGeometry[]=[];
  spine.name='Optical / six-channel harness';
  const clock={value:0};
  function fibre(i:number,points:number[][],r:number,start:number){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const tube=new T.TubeGeometry(curve,48,r,8),uv=tube.getAttribute('uv');
    const rgb=new T.Color(silk[i]),colors=new Float32Array(uv.count*3),length=curve.getLength();
    for(let j=0;j<uv.count;j++){
      rgb.toArray(colors,j*3);
      uv.setX(j,start+length*uv.getX(j));
    }
    tube.setAttribute('color',new T.BufferAttribute(colors,3));fibres.push(tube);
  }
  traceLoom(fibre);
  b.block(0,-1.15,.862,9.25,.563,.375,graphite);
  b.block(0,-1.152,1.06,8.918,.29,.04,steel);
  b.block(0,-1.15,.965,1.58,1.15,.356,black);
  b.block(0,-1.15,1.154,1.29,.91,.099,nickel);
  b.block(0,-1.15,1.21,1.16,.79,.061,oxide);
  for(let i=-5;i<=5;i++)b.block(i*.086,-1.15,1.246,.046,.52,.036,steel);
  for(const s of signs){
    b.block(s*4.55,-1.15,.883,.351,.872,.43,nickel);b.bolt(s*4.55,-1.15,1.111,.097);
    // Recess the two input sockets behind the grille. Leave the centre
    // channel clear under the crosspiece for the switch and its latch.
    b.block(s*1.012,-6.135,.789,.631,.54,.381,graphite);
    b.block(s*1.012,-5.928,.946,.58,.23,.213,nickel);
    b.block(s*1.012,-5.774,.975,.47,.134,.14,black);
    b.block(s*.318,-3.661,.634,.51,.284,.711,oxide);
    for(const edge of [-1,1])b.block(s*.318+.232*edge,-3.661,1.05,.045,.125,.19,steel);
    b.block(s*.318,-3.661,1.159,.52,.125,.068,steel);
    for(const dir of signs){
      b.block(s*.345,-1.15+dir*.599,1.064,.555,.185,.215,steel);
      b.block(s*.345,-1.15+dir*.71,1.063,.498,.101,.166,black);
    }
    for(let j=0;j<3;j++){
      const i=s<0?j:5-j,d=(1-j)*.122;
      b.block(s*(.34+d),-1.485,1.246,.078,.062,.026,silk[i],0,true);
    }
    for(const y of [chipY,chipY+3]){
      b.block(s*.825,y+.06,.683,.29,.656,.298,black);
      b.block(s*.974,y+.06,.415,.068,.625,.422,steel);
      b.block(s*.824,y+.06,.86,.255,.524,.125,nickel);
      b.block(s*.746,y+.06,.862,.154,.43,.107,graphite);
      for(const end of signs)b.block(s*.83,y+.06+end*.292,.9,.142,.075,.061,gold);
    }
  }
  b.finish();
  const cable=new T.ShaderMaterial({vertexColors:true,uniforms:{clock},
    vertexShader:`varying vec3 pigment;varying vec3 n;varying float run;
      void main(){pigment=color;n=normalMatrix*normal;run=uv.x;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock;varying vec3 pigment;varying vec3 n;varying float run;
      void main(){
        float time=clock-212.245-run*.044;
        float on=smoothstep(0.,.055,time);
        float flash=on*exp(-19.*mod(max(0.,time),.766));
        vec3 N=normalize(n);
        float shine=pow(max(0.,dot(N,normalize(vec3(-.32,.77,.54)))),19.);
        vec3 col=pigment*(.38+.62*max(N.y,0.))*(.43+on+flash*2.5);
        gl_FragColor=vec4(col+.21*shine+.35*flash,1.);
        #include <colorspace_fragment>
      }`});
  spine.add(new T.Mesh(mergeGeometries(fibres),cable));
  return (t:number)=>{
    clock.value=t;
    spine.visible=t>211.49;spine.position.z=15*(1-ramp(211.49,212.258,t))+.08*seatBounce(t-212.258);
  };
}
export function server(world:T.Group){
  const root=node(world);root.name='RF 013 / compute tray';
  const fit=packages(root),seat=chassis(node(root)),blades=signs.map(s=>populate(root,s)),control=receiver(root),connect=harness(root);
  return (t:number)=>{
    fit(t);seat(t);blades.forEach(fn=>fn(t));control(t);connect(t);
    root.position.y=travel*ramp(214.68,215.335,t);
  };
}
