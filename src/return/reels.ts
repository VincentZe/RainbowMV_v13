import * as T from 'three';
import { type rhythm, strike } from '../rhythm';
import { PI, tau, cos, sin, ramp, silk } from '../sugar/design';
import { kit, plate, feedX, coal, iron, steel, white, ice, warm } from '../reactor/works';
import { deck } from '../reactor/approach';

const chrome='#9ab3bc',slate='#182d3a';
type Sound=ReturnType<typeof rhythm>;
function group(parent:T.Object3D,x=0,y=0,z=0){
  const m=new T.Group();parent.add(m);m.position.set(x,y,z);return m;
}
// Recessed spokes, keyway and index ring. The fixed axle cap carries the
// number while the slotted drum turns underneath it.
function spool(parent:T.Group,x:number,y:number,z:number,r:number,speed:number,main=false){
  const hub=group(parent,x,y,z),rotor=group(hub),k=kit(rotor);hub.scale.setScalar(r);
  const disc=(rad:number,z:number,d:number,c:string)=>k.cylinder(0,0,z,rad,d,c,true,PI/2);
  disc(.95,-.29,.43,steel);disc(1,-.042,.09,coal);disc(.969,.017,.032,steel);
  disc(.93,.05,.045,iron);disc(.888,.079,.019,coal);disc(.84,.094,.024,main?warm:chrome);
  disc(.818,.116,.03,coal);disc(.73,.145,.032,steel);disc(.674,.165,.023,iron);
  disc(.325,.191,.077,coal);disc(.271,.233,.035,steel);disc(.172,.263,.04,coal);
  if(!main)disc(.114,.291,.019,speed>0?ice:warm);
  for(let j=0;j<48;j++){
    const a=tau*j/48,u=cos(a),v=sin(a);
    k.box(.877*u,.877*v,.099,j%4?.019:.041,.014,.024,j%4?steel:white,true,0,0,a);
    if(j%6)continue;
    k.cylinder(.532*u,.532*v,.185,.102,.047,coal,true,PI/2);
    k.cylinder(.771*u,.771*v,.153,.021,.041,j?chrome:warm,true,PI/2);
    k.box(.48*u,.48*v,.184,.372,.018,.02,coal,true,0,0,a);
  }
  k.finish();
  if(main){
    const cap=kit(hub);cap.cylinder(0,0,.295,.34,.09,coal,true,PI/2);cap.finish();
    plate(hub,'06',.467,.369,white).position.z=.344;
  }
  return (t:number,b:number)=>{
    const a=t-123.12;
    rotor.rotation.z=speed*(main ? Math.min(0,a)*.28-Math.max(0,a)*2.6-.23*b : t+.13*b);
  };
}

function wall(root:T.Group){
  const k=kit(root),wheels:ReturnType<typeof spool>[]=[];
  for(let j=-16;j<=-3;j++){
    const x=j*2.17;
    k.box(x,12,95.01,2.13,24,.55,slate,true);
    k.box(x-.93,12,95.38,.069,24,.06,steel,true);
    k.box(x-.83,12,95.38,.04,24,.06,chrome,true);
    for(let i=-2;i<4;i++)k.box(x,9.06+i*2.18,95.73,2.1,.12,.16,steel,true);
  }
  for(let i=-10;i<=-2;i++){
    const x=2.86*i;
    for(const s of [-1,1]){
      const y=10.76+s*(3.48+.43*sin(i));
      wheels.push(spool(root,x,y,97.3,1.34,-s*1.41));
      k.box(x,y,96.1,.61,5.53,.85,iron,true);
      k.box(x-.187,y,96.6,.048,5.53,.14,ice,true);
    }
  }
  for(let j=0;j<4;j++)k.axle(-18.65,8.18+.19*j,97.41,.076,28.3,j===3?warm:steel,true);
  for(const x of [-24.2,-19.1,-15.43,-12.5,-8.84,-4.41]){
    k.box(x,12.14,98.69,.33,2.74,.41,coal,true);
    k.box(x,12.14,98.902,.131,2.71,.03,steel,true);
    k.box(x-.03,12.14,98.925,.049,2.71,.026,ice,true);
    for(const side of [-1,1]){
      k.box(x,12.14+side*1.16,98.991,.6,.48,.14,iron,true);
      k.cylinder(x,12.14+side*1.16,99.11,.135,.15,chrome,true,PI/2);
    }
  }
  // Open throat at the corner. Guides sit on the outside of the bend,
  // clear of the swept ribbon and the banking camera.
  k.box(-11,4.83,103,54,.54,29,coal,true);
  k.box(-11,21.22,103,54,.41,29,iron,true);
  k.box(9.39,12,100,1,22,22,slate,true);
  for(let j=0;j<9;j++){
    k.axle(-13.79,15.66+j*.34,96,.11,39,j===1?ice:steel,true);
    k.box(8.71,12,92+1.67*j,.27,20,.56,steel,true);
    k.box(8.51,12,92+1.67*j,.06,8,.105,j%2?warm:chrome,true);
  }
  for(const s of [-1,1]){
    k.box(5.1*s,11.1,95.54,.64,15,.93,iron,true);
    k.box(5.24*s,11.1,96.03,.076,13,.041,ice,true);
    for(let i=0;i<4;i++)k.box(s*(4.47+i*.34),6.49,96,.28,.31,8.27,i===1?warm:steel,true);
    for(let i=0;i<6;i++)k.box(s*4.57,14.1+.29*i,96,.62,.15,.15,i%2?warm:white,true);
    wheels.push(spool(root,5.59*s,14.44,96.04,1.5,-1.6*s));
  }
  k.box(0,16.17,95.5,11.04,.87,.91,iron,true);
  k.box(0,15.8,96,9.98,.11,.12,ice,true);
  k.box(-5.8,8.8,97.95,2.32,4.84,.55,coal,true);
  k.box(-5.8,8.8,98.29,2.1,4.66,.4,iron,true);
  for(let j=-6;j<=6;j++)k.box(-5.8+j*.153,11.21,98.56,.092,.19,.09,warm,true,0,0,-.43);
  wheels.push(spool(root,-5.8,9.29,99.46,1.54,1.19,true));
  const id=plate(root,'RETURN',2.26,.49,warm);id.position.set(-9.14,8.4,99.35);
  k.box(-8.64,8.4,99.27,3.51,.64,.1,coal,true);
  for(let j=0;j<3;j++)for(const s of [-1,1])k.box(-7.79+j*.28,8.4+s*.085,99.35,.088,.247,.061,warm,true,0,0,s*.62);
  const grips=[-1,1].map(s=>{
    const jaw=group(root,-8.81,9.77,99.09),d=kit(jaw);
    d.box(0,0,0,.77,.34,.52,coal,true);d.box(0,0,.286,.65,.18,.052,steel,true);
    d.box(0,-s*.15,.19,.81,.074,.29,warm,true);
    for(const b of [-1,1])d.cylinder(.246*b,0,.33,.046,.062,white,true,PI/2);
    d.finish();return jaw;
  });
  k.finish();
  return (t:number,b:number)=>{
    wheels.forEach(wheel=>wheel(t,b));
    const open=1-ramp(122.735,122.927,t)+ramp(123.15,123.52,t);
    grips.forEach((g,i)=>{
      g.position.y=9.77+(i*2-1)*(.343+.52*open);
      g.position.z=99.09-.87*ramp(123.18,123.49,t);
    });
  };
}

// UV distance is measured along the whole run. Paint moves left on the five
// feed lanes, right on the loose band even after the ninety degree turn.
function stripe(i:number){
  const gray=i===5,s=document.createElement('canvas');s.width=1024;s.height=96;
  const c=s.getContext('2d')!;
  c.fillStyle=gray?'#95a2ab':silk[i];c.fillRect(0,0,1024,96);
  c.fillStyle='#14212e66';c.fillRect(0,76,1024,20);
  c.fillStyle='#ffffffbb';c.fillRect(0,6,1024,5);c.fillRect(348,19,184,5);c.fillRect(764,18,72,5);
  c.fillStyle='#ffffff63';c.fillRect(449,27,349,3);
  c.translate(143,44);c.scale(gray?1:-1,1);
  for(let j=0;j<3;j++){
    c.beginPath();for(const [x,y] of [[-16,-22],[0,-22],[21,0],[0,22],[-16,22],[5,0]])c.lineTo(x,y);
    c.closePath();c.fillStyle='#fffee6';c.fill();c.translate(37,0);
  }
  const map=new T.CanvasTexture(s);map.wrapS=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return map;
}

function web(root:T.Group,i:number){
  const loose=i===5,y=12.84-i*.363,z=98.45,x=(i-2.5)*.706;
  const head=loose?[[-33,7.7,98.99],[-13.6,8.87,98.99],[-11.8,9.74,98.99],[-8.81,9.77,98.99],[-6.96,10.27,99.02],[-5.8,10.76,99.02],[-3.7,10.49,99.08]]:
    [[-33,y,z],[-13,y,z],[-8,y,z],[-5,y,z],[-3.9,y,z]];
  const path=new T.CatmullRomCurve3([...head,[x-1.48,y-.16,z-.21],[x-.31,y-.81,z-1.49],[x,y-1.43,95.43],
    [x,7.23,90],[x,6.82,84],[x-.78,6.8,73],[x+.13,6.79,63],[x+.58,6.76,55],
    [x-.34,6.68,42],[x,6.57,34],[feedX(i),deck+.41,29.35],[feedX(i),deck+.19,28]]
    .map(v=>new T.Vector3(...v)));
  const map=stripe(i),n=580,geo=new T.PlaneGeometry(1,1,1,n),pos=geo.getAttribute('position'),uv=geo.getAttribute('uv');
  const tape=new T.Mesh(geo,new T.MeshBasicMaterial({map,side:T.DoubleSide,fog:false}));tape.frustumCulled=false;root.add(tape);
  const length=path.getLength();
  const steps=Array.from({length:n+1},(_,j)=>{
    const p=path.getPointAt(j/n),dir=path.getTangentAt(j/n);
    // Rotate the web's width from +Y into +X and project it onto the
    // local tangent plane. This avoids flipping a face at the steep drop.
    const turn=ramp(98.39,95.38,p.z),angle=turn*PI/2;
    const side=new T.Vector3(sin(angle),cos(angle),0).projectOnPlane(dir).normalize();
    const width=(loose ? .446 : .333)+turn*.247;
    side.multiplyScalar(width*.5*(1-.83*ramp(32,28,p.z)));
    for(let k=0;k<2;k++)uv.setXY(j*2+k,length*j/n/5.2+i*.248,1-k);
    return {p,side};
  });
  function update(t:number,b:number){
    const run=Math.max(0,t-123.12),take=ramp(123.12,123.34,t);
    map.offset.x=loose ? -run*1.29-.113*b : t*1.05+.086*b;
    if(!loose&&t>0)return;
    const snap=ramp(123.53,123.873,t)*(1-ramp(123.873,124.449,t));
    for(let j=0;j<=n;j++){
      const {p,side}=steps[j];let dx=0,dy=0,dz=0;
      if(loose){
        const spring=ramp(-6.4,-9.04,p.x)*(1-ramp(99.1,99.35,p.z));
        const grip=ramp(122.51,122.927,t)*(1-ramp(123.13,123.41,t));
        dy=spring*(1-.87*take+snap)*(.78*sin(p.x*1.61-run*7.96+1.13)+.22*sin(2.4*p.x-run*6))*(1-grip*Math.exp(-((p.x+8.81)**2)*4))+.27*spring*snap;
        dz=spring*snap*.67;
        const bend=ramp(97,90,p.z)*(1-ramp(39,28,p.z)),pulse=Math.exp(-(((p.z-52.3)/7.1)**2));
        dx=bend*(.51+.43*sin(p.z*.33-t*3.72)+.76*pulse);
        dy+=bend*(.74+.66*cos(p.z*.367-t*4.91)+2.65*pulse);
        // A second slack loop peels off to the right as the bridge clears.
        const flick=Math.exp(-(((p.z-32.38)/2.19)**2))*ramp(29.35,31,p.z);
        dx+=1.06*flick;dy+=2.35*flick;
      }
      for(let k=0;k<2;k++){
        const s=1-k*2;pos.setXYZ(j*2+k,p.x+dx+s*side.x,p.y+dy+s*side.y,p.z+dz+s*side.z);
      }
    }
    pos.needsUpdate=true;
  }
  update(0,0);return update;
}

function gantries(root:T.Group){
  const k=kit(root),wheels:ReturnType<typeof spool>[]=[];
  // Flat web bed over the intake pipes. The six guide shoes share the
  // coordinates of the sight glasses where the material turns into tubing.
  k.box(0,deck+.17,60.5,6.64,.34,63.5,coal,true);
  for(let i=0;i<6;i++){
    const x=feedX(i);
    k.box(x,deck+.215,28.91,.314,.47,.64,iron,true);
    k.axle(x,deck+.45,29.15,.082,.323,steel,true);
    k.box(x,deck+.464,28.86,.217,.032,.085,i===5?chrome:silk[i],true);
  }
  for(let i=0;i<59;i++){
    const z=29.27+i*1.07;
    k.box(0,deck+.346,z,6.62,.01,.069,slate,true);
    for(const s of [-1,1]){
      k.box(s*3.17,deck+.358,z,.11,.027,.72,i%5?steel:ice,true);
      k.box(s*2.96,deck+.359,z,.189,.028,.056,i%4?slate:warm,true,.48*s);
    }
  }
  for(const [i,z] of [89.8,76.76,70.4,63.55,55.74,29.5].entries()){
    const high=i===5 ? 12.04 : i===0||i===4 ? 12.94 : 10.92;
    for(const s of [-1,1]){
      k.box(s*4.44,10,z,.92,8.2,.74,iron,true);
      k.box(s*4.1,10,z+.383,.032,6.72,.022,ice,true);
      k.box(s*3.65,high-.37,z,.36,2.14,.48,steel,true,0,0,-s*.74);
      wheels.push(spool(root,s*4.07,8.05,z+.6,1.11,s*1.75));
      for(let j=0;j<6;j++)k.box(s*4.51,high-.78-j*.264,z+.414,.4,.131,.065,j%3?steel:warm,true,0,0,.14);
    }
    k.box(0,high,z,10.52,1.12,.8,coal,true);
    k.box(0,high-.47,z+.404,8.84,.07,.1,ice,true);
    for(let j=-16;j<=16;j++)k.box(.252*j,high-.242,z+.432,.147,.23,.043,warm,true,0,0,-.52);
    if(i===0||i===4)plate(root,i===0?'RETURN     /     06':'RF    /    13',3.5,.59,white).position.set(0,high+.21,z+.469);
  }
  k.finish();return wheels;
}
export function recoveryLine(world:T.Scene){
  const root=group(world),reel=wall(root),wheels=gantries(root);
  const lanes=silk.map((_,i)=>web(root,i));
  const packets=[125.233,126.193,127.732].map((at,i)=>{
    const runners=(i===2?[-1,1]:[i?1:-1]).map(s=>{
      const m=new T.Mesh(new T.BoxGeometry(.142,.068,1),new T.MeshBasicMaterial({color:i===1?warm:ice}));
      root.add(m);m.position.set(s*3.17,deck+.416,0);return m;
    });
    return (t:number)=>{
      const u=ramp(at-.18,at+.49,t);
      for(const m of runners){
        m.visible=u>0&&u<1;
        m.position.z=([79,61,40][i])-u*[25,22,10][i];
        m.scale.z=.05+Math.sin(Math.PI*u)*4.31;
      }
    };
  });
  const start=strike('kick',123.12).travel;
  return (t:number,r:Sound)=>{
    root.visible=t>=122&&t<128.3;
    if(!root.visible)return;
    const pull=Math.max(0,r.drive-start);
    packets.forEach(move=>move(t));
    reel(t,pull);wheels.forEach(turn=>turn(t,r.drive));lanes.forEach((move,i)=>move(t,i===5?pull:r.drive));
  };
}
