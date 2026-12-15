import * as T from 'three';
import { aqua, black, castings, copper, machining, nickel, node, oxide, steel } from '../machining';
import { ramp, silk } from '../sugar/design';
import { board, chipX, chipY, gold, packages } from './package';

const signs=[-1,1],brass='#c17b51',graphite='#282f3d';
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
    m.block(s*2.3,6.73,.398,4.08,.31,.74,black);
    for(let j=0;j<20;j++)m.block(s*(.52+j*.178),6.737,.793,.082,.231,.035,gold);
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
    gate.position.z=-1.39*(1-ramp(208.94,209.205,t));
    handles.forEach((h,i)=>h.rotation.z=(i?1:-1)*1.33*(1-ramp(215.16,215.335+i*.066,t)));
    lamps.visible=t>=212.258;
  };
}

function populate(root:T.Group,s:number){
  const blade=node(root,s*(-chipX),2.89,.206),m=machining(blade);
  board(blade,4.26,6.98);
  for(const sign of signs){
    for(let j=0;j<28;j++){
      const y=j*.226-3.02;
      m.block(sign*1.799,y,.078,.34,.191,.158,black);
      m.block(sign*1.799,y,.162,.25,.123,.028,j%4?graphite:steel);
      m.rod(sign*1.41,y,.133,.081,.231,y<0?nickel:graphite);
      m.rod(sign*1.41,y,.255,.061,.028,gold);
      m.block(sign*2.046,y,.085,.061,.128,.204,nickel);
    }
    for(let j=0;j<16;j++){
      const x=(j-7.5)*.147;
      m.block(x,sign*3.128,.084,.106,.297,.21,graphite);
      m.block(x,sign*3.128,.193,.094,.215,.017,nickel);
    }
    m.block(0,sign*2.789,.068,2.55,.101,.145,black);
  }
  m.finish();
  const sled=node(root,s*2.43,-3.89,.202),p=machining(sled);
  board(sled,3.87,5.94);
  for(let j=0;j<2;j++){
    const x=(j-.5)*1.84;
    p.block(x,.462,.119,1.41,2.34,.198,black);
    for(let i=0;i<20;i++)p.block(x+.065*(i-9.5),.462,.311,.033,2.19,.243,i%5?steel:nickel);
    for(let i=0;i<10;i++){
      p.block(x-.787,1.596-i*.26,.077,.101,.174,.131,gold);
      p.block(x+.785,1.596-i*.26,.101,.136,.19,.176,black);
    }
    for(const a of signs){
      p.block(x+.382*a,-2.18,.292,.683,1.426,.57,nickel);
      p.block(x+.382*a,-2.32,.581,.56,.85,.046,oxide);
      p.block(x+.382*a,-2.59,.615,.42,.12,.033,gold);
      for(let k=0;k<8;k++)p.block(x+.382*a,-2.39+.056*k,.606,.417,.018,.016,steel);
    }
  }
  for(let i=0;i<6;i++){
    const x=i*.55-1.38;
    p.block(x,2.38,.17,.44,.7,.35,graphite);p.rod(x,1.954,.222,.155,.227,nickel,'y');
  }
  p.finish();
  // Each cold plate arrives as a unit. Tubing returns to the manifold
  // beside the latch, leaving the die visible until the last half turn.
  const cooler=node(root,s*(-chipX)),k=machining(cooler),plates=castings(cooler);
  for(let j=0;j<2;j++){
    const y=chipY+j*3;
    const shape=[[-1.24,-.72],[-.92,-1.014],[.89,-1.014],[1.24,-.67],[1.24,.64],[.87,1.014],[-.84,1.014],[-1.24,.74]];
    plates.plate(shape.map(([a,b])=>[a,y+b]),.787,.254,brass);
    k.block(0,y,.597,1.85,1.23,.131,'#cb7b4c');
    k.block(0,y,.918,1.824,1.264,.061,'#a76750');
    for(let l=0;l<19;l++)k.block((l-9)*.085,y,.961,.045,1.087,.043,'#df9161');
    for(const a of signs)for(const b of signs)k.bolt(.945*a,y+.642*b,.929,.063);
    for(const a of signs){
      k.rod(a*.522,y-.75,.975,.14,.19,'#c9956d');
      k.cable([[a*.522,y-.75,1.06],[a*.62,y-1.067,1.15],[a*1.31,y-1.172,1.15],[a*(1.48+.19*j),y-1.48,1.03],
        [a*(1.49+.19*j),-1.16,.84],[a*(1.28+.28*j),-1.48,.744]],.085,j?graphite:'#403639');
    }
  }
  for(const a of signs){
    k.rod(a*1.93,2.83,.69,.096,6.921,brass,'y');
    for(let j=0;j<5;j++)k.rod(a*1.93,j*1.457,.689,.127,.186,nickel,'y');
  }
  plates.finish();k.finish();
  const lid=node(root,s*4.654,-3.417,.892),l=machining(lid);
  l.block(-1.94*s,0,0,3.91,4.45,.12,graphite);
  l.block(-1.94*s,.31,.061,3.41,2.85,.12,oxide);
  for(let j=0;j<15;j++)l.block(-1.94*s,.192*j-1.026,.134,2.97,.071,.021,j%5?black:steel);
  l.block(-.43*s,0,.104,.1,4.21,.019,nickel);
  for(let j=0;j<31;j++)l.block(-s*(.681+j*.085),-1.645,.074,.042,.49,.039,j%7?black:steel);
  for(const a of signs)l.block(-s*3.717,a*1.937,.068,.159,.21,.033,brass);
  for(const a of signs)l.bolt(-s*.19,a*1.92,.082,.071);
  l.finish();
  const i=s<0?0:1;
  return (t:number)=>{
    blade.visible=t>206.78;blade.position.z=.206-(1-ramp(206.78,207.285+.08*i,t))*4;
    sled.visible=t>208.055;sled.position.y=-3.89-(1-ramp(208.055+i*.118,208.63+.375*i,t))*17;
    cooler.visible=t>209.25;cooler.position.z=17*(1-ramp(209.25+i*.29,210.46+.412*i,t));
    lid.visible=t>209.01;lid.position.z=.892+11*(1-ramp(209.01,210.27+i*.11,t));
    lid.rotation.y=s*1.43*(1-ramp(210.43+i*.12,211.442+i*.211,t));
  };
}
export function server(world:T.Group){
  const root=node(world);root.name='RF 013 / compute tray';
  const fit=packages(root),seat=chassis(node(root)),blades=signs.map(s=>populate(root,s));
  const spine=node(root),b=machining(spine);
  b.block(0,-1.15,.862,9.25,.563,.375,graphite);
  b.block(0,-1.152,1.06,8.918,.29,.04,steel);
  for(let j=0;j<6;j++){
    const x=(j-2.5)*.126;
    b.block(x,-.031,.94,.114,12.94,.212,oxide);b.block(x,-.031,1.052,.069,12.94,.031,silk[j],0,true);
  }
  for(let j=0;j<14;j++)b.block(0,j*.91-5.918,1.097,.921,.072,.064,steel);
  for(const s of signs){
    b.block(s*4.55,-1.15,.883,.351,.872,.43,nickel);b.bolt(s*4.55,-1.15,1.111,.097);
    b.block(s*2.22,5.851,.618,4.049,.429,.765,oxide);
  }
  b.finish();
  return (t:number)=>{
    fit(t);seat(t);blades.forEach(fn=>fn(t));
    spine.visible=t>211.49;spine.position.z=15*(1-ramp(211.49,212.258,t));
    root.position.y=travel*ramp(214.68,215.335,t);
  };
}
