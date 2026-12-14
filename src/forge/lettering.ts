import * as T from 'three';
import { type } from '../spectrum';
import { land } from '../rhythm';
import { ice, warm, white, coal } from '../reactor/works';
import { ramp, silk, sin, cos } from '../sugar/design';
import { bendX, glazeX, stampX, group, type mill } from './mill';

type Face='flat'|'roll'|'arch'|'bowl';
// Three different printing surfaces. Bend the whole typesetting in one pass
// so the stem widths and spacing survive the roll and the dial's inner arc.
function impression(parent:T.Object3D,text:string,w:number,h:number,color:string,face:Face){
  const sheet=document.createElement('canvas');sheet.width=Math.ceil(w*192);sheet.height=Math.ceil(h*192);
  const g=sheet.getContext('2d')!,cx=sheet.width/2,cy=sheet.height/2;
  const rainbow=text==='RAINBOW';
  const paint=g.createLinearGradient(0,0,sheet.width,0);
  silk.forEach((s,i)=>{paint.addColorStop(i/6,s);paint.addColorStop((i+1)/6,s);});
  type(g,text,cx,cy,1.93*cx,1.75*cy,color);
  if(rainbow){g.globalCompositeOperation='source-in';g.fillStyle=paint;g.fillRect(0,0,2*cx,2*cy);}
  g.globalCompositeOperation='destination-over';
  type(g,text,cx,cy,1.93*cx,1.75*cy,coal,15);
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const geo=new T.PlaneGeometry(w,h,face==='flat'?1:96,face==='roll'?32:1),pos=geo.getAttribute('position');
  if(face!=='flat')for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i);
    if(face==='roll')pos.setXYZ(i,x,1.566*sin(y/1.566),1.566*cos(y/1.566));
    else {
      const s=face==='arch'?1:-1,a=x/2.76,r=2.76+s*y;
      pos.setXYZ(i,r*sin(a),s*r*cos(a),0);
    }
  }
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({map,alphaTest:.38}));parent.add(m);return m;
}

export function lettering(world:T.Object3D,works:ReturnType<typeof mill>){
  const run:((t:number)=>void)[]=[];
  function word(parent:T.Object3D,s:string,at:number,end:number,x:number,y:number,z:number,
    w:number,h:number,col=white,face:Face='flat',angle=0){
    const m=impression(parent,s,w,h,col,face);
    run.push(t=>{
      m.visible=t>at-.111&&t<end;
      if(!m.visible)return;
      const on=land(t-at,.104),off=ramp(end-.092,end,t),hit=on*(1-ramp(at+.015,at+.164,t));
      m.position.set(x,y,z);
      if(face==='roll'){
        m.rotation.x=angle-(1-on)*.96+off*.85+(t-at)*.114;
      }else if(face!=='flat'){
        m.rotation.z=(face==='arch'?1:-1)*(.75*(1-on)-.067*(t-at)-off*.51);
      }else{
        m.scale.set(.81+.19*on+.033*hit,on+.14*hit,1);
        m.position.z+=.26*(1-on)+.04*hit;
      }
      m.scale.y=(face==='flat'?m.scale.y:on)*(1-off);
    });
  }
  const [bend,glaze,stamp]=works.stages.map(stage=>stage.slides);
  const label=(g:T.Group,s:string,a:number,b:number,w:number,c=white)=>word(g,s,a,b,0,0,.534,w,1.32,c);
  const nip=group(world,0,1.62,0);
  word(nip,'IN',94.99,95.84,-.97,2.14,.86,1.27,.79,ice);
  word(nip,'THE',95.18,95.84,.73,2.14,.86,1.97,.79);
  word(nip,'RAINBOW',95.446,96.94,0,0,0,6.35,1.37,white,'roll',-.535);
  word(nip,'FACTORY',96.044,96.96,0,0,0,6.26,1.23,white,'roll',.36);
  word(world,'WHERE',97.267,97.95,bendX-4.48,1.87,1.35,4.25,1.4,ice);
  label(bend[0],'NOT',97.915,98.54,2.94,warm);
  word(world,'A',98.13,98.65,bendX-1.53,1.42,1.21,.91,.8);
  label(bend[1],'SINGLE',98.372,98.736,3.31);
  label(bend[0],'SOUL',98.69,99.217,3.18);
  label(bend[0],'GETS',99.312,100.18,3.12,ice);label(bend[1],'THROUGH',99.636,100.18,3.35,warm);

  const dial=group(world,glazeX,0,.01);
  word(dial,'IN',100.996,101.47,-.52,.38,1.26,.76,.58,ice);
  word(dial,'THE',101.3,101.71,.61,.38,1.26,1.28,.58);
  word(dial,'RAINBOW',101.571,103.21,0,0,.48,7.39,1.02,white,'arch');
  word(dial,'FACTORY',102.126,103.21,0,0,.48,7.12,1.02,white,'bowl');
  word(dial,'WHERE',103.411,104.07,-1.98,-1.16,.7,2.98,.95,ice);
  word(dial,'ALL',104.051,104.971,-1.06,2.24,.69,1.68,1.14);
  word(dial,'YOUR',104.31,104.971,1.04,2.24,.69,2.29,1.14);
  label(glaze[0],'FEARS',104.556,105.78,3.23,warm);
  word(dial,'AND',104.95,105.66,0,2.29,.69,1.94,.94,ice);
  label(glaze[1],'HORRORS',105.119,105.684,3.32,warm);
  label(glaze[0],'COME',105.693,106.4,3.09);label(glaze[1],'TRUE',105.922,106.4,3.08);

  word(world,'IN',107.124,107.917,stampX+1.04,2.86,1.08,1.08,.91,ice);
  word(world,'THE',107.407,107.917,stampX+2.72,2.86,1.08,1.91,.91);
  label(stamp[0],'RAINBOW',107.674,109.348,4.06);
  label(stamp[1],'FACTORY',108.215,109.348,4.01);
  word(works.hammer,'WHERE',109.51,110.31,0,0,1.472,5.44,1.44,ice);
  label(stamp[0],'NOT',110.216,110.676,3.46,warm);
  label(stamp[1],'A',110.439,110.87,1.25);
  label(stamp[0],'SINGLE',110.681,111.44,3.85);
  label(stamp[1],'SOUL',110.931,111.44,3.63,warm);
  label(stamp[0],'GETS',111.55,112.179,3.43,ice);
  label(stamp[1],'THROUGH',111.944,112.211,4.04);
  return (t:number)=>run.forEach(draw=>draw(t));
}
