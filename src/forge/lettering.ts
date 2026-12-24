import * as T from 'three';
import { type } from '../spectrum';
import { carrier, clutch } from './typeRig';
import { studioType } from '../studio/studioType';
import { transformType } from './transform';
import { flaps, matrixDisplay } from './flip';
import { black, copper, machining, nickel, oxide, steel } from '../studio/machining';
import { ice, warm, white, coal } from '../reactor/works';
import { PI, ramp, silk, sin, cos } from '../sugar/design';
import { bendX, glazeX, stampX, group, type mill } from './mill';

type Face='roll'|'arch'|'bowl';
// Three different printing surfaces. Bend the whole typesetting in one pass
// so the stem widths and spacing survive the roll and the dial's inner arc.
function impression(parent:T.Group,text:string,w:number,h:number,face:Face){
  const sheet=document.createElement('canvas');sheet.width=Math.ceil(w*192);sheet.height=Math.ceil(h*192);
  const g=sheet.getContext('2d')!,cx=sheet.width/2,cy=sheet.height/2;
  const rainbow=text==='RAINBOW';
  const paint=g.createLinearGradient(0,0,sheet.width,0);
  silk.forEach((s,i)=>{paint.addColorStop(i/6,s);paint.addColorStop((i+1)/6,s);});
  type(g,text,cx,cy,1.93*cx,1.75*cy,white);
  if(rainbow){g.globalCompositeOperation='source-in';g.fillStyle=paint;g.fillRect(0,0,2*cx,2*cy);}
  g.globalCompositeOperation='destination-over';
  type(g,text,cx,cy,1.93*cx,1.75*cy,coal,15);
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const geo=new T.PlaneGeometry(w,h,face==='roll'?1:96,face==='roll'?32:1),pos=geo.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i);
    if(face==='roll')pos.setXYZ(i,x,1.566*sin(y/1.566),1.566*cos(y/1.566));
    else {
      const s=face==='arch'?1:-1,a=x/2.76,r=2.76+s*y;
      pos.setXYZ(i,r*sin(a),s*r*cos(a),0);
    }
  }
  const ink=new T.MeshBasicMaterial({map,alphaTest:.38});
  if(face==='roll'){parent.add(new T.Mesh(geo,ink));return;}
  // Split the bent print at equal angles. Each leaf hangs from the outside
  // rail. Its local tangent is the hinge axis. The back of the leaf is blank.
  const sign=face==='arch'?1:-1,leaves:T.Group[]=[];
  for(let i=0;i<12;i++){
    const azimuth=sign*(.5-(i+.5)/12)*w/2.76;
    const hub=group(parent);hub.rotation.z=azimuth;
    const r=sign*(2.76+.5*h),axle=group(hub,0,r,0);
    const tile=geo.clone();tile.setDrawRange(48*i,48);
    tile.rotateZ(-azimuth);tile.translate(0,-r,0);
    axle.add(new T.Mesh(tile,ink));leaves.push(axle);
  }
  return (t:number,at:number,end:number)=>{
    for(const [i,axle] of leaves.entries()){
      const delay=i*.008,age=t-at-delay+.073;
      const open=ramp(-.113,.009,age)-ramp(end-.214+delay,end-.117+delay,t);
      axle.visible=open>0;
      axle.rotation.x=-sign*(1.91*(1-open)+.043*sin(57*Math.max(0,age))*Math.exp(-19*Math.max(0,age)));
    }
  };
}

// Segmented metal carriers for the two curved inscriptions. The bearing
// races move with the type, leaving the applicator's working area clear.
function shoe(parent:T.Group,face:Face,width:number,height:number){
  const k=machining(parent);
  if(face==='roll'){
    for(const s of [-1,1]){
      const a=s*height/3.14;
      k.rod(0,1.56*sin(a),1.56*cos(a),.024,6.57,steel,'x');
      for(const b of [-1,1]){
        k.rod(b*3.17,1.56*sin(a),1.56*cos(a),.048,.22,nickel,'x');
        k.block(b*3.22,s*height*.185,1.512,.069,height*.405,.128,oxide);
        k.bolt(b*3.22,s*height*.097,1.588,.044);
      }
    }
  }else{
    const s=face==='arch'?1:-1,step=width/2.76/32;
    for(let i=-16;i<=16;i++){
      const a=i*step,x=sin(a),y=s*cos(a);
      k.block(2.76*x,2.76*y,-.099,2.76*step*1.19,height+.094,.117,oxide,-s*a);
      for(const b of [-1,1]){
        const r=2.76+b*(height*.5+.047);
        k.block(r*x,r*y,-.061,r*step*.975,.081,.073,nickel,-s*a);
        if(!(i%3))k.bolt(r*x,r*y,-.017,.031);
        if(b===1)k.block((r+.098)*x,(r+.098)*y,-.108,.126,.128,.066,i%4?steel:copper,-s*a);
      }
    }
    for(const b of [-1,1]){
      const a=b*17.21*step;
      k.block(2.76*sin(a),s*2.76*cos(a),-.122,.238,1.19,.163,steel,-s*a);
      for(const r of [2.36,3.16]){
        k.rod(r*sin(a),s*r*cos(a),-.029,.143,.13,black);
        k.bolt(r*sin(a),s*r*cos(a),.056,.082);
      }
    }
  }
  k.finish();
}

export function lettering(world:T.Object3D,works:ReturnType<typeof mill>){
  const run:((t:number)=>void)[]=[];
  function curved(parent:T.Object3D,s:string,at:number,end:number,w:number,h:number,face:Face,angle=0){
    const roller=face==='roll',drum=group(parent,0,0,roller?0:.50);
    const flip=impression(drum,s,w,h,face);shoe(drum,face,w,h);
    run.push(t=>{
      drum.visible=t>at-.29&&t<end+.024;if(!drum.visible)return;
      const age=Math.max(0,t-at),phase=ramp(at-.29,at,t)-ramp(end-.178,end+.024,t);
      const snap=.038*sin(41*age)*Math.exp(-13*age);
      if(roller){
        drum.rotation.x=angle+Math.sign(angle)*(1.94*(1-phase)-snap)+(t-at)*.114;
      }else{
        drum.rotation.z=(face==='arch'?1:-1)*(.211*(1-phase)-.061*(t-at)-snap);
        drum.position.z=.5-1.21*(1-ramp(at-.29,at-.123,t)+ramp(end-.102,end+.024,t));
        flip?.(t,at,end);
      }
    });
  }
  function arm(...args:Parameters<typeof carrier>){
    const carriage=carrier(...args);run.push(carriage.update);return carriage.panel;
  }
  const [bend,glaze,stamp]=works.stages;
  const nip=group(world,0,1.62,0);
  const lead=arm(nip,0,2.14,1.53,3.55,.81,1,1,94.99,95.84);
  run.push(flaps(lead,'IN',94.99,95.84,1.27,.79,ice,-1.06),flaps(lead,'THE',95.18,95.84,1.97,.79,white,.72));
  curved(nip,'RAINBOW',95.446,96.94,6.35,1.37,'roll',-.535);
  curved(nip,'FACTORY',96.044,96.96,6.26,1.23,'roll',.36);

  const where=arm(world,bendX-4.48,1.94,1.43,4.25,1.4,-1,1,97.154,97.95);
  const article=arm(world,bendX-1.53,1.61,1.32,.85,.79,1,1,98.13,98.65);
  run.push(transformType(where,'WHERE',97.267,97.95,4.16,1.234),flaps(article,'A',98.13,98.65,.85,.79,white));
  function jaw(stage:typeof bend,index:0|1,cues:Parameters<typeof matrixDisplay>[4],extraHits:number[]=[]){
    const slide=stage.slides[index],side=index?1:-1;
    if(stage===bend){
      run.push(clutch(slide,side,stage.w,cues.map(c=>c[1])));
      for(const [s,a,b,w,c] of cues)run.push(s==='SOUL'?transformType(slide,s,a,b,w,1.275,.517):flaps(slide,s,a,b,w,1.4,c,0,.58));
    }else{
      run.push(matrixDisplay(slide,stage===glaze?3.32:4.04,1.47,.76,cues,{width:stage.w,side,extraHits}));
    }
  }
  jaw(bend,0,[['NOT',97.915,98.54,2.94,warm],['SOUL',98.69,99.148,3.34,white],['GETS',99.312,100.18,3.12,ice]]);
  jaw(bend,1,[['SINGLE',98.372,98.736,3.31,white],['THROUGH',99.636,100.18,3.35,warm]]);

  const dial=group(world,glazeX,0,.01);
  const intro=arm(dial,.08,.41,1.51,2.25,.61,-1,-1,100.996,101.618);
  run.push(flaps(intro,'IN',100.996,101.583,.76,.58,ice,-.69),flaps(intro,'THE',101.3,101.618,1.28,.58,white,.45));
  curved(dial,'RAINBOW',101.571,103.21,7.39,1.02,'arch');
  curved(dial,'FACTORY',102.126,103.21,7.12,1.02,'bowl');
  const low=arm(dial,-1.98,-1.16,1.02,2.98,.95,-1,-1,103.411,104.07);
  run.push(flaps(low,'WHERE',103.411,104.07,2.98,.95,ice));
  const high=arm(dial,.06,2.24,1.13,4.19,1.14,1,1,104.051,105.66);
  run.push(flaps(high,'ALL',104.051,104.852,1.68,1.14,white,-1.22),
    flaps(high,'YOUR',104.31,104.852,2.29,1.14,white,.91),transformType(high,'AND',104.95,105.66,2.6,.995));
  jaw(glaze,0,[['FEARS',104.556,105.78,3.23,warm],['COME',105.693,106.4,3.09,white]]);
  jaw(glaze,1,[['HORRORS',105.119,105.684,3.32,warm],['TRUE',105.922,106.4,3.08,white]]);

  const header=arm(world,stampX+2.07,2.86,1.22,3.22,.94,1,1,107.124,107.917);
  run.push(flaps(header,'IN',107.124,107.917,1.08,.91,ice,-1.03),flaps(header,'THE',107.407,107.917,1.91,.91,white,.59));
  jaw(stamp,0,[['RAINBOW',107.674,109.348,4.06,white],['NOT',110.216,110.676,3.46,warm],
    ['SINGLE',110.681,111.44,3.85,white],['GETS',111.55,112.179,3.43,ice]]);
  const stampHit=108.215;
  run.push(studioType([stamp.slides[1]],'FACTORY',stampHit,109.348));
  jaw(stamp,1,[['A',110.439,110.87,1.25,white],
    ['SOUL',110.931,111.44,3.63,warm],['THROUGH',111.944,112.211,4.04,white]],[stampHit]);
  run.push(matrixDisplay(works.hammer,7.29,1.55,1.72,[['WHERE',109.51,110.31,5.44,ice]]));
  return (t:number)=>run.forEach(draw=>draw(t));
}
