import * as T from 'three';
import { black, machining, nickel, node, oxide, steel } from '../studio/machining';
import { hash2 } from '../util';
import { aspect, handover, silicon } from '../lithography/silicon';
import { ramp } from '../sugar/design';

export const gold='#daad6c',pcb='#08152a',ice='#abddff';
export const chipX=-2.22,chipY=1.32,chipZ=.53;
const sides=[-1,1];

// Mask and finish are separate. The same artwork runs under the package
// and the daughter cards, with plated through holes between the traces.
let boardFinish:T.MeshPhongMaterial;
export function board(parent:T.Group,w:number,h:number){
  if(!boardFinish){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1536;
    const c=canvas.getContext('2d')!;c.fillStyle='#081831';c.fillRect(0,0,1024,1536);
    for(let i=0;i<50;i++){
      const x=hash2(i,2)*1024,y=hash2(i,7)*1536,s=i%2?1:-1;
      const d=50+120*hash2(i,33),span=87+320*hash2(i,22);
      c.strokeStyle=i%5?'#23518b':'#675537';c.lineWidth=1.6;
      for(let j=0;j<12;j++){
        const u=x+j*5,v=y-j*2;
        c.beginPath();c.moveTo(u,v);c.lineTo(u,v+span*s);c.lineTo(u+d,v+(span+d)*s);c.lineTo(u+d,v+(span+d+130)*s);c.stroke();
        c.fillStyle='#deb875';c.fillRect(u-1,v-1,3,4);
      }
    }
    for(let j=0;j<12;j++)for(let i=0;i<8;i++){
      const x=8+128*i,y=14+128*j;
      if(hash2(j,i)>.48){
        c.strokeStyle='#91abca';c.strokeRect(x,y,94,81);
        c.fillStyle='#b7c9df';c.font='bold 10px monospace';c.fillText(`R${j*8+i}`,x+3,y+11);
        for(let k=0;k<12;k++)for(let n=0;n<8;n++)c.fillRect(x+6+k*7,y+16+n*8,3,4);
      }
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    boardFinish=new T.MeshPhongMaterial({map,shininess:50,specular:0x253555});
  }
  const face=new T.Mesh(new T.PlaneGeometry(w,h),boardFinish);parent.add(face);
  const b=machining(parent);b.block(0,0,-.046,w,h,.086,pcb);b.finish();
}

// Anchor the centre die in the same projection as the inspection camera.
// The surrounding wafer falls out through its own saw streets, exposing
// the gold lands and then the carrier underneath the die.
export function packages(parent:T.Group){
  const mat=silicon(),die=new T.PlaneGeometry(1,aspect);
  mat.uniforms.row.value=16;
  const field=node(parent,chipX,chipY,chipZ);
  for(const s of sides){
    field.add(new T.Mesh(new T.PlaneGeometry(6,9).translate(3.5*s,0,0),mat));
    field.add(new T.Mesh(new T.PlaneGeometry(1,4).translate(0,(2+aspect*.5)*s,0),mat));
  }
  const pieces=Array.from({length:4},(_,i)=>{
    const x=(i%2?-1:1)*chipX,y=chipY+(i>1?3:0);
    const group=node(parent,x,y,chipZ),carrier=node(group),frame=node(group);
    group.add(new T.Mesh(die,mat));
    const siliconBase=machining(group);
    siliconBase.block(0,0,-.045,1,aspect,.086,'#343347');
    siliconBase.block(0,0,-.091,1.026,aspect+.025,.017,gold);siliconBase.finish();
    const socket=node(carrier,0,0,-.142);board(socket,2.31,1.96);
    const b=machining(carrier),f=machining(frame);
    b.block(0,0,-.258,2.41,2.04,.079,black);
    b.block(0,0,-.114,1.92,1.34,.036,'#171926');
    for(const sign of sides){
      f.block(0,sign*.82,-.026,2.24,.221,.188,'#d4cdc1');
      f.block(0,sign*.8,.068,1.72,.016,.008,gold);
      f.block(sign*1.04,0,-.025,.158,1.45,.195,nickel);
      for(let j=0;j<26;j++){
        b.block((j-12.5)*.077,sign*.963,-.132,.034,.049,.008,gold);
        b.block((j-12.5)*.071,sign*.592,-.078,.038,.09,.032,j%3?nickel:gold);
        b.block(sign*.488,(j-12.5)*.027,-.095,.024,.016,.052,gold);
      }
      for(const v of sides)f.bolt(sign*1.025,.826*v,.093,.051);
    }
    b.finish();f.finish();
    const ram=sides.map(s=>{
      const row=node(group,.736*s),r=machining(row);
      for(let k=0;k<4;k++){
        const y=(k-1.5)*.271;
        r.block(0,y,-.054,.346,.244,.082,oxide);
        r.block(0,y,-.006,.309,.218,.013,'#48515a');
        for(let j=0;j<10;j++)r.block((j-4.5)*.028,y,.003,.013,.187,.003,j%3?steel:gold);
      }
      r.finish();return row;
    });
    return {group,carrier,frame,ram,x,y};
  });
  return (t:number)=>{
    mat.uniforms.clock.value=t;
    const lift=ramp(handover,206.224,t);
    // Drop the surrounding wafer out of the frustum behind the rising carrier.
    const exit=ramp(206.028,206.57,t);
    field.visible=exit<1;field.position.z=chipZ-6*lift-48*exit*exit;
    field.scale.setScalar(1+.78*lift);
    pieces.forEach(({group,carrier,frame,ram,x,y},i)=>{
      const move=1-ramp(206.935+.08*i,[207.285,207.476,207.862,208.055][i],t);
      group.visible=!i||move<1;
      group.position.set(x+(i?Math.sign(x)*move*6:0),y+(i?.68:0)*move,chipZ+move*(i?3.4:1.02));
      carrier.visible=t>=206.117;carrier.position.z=-4.3*(1-ramp(206.117,206.515,t));
      frame.visible=t>=206.56;frame.position.z=2.9*(1-ramp(206.56,206.884,t));
      ram.forEach((r,j)=>{r.visible=t>=206.26;r.position.x=(j?1:-1)*(.736+3.14*(1-ramp(206.26,206.57+j*.138,t)))});
    });
  };
}
