import * as T from 'three';
import { black, copper, machining, nickel, node, oxide, steel } from '../studio/machining';
import { ramp, silk } from '../sugar/design';
import { ice, gold } from './package';
import { slot, travel, vents } from './tray';

const sides=[-1,1],pitch=12.38;

// The foreground rack has an actual empty slot. The other drawers travel
// independently, with longer excursions close to the occupied centre line.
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
      rails.block(6.025*s,0,z,.12,13.22,2.92,oxide);
      rails.block(6.103*s,0,z,.062,12.77,2.64,'#202c40');
      for(let a=0;a<8;a++)rails.block(6.142*s,a*.46-5.44,z,.042,.24,1.66,black);
      rails.block(6.142*s,5.65,z,.042,.21,1.42,k%3?steel:copper);
    }
    rails.rod(s*5.27,5.5,.486,.185,35.66,copper);
    for(let i=-11;i<=11;i++){
      const z=i*slot;
      rails.block(s*5.17,0,z+.135,.163,14.112,.29,steel);
      rails.block(s*5.248,-7.17,z+.78,.114,.38,.72,black);
      rails.bolt(s*5.67,-7.28,z+.518,.089);
      for(let j=0;j<2;j++){
        const x=s*(3.103+.654*j),h=z+.62;
        c.block(x,-7.425,h,.429,.599,.232,black);
        c.cable([[x,-7.41,h],[x,-7.96,h],[s*4.11,-8.32,h-.148],
          [s*5.81,-8.17,h-.6-.51*j],[s*5.75,-7.71,h-1.16]],.064,(i+2*j)%7?oxide:'#9c662e');
      }
    }
  }
  rails.block(0,7.39,.48,11.4,.29,35.4,black);
  for(let j=-5;j<=5;j++)rails.block(j*.866,7.19,.48,.17,.104,35.22,steel);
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
    // Keep the last third of each chassis captive in its own rails. The
    // upper and lower waves meet at the empty slot just before insertion.
    const rank=(11-Math.abs(i))/10;
    const finish=213.14+1.39*rank+(i<0?.105:0);
    drawers.push({drawer,finish,reach:4.3+5.6*rank});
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
    // The entire loaded carrier approaches along the clear aisle. None of
    // the trays change thickness or switch on while the lens is on them.
    const approach=1-ramp(211.73,213.31,t);
    rack.position.y=travel+82*approach**2+9*approach;
    for(const {drawer,finish,reach} of drawers){
      const seat=ramp(finish-.71,finish,t);
      drawer.position.y=-reach*(1-seat);
    }
    const plug=ramp(215.407,215.866,t);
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
        float phase=clock-215.27-.066*min(abs(j),12.)-.012*abs(i-11.);
        float delay=clamp(j+3.,0.,11.)*.024;
        float strike=exp(-abs(clock-217.639-delay-(p.x>0.?.195:0.))*15.)
          +exp(-abs(clock-218.035-delay)*13.)+exp(-abs(clock-218.633-delay)*11.);
        float on=smoothstep(0.,.21,phase);
        float band=1.-smoothstep(.34,.46,abs(f.y-.5));
        vec3 base=texture2D(face,vec2(f.x,(f.y-.5)*1.24+.5)).rgb;
        vec3 col=mix(vec3(.003,.006,.01),base.bgr*(.042+.091*seed),band);
        float dx=abs(f.x-.5);
        vec2 q=vec2((fract(dx*16.-.31)-.5)*.86,1.89*(f.y-.413));
        float lamps=step(.21,dx)*step(dx,.462)*exp(-dot(q,q)*72.);
        vec3 diode=seed>.79?vec3(1.,.28,.041):vec3(.04,.74,.98);
        float twinkle=step(.24,fract(seed*71.+floor(clock*6.)*.62));
        col+=on*lamps*diode*(.35+twinkle*2.+strike*4.);
        col+=on*exp(-abs(dx-.479)*131.-abs(f.y-.51)*3.)*diode*(.64+strike);
        col+=vec3(.02,.39,.72)*exp(-abs(phase-.23)*9.8)*(.044+lamps+exp(-abs(dx-.41)*35.));
        float fog=1.-exp(-.000064*dot(p-cameraPosition,p-cameraPosition));
        vec3 mist=vec3(.002,.004,.009)*(1.-smoothstep(100.,500.,p.y));
        gl_FragColor=vec4(mix(col,mist,fog),1.);
        #include <colorspace_fragment>
      }`});
  const geometry=new T.PlaneGeometry(10.16,slot*23);
  for(const s of sides)for(let j=-45;j<=5;j++){
    if(j===-1&&s===1)continue; // the turntable fills this bay
    const rack=node(room),m=machining(rack);
    rack.rotation.z=-s*Math.PI/2;
    rack.position.set(s*19.72,travel-(j+1)*pitch,0);
    const screen=new T.Mesh(geometry,facade);screen.rotation.x=Math.PI/2;screen.position.set(0,-7.122,.479);rack.add(screen);
    m.block(0,0,.482,11.97,14.22,36.92,black);
    if(j< -12){
      for(const a of sides)m.block(5.54*a,-7.32,.48,.803,.574,36.98,oxide);
      m.finish();continue;
    }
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
    m.finish();
  }
}
// Parallel rows terminate on the same cross aisle. Leave a full apron
// between their end caps and the cella threshold at y=-128.
function crossAisle(room:T.Group){
  const m=machining(room);
  for(const side of sides)for(let lane=0;lane<4;lane++){
    const x=side*(19.72+lane*34.4);
    if(lane){
      m.block(x,53,.48,14.22,236,36.92,black);
      for(let j=0;j<19;j++){
        const y=travel+(j-6)*pitch;
        for(const d of sides){
          m.block(x+7.16*d,y,.48,.18,11.92,36.38,oxide);
          m.block(x+7.32*d,y-5.67,.48,.14,.44,36.92,steel);
          for(let k=-5;k<=5;k++)m.block(x+7.39*d,y-4.82,k*3.08,.1,.17,1.02,
            (k+j)%4?'#2684ad':'#ec8c51',0,true);
        }
      }
    }
    const end=travel-6.5*pitch;
    m.block(x,end,.48,14.39,.44,36.97,oxide);
    for(const d of sides){
      m.block(x+d*6.68,end-.26,.48,.31,.37,36.93,steel);
      m.block(x+d*6.22,end-.34,.48,.087,.18,34.91,'#42769a',0,true);
    }
    for(let k=-2;k<=2;k++){
      m.block(x,end-.3,k*6.98,11.84,.23,6.74,black);
      for(let n=0;n<6;n++)m.block(x,end-.47,k*6.98+2.42-n*.31,9.88,.13,.089,graphite);
      m.block(x-4.68,end-.49,k*6.98-1.65,1.16,.12,.145,k?'#2e88a9':copper,0,true);
    }
    const aisle=x-17.2*side;
    for(let j=0;j<16;j++)m.block(aisle,travel+(j-6)*pitch,20.48,1.23,10.68,.15,ice,0,true);
    for(const d of sides)m.block(aisle+d*7.33,-11,-18.122,.09,149,.05,'#4794ab',0,true);
    for(let n=0;n<9;n++)m.block(x-17*side,-74-n*6,-18.112,.13,2.5,.05,'#577c93',0,true);
  }
  for(const side of sides)m.block(side*78,20,-18.46,95,296,.59,graphite);
  m.block(0,-70,23.7,247,2.4,1.12,oxide);
  for(let k=-7;k<=7;k++)m.block(k*15,-70,23,12.68,.33,.25,ice,0,true);
  m.finish();
}
const graphite='#38435b';
function aisle(room:T.Group,clock:{value:number}){
  const floor=new T.Mesh(new T.PlaneGeometry(61,752),new T.ShaderMaterial({uniforms:{clock},
    vertexShader:`varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 p;uniform float clock;
      void main(){
        vec2 grid=p.xy/6.19;vec2 q=abs(fract(grid)-.5);
        float tile=fract(16.5*sin(dot(floor(grid),vec2(11.67,31.7))));
        float x=abs(p.x),seam=smoothstep(.486,.5,max(q.x,q.y));
        vec3 eye=normalize(cameraPosition-p);
        float power=smoothstep(215.72,216.31,clock-abs(p.y)*.017);
        float streak=.4+.6*abs(sin(p.y*.61+sin(p.y*2.47)));
        vec3 col=vec3(.016,.026,.052)*(.54+.4*tile)*(1.-.77*seam);
        col+=vec3(.35,.65,1.)*power*(.23*exp(-abs(x-9.76)*1.3)+.15*exp(-abs(x-3.7)*1.7)*streak);
        col+=vec3(.36,.67,1.)*power*exp(-abs(x-9.86)*21.);
        col+=vec3(.031,.078,.13)*power*(1.-eye.z)*(.3+streak);
        // Match the ink of the cella and carry its two inlaid lines
        // back through the last four banks of cabinets.
        float join=smoothstep(-128.,-78.,p.y);
        vec3 edge=p.x<0.?vec3(1.,.123,.03):vec3(.011,.68,.46);
        vec3 stone=vec3(.00243,.00478,.00914)+.064*seam;
        stone+=edge*(1.-smoothstep(.07,.12,abs(x-9.857)));
        col=mix(stone,col,join);
        col=mix(col,vec3(.0002,.0006,.001),smoothstep(110.,480.,p.y));
        gl_FragColor=vec4(col*mix(.52,1.,smoothstep(215.34,216.3,clock)),1.);
        #include <colorspace_fragment>
      }`}));
  floor.position.set(0,248,-18.164);room.add(floor);
  const ceiling=node(room),m=machining(ceiling);
  // The last real bay fades into a black light trap.
  const haze=new T.Mesh(new T.PlaneGeometry(82,65),new T.MeshBasicMaterial({color:0x010205,fog:false}));
  haze.rotation.x=Math.PI/2;haze.position.set(0,569,1.9);room.add(haze);
  // A receiving cradle in the one vacant bay, behind the swept volume
  // of the turning rack. The side guides line up with the slide below.
  m.block(27.8,travel,.48,.66,pitch,36.89,black);
  for(const sign of sides){
    m.block(27.34,travel+sign*4.87,.48,.43,1.64,36.42,steel);
    m.block(27.08,travel+sign*4.86,.48,.13,.21,35.72,'#4898aa',0,true);
    for(let i=-5;i<=5;i++){
      m.block(27.27,travel+sign*1.99,.48+i*3.16,.24,3.86,3.02,oxide);
      m.block(27.12,travel+sign*1.99,.48+i*3.16,.085,2.99,.093,i%4?steel:copper);
    }
  }
  m.block(0,220,25.17,248,696,1.26,black);
  for(const s of sides){
    m.block(s*10.83,20,20.18,1.24,296,2.8,oxide);
    m.block(s*10.83,20,18.712,.261,296,.08,'#8092ce',0,true);
    for(let i=0;i<6;i++)m.rod((4.83+i*.683)*s,20,22.72,.26,296,i===2?copper:steel,'y');
    m.block(3.537*s,20,21.69,1.06,296,.83,steel);
    for(let i=-45;i<=10;i++){
      const y=travel-(i+1)*pitch;
      m.block(3.537*s,y,21.23,.68,11.64,.148,i< -12?new T.Color(ice).multiplyScalar(Math.exp((i+12)*.119)).getStyle():ice,0,true);
      m.block(8.9*s,y,23.69,11.26,.365,1.5,steel);
      m.block(12*s,y,21.46,2.3,.65,5.9,oxide);
    }
  }
  for(let i=0;i<6;i++)m.rod((i-2.5)*.38,20,21.77,.095,296,silk[i],'y',true);
  m.finish();
}

// The tray stays parented to the rack as the entire carriage turns and
// slides into the one open bay. No cut from a frontal rack to a corridor.
export function hall(world:T.Group,carriage:T.Group){
  const room=node(world),clock={value:0};
  const stack=cabinet(carriage);
  rows(room,clock);aisle(room,clock);crossAisle(room);
  return (t:number)=>{
    stack(t);
    // Turn in the aisle first. The far corners must clear the neighbouring
    // uprights before the carriage can travel sideways into the opening.
    const spin=-Math.PI*.5*ramp(215.78,216.76,t),slide=ramp(216.64,217.51,t);
    carriage.rotation.z=spin;
    carriage.position.set(19.72*slide+travel*Math.sin(spin),travel*(1-Math.cos(spin)),0);
    clock.value=t;
  };
}
