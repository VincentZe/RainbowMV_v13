import * as T from 'three';
import { hash2 } from '../util';
import { PI, sin, cos, tau, ramp } from '../sugar/design';
import { deck } from './approach';
import { ceramic, coal, ice, iron, kit, plate, steel, white, warm, type Pipe } from './works';

const ochre='#ec9c26',glass='#264553';

// A chord of the roundhouse, local +Z facing in. The gallery below the
// windows connects to a stair flight, giving the bridge a human scale cue.
function booth(world:T.Scene){
  const room=new T.Group(),k=kit(room),a=-1.34;
  room.name='RF_Dispatch';room.rotation.y=a+PI;
  room.position.set(sin(a)*27.6,deck+6,cos(a)*27.6);world.add(room);
  k.box(0,2.58,-2.25,19,5.5,.45,iron);
  for(const y of [0,4.87]){
    k.box(0,y,0,19.2,.77,5.4,steel);
    k.box(0,y+.18,2.76,19.4,.14,.13,ceramic);
    k.box(0,y-.34,2.66,18.97,.114,.3,ochre,true);
  }
  for(let i=-3;i<=3;i++){
    const x=2.62*i;
    k.box(x,2.67,-1.97,2.54,2.38,.22,glass);
    k.box(x,4.35,0,2.05,.08,.51,white,true);
    k.box(x,.9,.62,2.49,1.14,1.46,iron);
    k.box(x,1.6,.27,2.33,.35,.72,steel,false,0,-.24);
    k.box(x,2.18,.2,1.76,.99,.4,coal);
    for(let j=0;j<6;j++){
      const h=.15+hash2(i+3,j)*.62;
      k.box(x+(j-2.5)*.255,1.79+h/2,.42,.163,h,.05,j===4?ochre:ice,true);
    }
  }
  for(let j=-7;j<=7;j+=2)k.box(j*1.31,2.39,2.32,.14,4.36,.37,iron,false,.0,.12);
  const pane=new T.Mesh(new T.PlaneGeometry(18.41,4.17),new T.MeshPhongMaterial({
    color:'#5598a9',specular:0xffe4b8,shininess:18,transparent:true,opacity:.33,depthWrite:false}));
  pane.position.set(0,2.48,2.33);pane.rotation.x=.12;room.add(pane);
  plate(room,'DISPATCH   /   13',6.45,1.07,white).position.set(5.84,5.21,2.92);
  for(const s of [-1,1]){
    k.box(9.47*s,2.45,0,.47,5.5,5.49,iron);
    k.box(s*7.27,-2.98,0,.8,6.1,3.94,steel);
    k.box(s*7.27,-1.83,2,.64,4.72,.55,steel,false,0,.64);
  }
  k.box(0,-.19,3.43,21.2,.41,1.95,iron);
  for(let j=0;j<=15;j++)k.box(-10.37+j*1.33,.55,4.36,.071,1.1,.071,ceramic);
  for(const y of [.52,1.07])k.box(-.38,y,4.36,20.2,.066,.067,y>1?ochre:steel);
  for(let j=0;j<28;j++){
    const x=8.98-.35*j,y=-.215*(j+1);
    k.box(x,y,5.17,.37,.117,1.67,steel);
    k.box(x-.16,y+.06,5.17,.044,.027,1.67,ceramic);
    if(j%3===0)k.box(x,y+.55,6.01,.063,1.12,.063,steel);
  }
  for(const y of [-3.32,-2.02])k.box(4.26,y,6.03,11.44,.112,.092,y<-3?iron:ochre,false,0,0,.551);
  k.finish();
}

function gallery(k:ReturnType<typeof kit>,pipe:Pipe){
  for(let i=0;i<48;i++){
    const a=i*tau/48;
    if(i<3||i>45)continue;
    const y=i<24?13.54:18.85;
    k.radial(a,29.1,y,3.97,.52,5.35,iron);
    k.radial(a,26.43,y,3.5,.33,.18,steel);
    k.radial(a,26.32,y-.11,3.28,.071,.09,i%6?ceramic:warm,true);
    for(const h of [.86,1.38])k.radial(a,26.53,y+h,3.54,.068,.082,h>1?ochre:steel);
    for(const j of [-1,0,1])k.radial(a+j*.044,26.54,y+.78,.075,1.22,.081,steel);
    // Cantilevered walk and diagonal kneebrace.
    k.box(29.52*sin(a),y-1.93,29.52*cos(a),.22,.26,6.1,steel,false,a,.55);
    if(i%2)continue;
    for(const [h,w,d] of [[6.73,2.05,2.52],[7.55,1.69,1.99],[16.6,1.19,1.38],[25.52,1.8,2.01],[26.32,2.27,3.01]]){
      k.radial(a,30.57,h,w,h===16.6?17.5:1.02,d,steel);
    }
    for(let j=-2;j<=2;j++)k.radial(a+j*.0074,29.86,16.56,.11,17.19,.16,j%2?iron:coal);
    k.radial(a,30.36,8.14,1.8,.141,1.85,ochre);
    k.radial(a,30.36,24.99,1.8,.13,1.85,ceramic);
    // Ground markings stop outside the support piers.
    k.radial(a,23.15,deck+.02,5.57,.028,.09,steel);
    for(let j=-4;j<=4;j++)k.radial(a+j*.016,23.51,deck+.02,.17,.025,.44,j%2?ochre:coal);
  }
  for(const side of [-1,1])for(let j=0;j<3;j++){
    const x=side*(24.1+j*.36),y=22.38-.37*j;
    pipe([[x,y,-15],[x,y,-11],[x,y-2.07,-4],[x,y,3],[x,y-.81,10],[x,y+1.48,17]],.09+j*.032,j===1?ochre:undefined);
    for(const [z,h] of [[-15,y],[17,y+1.48]]){
      k.cylinder(x,h,z,.23,.55,steel,false,PI/2);
      k.cylinder(x,h,z,.25,.14,ochre,false,PI/2);
      if(j===1){
        k.box(x,h,z,.35,1.71,.33,iron);
        k.box(x,(h+25.46)/2,z,.12,25.46-h,.12,ceramic);
        k.box(x,h,z+Math.sign(z)*.58,2.21,1.69,.7,steel);
      }
    }
  }
}

function oculus(k:ReturnType<typeof kit>,lights:ReturnType<typeof kit>[]){
  k.drum(32.74,11.37,9.1,iron);
  for(const y of [27.3,28.55,31.74,34.87]){
    k.drum(y,10.94,.58,steel);k.drum(y-.33,10.89,.092,y>30?white:ochre,true);
  }
  for(let i=0;i<48;i++){
    const a=tau*i/48;
    k.radial(a,11.11,31.38,.24,8.13,.46,steel);
    k.radial(a,11.27,30.45,.94,2.2,.18,i%4?glass:white,i%4===0);
    k.radial(a,22.12,28.6,.54,1.65,22.3,steel);
    lights[Math.floor(i/8)].radial(a,21.5,27.68,.18,.14,14,i%4?white:ochre,true);
    if(i%2)continue;
    k.radial(a,21.5,25.41,.48,.21,21.5,iron);
    for(let j=0;j<8;j++){
      const r=12.32+2.57*j;
      k.box(sin(a)*r,26.63,cos(a)*r,.22,.23,3.44,steel,false,a,j%2?.73:-.73);
    }
    k.radial(a,13.85,25.24,1.42,.49,.9,coal);
    lights[Math.floor(i/8)].radial(a,13.85,24.95,1.34,.11,.79,white,true);
  }
}

export function upperHall(world:T.Scene,pipe:Pipe){
  const shell=new T.Group();shell.name='RF_HighBay';world.add(shell);
  const k=kit(shell),banks=Array.from({length:6},(_,i)=>{
    const bank=new T.Group();bank.name=`RF_WorkLight_0${i+1}`;shell.add(bank);return bank;
  });
  const lights=banks.map(b=>kit(b));
  booth(world);gallery(k,pipe);oculus(k,lights);k.finish();lights.forEach(l=>l.finish());
  const dust=new T.BufferGeometry(),xyz=[];
  for(let i=0;i<740;i++){
    const angle=hash2(i,41)*tau,r=hash2(i,42)*20;
    xyz.push(r*sin(angle),deck+1.08+hash2(i,43)*19,r*cos(angle));
  }
  dust.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  const motes=new T.Points(dust,new T.PointsMaterial({size:.035,transparent:true,
    color:white,opacity:.24,depthWrite:false,blending:T.AdditiveBlending}));
  shell.add(motes);
  return (t:number)=>{
    banks.forEach((bank,i)=>bank.visible=t<134.44+i*.062);
    motes.rotation.y=t*.08;motes.position.y=sin(t*1.74)*.45;
    motes.material.opacity=.19+.36*ramp(135.23,137.15,t);
  };
}
