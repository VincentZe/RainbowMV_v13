import * as T from 'three';
import { black, copper, machining, nickel, node, oxide, steel } from '../machining';
import { ramp, silk } from '../sugar/design';
import { hash2 } from '../util';
import { ice, gold } from './package';
import { slot, travel, vents } from './tray';

const sides=[-1,1],pitch=12.38;

// The foreground rack has an actual empty slot. The other drawers travel
// independently, with shorter excursions close to the occupied centre line.
function cabinet(world:T.Group){
  const rack=node(world,0,travel,0),rails=machining(rack),loom=node(rack),c=machining(loom);
  for(const s of sides){
    rails.block(s*5.96,0,.48,.25,14.73,36.84,black);
    for(const v of sides){
      rails.block(s*5.685,v*7.09,.48,.827,.808,36.886,oxide);
      rails.block(s*5.91,v*7.51,.48,.102,.11,36.724,steel);
      rails.block(s*5.311,v*7.507,.48,.075,.069,36.312,nickel);
    }
    rails.block(0,0,.48+18.14*s,12.12,14.81,.83,oxide);
    rails.block(0,-7.432,.48+18.14*s,11.62,.065,.318,steel);
    for(let k=-5;k<=5;k++){
      const z=k*3.08+.48;
      rails.block(6.1*s,0,z,.18,13.22,2.92,oxide);
      rails.block(6.22*s,0,z,.12,12.77,2.64,'#202c40');
      for(let a=0;a<8;a++)rails.block(6.31*s,a*.46-5.44,z,.13,.24,1.66,black);
      rails.block(6.31*s,5.65,z,.1,.21,1.42,k%3?steel:copper);
    }
    rails.rod(s*5.27,5.5,.486,.185,35.66,copper);
    for(let i=-11;i<=11;i++){
      const z=i*slot;
      rails.block(s*5.17,0,z+.135,.163,14.112,.29,steel);
      rails.block(s*5.157,-7.17,z+.78,.26,.38,.72,black);
      rails.bolt(s*5.67,-7.28,z+.518,.089);
      for(let j=0;j<2;j++){
        const x=s*(3.103+.654*j),h=z+.62;
        c.block(x,-7.425,h,.429,.599,.232,black);
        c.cable([[x,-7.41,h],[x,-7.96,h],[s*4.11,-8.32,h-.148],
          [s*5.81,-8.17,h-.6-.51*j],[s*5.75,-7.71,h-1.16]],.064,(i+2*j)%7?oxide:'#9c662e');
      }
    }
  }
  rails.block(0,7.11,.48,11.4,.41,35.4,black);
  for(let j=-5;j<=5;j++)rails.block(j*.866,6.85,.48,.17,.18,35.22,steel);
  rails.finish();c.finish();
  const face=new T.MeshBasicMaterial({map:vents(),color:0xa8a4ac});
  const geo=new T.PlaneGeometry(9.971,1.196);
  const drawers:{drawer:T.Group,finish:number,reach:number}[]=[];
  for(let i=-11;i<=11;i++){
    if(!i)continue;
    const drawer=node(rack,0,0,i*slot),b=machining(drawer);
    b.block(0,0,.479,10,14.14,1.24,'#32394b');
    b.block(0,0,1.11,9.76,13.98,.06,oxide);
    for(const s of sides){
      b.block(s*4.88,-7.16,.51,.146,.204,1.23,steel);
      b.block(s*4.48,-7.27,.28,.9,.098,.106,gold);
      b.block(s*2.28,1.292,1.166,3.66,8.38,.094,black);
    }
    b.finish();
    const panel=new T.Mesh(geo,face);panel.rotation.x=Math.PI/2;panel.position.set(0,-7.095,.476);drawer.add(panel);
    const finish=213.024+1.54*(11-Math.abs(i))/10+(i<0?.105:0);
    drawers.push({drawer,finish,reach:5.6+8*hash2(i,4)});
  }
  const lights=Array.from({length:12},(_,i)=>{
    const lamps=node(rack),b=machining(lamps);
    for(const s of sides)for(const v of sides){
      const z=.44+v*i*slot;
      for(let j=0;j<4;j++)b.block(s*(2.462+.61*j),-7.122,z,.138,.03,.068,j%3?ice:'#5affb0',0,true);
      b.block(s*5.578,-7.533,z,.165,.033,.932,silk[i%6],0,true);
    }
    b.finish();return lamps;
  });
  return (t:number)=>{
    rack.visible=t>=212.258;if(!rack.visible)return;
    const approach=1-ramp(212.258,213.024,t);
    rack.position.y=travel+318*approach**3+11*approach;
    for(const {drawer,finish,reach} of drawers){
      const slide=ramp(finish-.65,finish,t);
      drawer.visible=slide>0;
      drawer.position.y=-reach*(1-slide);
      drawer.scale.z=ramp(0,.09,slide);
    }
    const plug=ramp(215.335,215.866,t);
    loom.visible=plug>0;loom.scale.y=plug;loom.position.y=-7.1*(1-plug);
    lights.forEach((g,i)=>g.visible=t>=215.335+i*.055);
  };
}

// At aisle scale use a tiled face with recessed slots and an animated
// activity mask. All rows share the same grille as the original server.
function rows(room:T.Group,clock:{value:number}){
  const facade=new T.ShaderMaterial({uniforms:{clock,face:{value:vents()}},
    vertexShader:`varying vec2 v;varying vec3 p;
      void main(){v=uv;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec2 v;varying vec3 p;uniform float clock;uniform sampler2D face;
      void main(){
        vec2 cell=v*vec2(1.,23.);float i=floor(cell.y),j=floor(-p.y/12.38+.6);
        vec2 f=vec2(v.x,fract(cell.y));
        float seed=fract(sin(23.*i+14.2*j+sign(p.x))*562.1);
        float phase=clock-216.08-.164*j-.017*abs(i-11.);
        float on=smoothstep(0.,.21,phase);
        float band=1.-smoothstep(.34,.46,abs(f.y-.5));
        vec3 base=texture2D(face,vec2(f.x,(f.y-.5)*1.24+.5)).rgb;
        vec3 col=mix(vec3(.003,.006,.01),base.bgr*(.042+.091*seed),band);
        float dx=abs(f.x-.5);
        vec2 q=vec2((fract(dx*16.-.31)-.5)*.86,1.89*(f.y-.413));
        float lamps=step(.21,dx)*step(dx,.462)*exp(-dot(q,q)*72.);
        vec3 diode=seed>.79?vec3(1.,.28,.041):vec3(.04,.74,.98);
        float twinkle=step(.24,fract(seed*71.+floor(clock*6.)*.62));
        col+=on*lamps*diode*(.35+twinkle*2.);
        col+=on*exp(-abs(dx-.479)*131.-abs(f.y-.51)*3.)*diode*.64;
        col+=vec3(.02,.39,.72)*exp(-abs(phase-.23)*9.8)*(.044+lamps+exp(-abs(dx-.41)*35.));
        float fog=1.-exp(-.000064*dot(p-cameraPosition,p-cameraPosition));
        vec3 mist=vec3(.005,.013,.035)+vec3(.018,.055,.098)*smoothstep(100.,520.,p.y);
        gl_FragColor=vec4(mix(col,mist,fog),1.);
        #include <colorspace_fragment>
      }`});
  const geometry=new T.PlaneGeometry(10.16,slot*23);
  const bays:{rack:T.Group,j:number,s:number}[]=[];
  for(const s of sides)for(let j=-12;j<=10;j++){
    if(j===-1&&s===1)continue; // the turntable fills this bay
    const rack=node(room),m=machining(rack);
    rack.rotation.z=-s*Math.PI/2;
    const screen=new T.Mesh(geometry,facade);screen.rotation.x=Math.PI/2;screen.position.set(0,-7.122,.479);rack.add(screen);
    m.block(0,0,.482,11.97,14.22,36.92,black);
    for(const a of sides){
      m.block(5.54*a,-7.32,.48,.803,.574,36.98,oxide);
      m.block(5.89*a,-7.647,.48,.054,.143,36.966,steel);
      m.block(5.238*a,-7.654,.58,.066,.108,35.412,'#405677');
      m.block(0,-7.47,.48+a*18.095,12.104,.75,.815,oxide);
      for(let k=0;k<5;k++)m.block(5.577*a,-7.635,k*7.59-14.7,.207,.065,.717,k===4?copper:steel);
      for(let k=-11;k<=11;k++){
        const z=k*slot+.47;
        m.block(4.584*a,-7.278,z,.574,.296,.184,graphite);
        if((k+j)%3===0)m.cable([[3.356*a,-7.125,z],[3.52*a,-7.814,z],[5.14*a,-8.078,z-.569],
          [5.449*a,-7.721,z-1.43]],.079,oxide);
      }
    }
    m.finish();bays.push({rack,j,s});
  }
  return (t:number)=>{
    for(const {rack,j,s} of bays){
      const start=215.66+Math.max(0,j)*.16,u=ramp(start,start+.68,t);
      rack.visible=u>0;
      rack.position.set(s*(19.72+27*(1-u)),travel-(j+1)*pitch,0);
    }
  };
}
const graphite='#38435b';
function aisle(room:T.Group,clock:{value:number}){
  const floor=new T.Mesh(new T.PlaneGeometry(61,794),new T.ShaderMaterial({uniforms:{clock},
    vertexShader:`varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 p;uniform float clock;
      void main(){
        vec2 grid=p.xy/6.19;vec2 q=abs(fract(grid)-.5);
        float tile=fract(16.5*sin(dot(floor(grid),vec2(11.67,31.7))));
        float x=abs(p.x),seam=smoothstep(.486,.5,max(q.x,q.y));
        vec3 eye=normalize(cameraPosition-p);
        float power=smoothstep(215.72,216.31,clock+p.y*.017);
        float streak=.4+.6*abs(sin(p.y*.61+sin(p.y*2.47)));
        vec3 col=vec3(.016,.026,.052)*(.54+.4*tile)*(1.-.77*seam);
        col+=vec3(.35,.65,1.)*power*(.23*exp(-abs(x-9.76)*1.3)+.15*exp(-abs(x-3.7)*1.7)*streak);
        col+=vec3(.36,.67,1.)*power*exp(-abs(x-9.86)*21.);
        col+=vec3(.031,.078,.13)*power*(1.-eye.z)*(.3+streak);
        col=mix(col,vec3(.023,.068,.133),smoothstep(125.,535.,p.y));
        gl_FragColor=vec4(col*smoothstep(215.34,216.3,clock),1.);
        #include <colorspace_fragment>
      }`}));
  floor.position.set(0,227,-18.164);room.add(floor);
  const ceiling=node(room),m=machining(ceiling);
  // At the vanishing point the visible detail is below a pixel. Continue
  // just the rails and lamps to the fog horizon, with no head wall.
  const far=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 p;
      void main(){
        float x=abs(p.x),z=p.z;
        float fade=smoothstep(142.,530.,p.y);
        float pulse=.5+.5*cos((p.y-15.4)*.5075);
        float lamps=exp(-abs(x-3.54)*2.3)+.28*exp(-abs(x-10.83)*4.);
        float led=(.18+.82*pulse)*pow(.5+.5*cos((z-.47)*4.08),4.);
        vec3 col=vec3(.005,.013,.035);
        col+=vec3(.21,.42,.63)*(z>20.?lamps:.055*led)*(1.-fade);
        gl_FragColor=vec4(mix(col,vec3(.023,.068,.133),fade),1.);
        #include <colorspace_fragment>
      }`});
  for(const s of sides){
    const bank=new T.Mesh(new T.PlaneGeometry(440,41),far);
    bank.rotation.set(Math.PI/2,0,Math.PI/2,'ZXY');
    bank.position.set(s*12.53,377,1.9);room.add(bank);
  }
  const roof=new T.Mesh(new T.PlaneGeometry(26,440),far);
  roof.position.set(0,387,21.4);room.add(roof);
  const haze=new T.Mesh(new T.PlaneGeometry(26,41),new T.MeshBasicMaterial({color:new T.Color(.023,.068,.133),fog:false}));
  haze.rotation.x=Math.PI/2;haze.position.set(0,596,1.9);room.add(haze);
  m.block(0,13,25.17,61,310,1.26,black);
  for(const s of sides){
    m.block(s*10.83,13,20.18,1.24,310,2.8,oxide);
    m.block(s*10.83,13,18.712,.261,310,.08,'#8092ce',0,true);
    for(let i=0;i<6;i++)m.rod((4.83+i*.683)*s,13,22.72,.26,310,i===2?copper:steel,'y');
    m.block(3.537*s,13,21.69,1.06,310,.83,steel);
    for(let i=-12;i<=10;i++){
      const y=travel-(i+1)*pitch;
      m.block(3.537*s,y,21.23,.68,11.64,.148,ice,0,true);
      m.block(8.9*s,y,23.69,11.26,.365,1.5,steel);
      m.block(12*s,y,21.46,2.3,.65,5.9,oxide);
    }
  }
  for(let i=0;i<6;i++)m.rod((i-2.5)*.38,13,21.77,.095,310,silk[i],'y',true);
  m.finish();return ceiling;
}

// The tray stays parented to the rack as the entire carriage turns and
// slides into the one open bay. No cut from a frontal rack to a corridor.
export function hall(world:T.Group,carriage:T.Group){
  const room=node(world),clock={value:0};
  const stack=cabinet(carriage),unfold=rows(room,clock),ceiling=aisle(room,clock);
  return (t:number)=>{
    stack(t);
    const spin=-Math.PI*.5*ramp(215.91,217.09,t),slide=ramp(216.14,217.48,t);
    carriage.rotation.z=spin;
    carriage.position.set(19.72*slide+travel*Math.sin(spin),travel*(1-Math.cos(spin)),0);
    room.visible=t>=215.34;
    if(!room.visible)return;
    clock.value=t;unfold(t);
    ceiling.position.z=34*(1-ramp(215.335,216.865,t));
  };
}
