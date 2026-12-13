import * as T from 'three';
import type { Ctx } from './draw';
import { LINES } from './data';
import { rhythm } from './rhythm';
import { flightRenderer } from './starFlight';
import { candy, cityBank, citySky, cloudCity, letters, star } from './storybook';
import { crown, crownY, plates, sidePorch } from './cloudsdale';
import { H, W, ease, hash2, lerp, smooth } from './util';

const focal=1200, tau=Math.PI*2, cream='#fff7dc', plum='#46284e';
const ramp=(t:number,a:number,b:number)=>smooth((t-a)/(b-a));

// An asymmetric cut edge in each sheet. The lip and its rim use exactly the
// same contour so the narrow edge stays attached as the eye crosses the plane.
function cutPaper(i:number) {
  const panel=new T.Group(), col=new T.Color(candy[i]);
  const shape=new T.Shape();
  shape.moveTo(-6200,-4700);shape.lineTo(-6200,4700);shape.lineTo(6200,4700);shape.lineTo(6200,-4700);shape.closePath();
  const hole=new T.Path(), lip:T.Vector2[]=[], edge:T.Vector2[]=[];
  for(let j=0;j<288;j++) {
    const a=tau*j/288;
    const r=1+.115*Math.cos(a*3+i*.9)+.055*Math.sin(a*5+i*.41)+.026*Math.sin(a*13+i*.38);
    const x=Math.cos(a)*r, y=Math.sin(a)*r;
    lip.push(new T.Vector2(x*(1060+i*38),y*(553+i*8)));
    edge.push(new T.Vector2(x*(1070+i*38),y*(563+i*8)));
  }
  hole.setFromPoints(lip);hole.closePath();shape.holes.push(hole);
  const body=new T.ExtrudeGeometry(shape,{depth:19,bevelEnabled:false,curveSegments:1});
  const side=col.clone().lerp(new T.Color(plum),.54);
  panel.add(new T.Mesh(body,[new T.MeshBasicMaterial({color:col}),new T.MeshBasicMaterial({color:side})]));
  const foil=new T.Shape(edge);foil.holes.push(hole);
  const ridge=new T.Mesh(new T.ShapeGeometry(foil),new T.MeshBasicMaterial({color:cream}));
  ridge.position.z=20;panel.add(ridge);
  const stitches=new T.BufferGeometry().setFromPoints(edge.map(v=>new T.Vector3(v.x*1.035,v.y*1.057,21)));
  const seam=new T.LineLoop(stitches,new T.LineDashedMaterial({color:cream,dashSize:18,gapSize:13}));
  seam.computeLineDistances();panel.add(seam);
  return panel;
}

function sheet(parent:T.Object3D,w:number,h:number,order:number) {
  const page=document.createElement('canvas');page.width=w;page.height=h;
  const c=page.getContext('2d')!,map=new T.CanvasTexture(page);
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide});
  material.forceSinglePass=true;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);mesh.renderOrder=order;parent.add(mesh);
  function paint(draw:(c:Ctx)=>void) {
    c.clearRect(0,0,w,h);c.save();c.translate(w/2,h/2);draw(c);c.restore();map.needsUpdate=true;
  }
  return {mesh,material,paint};
}

// The D is drawn around local (-480, 0). Its counter is clear all the way
// through the stack, rather than a white shape painted over a zooming title.
function gate(c:Ctx) {
  const d=new Path2D('M-661 -172 H-503 C-249 -172 -242 172 -514 172 H-661 Z M-550 -86 L-550 86 Q-414 100 -414 0 Q-414 -98 -550 -86 Z');
  c.lineJoin='round';
  for(let i=6;i>=0;i--){
    c.save();c.translate(-i*4,i*6);c.fillStyle=i?candy[i-1]:plum;
    c.strokeStyle=i===6?plum:i?candy[i-1]:cream;c.lineWidth=i===6?38:22;
    c.stroke(d);c.fill(d,'evenodd');c.restore();
  }
  letters(c,'eeper',166,35,963,312,1,.18,true);
  star(c,-635,-174,58,'#ffda67',-.18,5);star(c,593,-101,37,cream,.2);
}

function build() {
  const gl=flightRenderer(),world=new T.Scene();
  const cam=new T.PerspectiveCamera(Math.atan(540/focal)*360/Math.PI,W/H,3,11000);
  const paper=candy.map((_,i)=>{
    const panel=cutPaper(i);world.add(panel);
    panel.position.z=[3580,3330,3030,2720,2080,1640][i];
    return panel;
  });
  const deeper=sheet(world,1540,540,20);deeper.paint(gate);
  const through=sheet(world,1490,278,21);
  const words=sheet(world,1840,725,17);
  // Keep the lettering registered to the moving page but printed over its rim.
  words.material.depthTest=false;
  const island=new T.Group();world.add(island);
  const pieces=plates.map((p,i)=>({p,...sheet(island,p.w,p.h,i+1)}));
  const spire=pieces[plates.indexOf(crown)].mesh;
  const porches=[-1,1].map(side=>{
    const panel=sheet(island,168,308,2.5);
    panel.material.side=T.FrontSide;
    panel.mesh.rotation.y=side*Math.PI/2;
    panel.mesh.position.x=side*290;panel.mesh.position.y=194;
    panel.paint(g=>{g.scale(-side,1);sidePorch(g);});
    return panel.mesh;
  });
  const flakes=Array.from({length:36},(_,i)=>{
    const s=sheet(world,112,112,plates.length+1);
    s.paint(c=>{star(c,0,0,48,i%3?cream:'#ffdb69',i,i%3?4:5);});
    return s.mesh;
  });
  const pin=new T.Vector3();

  return (c:Ctx,t:number)=>{
    const {kick,hat}=rhythm(t);
    const cue=(i:number,j:number)=>t-LINES[i].words[j].start;
    const open=ramp(t,66.7,67.84), orbit=ramp(t,67.22,69.48), settle=ramp(t,69.89,70.82);
    const {cx,cy,scale,a,travel}=citySky(c,t,open);
    const thrust=ramp(t,65.22,65.99), wheel=ramp(t,66.78,67.73);
    const z=5680-684*ramp(t,63.89,65.16)-1930*thrust-550*ramp(t,65.86,66.95)
      -1540*wheel-731*ramp(t,67.5,69.22)-245*ramp(t,69.19,70.82);
    const steer=ramp(t,65.22,65.63)-ramp(t,65.76,66.29);
    const roll=-.31*(1-ramp(t,63.96,64.99))+.18*Math.sin(thrust*Math.PI)-.245*Math.sin(wheel*Math.PI)+.057*Math.sin(orbit*Math.PI);
    cam.position.set(-480*steer+165*Math.sin(wheel*Math.PI),89*Math.sin(wheel*Math.PI),z);
    cam.rotation.set(0,0,roll);
    for(const [i,p] of paper.entries()) {
      const d=z-p.position.z;
      p.visible=d>0;
      p.rotation.z=.11*i+.39*thrust+.56*wheel+.1*Math.sin(t*2+i*.32);
      p.position.x=-239*steer+118*Math.sin(i*.71+t*2.2);
      p.position.y=83*Math.sin(t*1.97+i*.68);
      const frame=ramp(t,65.75,66.21)*(1-ramp(t,66.74,67.23));
      p.scale.setScalar((1+.025*kick)*(1+.43*thrust*(1-wheel))*(i>=4?1-.57*frame:1));
    }
    for(const [i,f] of flakes.entries()) {
      const angle=i*2.4+.25*t, r=492+hash2(i,11)*566;
      f.position.set(r*Math.cos(angle),r*.62*Math.sin(angle),4750-207*i);
      f.visible=f.position.z<z-86 && t<68.1;
      f.rotation.z=t*(i%2?1:-1);f.scale.setScalar((.23+.47*hash2(i,56)+.11*hat)*(1-ramp(t,67.26,68.1)));
    }
    deeper.mesh.visible=t<65.74;
    deeper.mesh.position.set(0,0,3760);
    deeper.mesh.scale.setScalar(ease.outBack((cue(4,2)+.285)/.293));
    through.mesh.visible=t<65.48;
    if(through.mesh.visible){
      const shift=ramp(t,64.64,65.03);
      through.mesh.position.set(0,279*shift+432*ramp(t,65.21,65.5),3880);
      through.mesh.rotation.z=.085;
      through.paint(g=>letters(g,`Let's delve`,0,-14,1370,169-31*shift,cue(4,0)+.126,.31));
    }
    if(t>65.54&&t<67.62) {
      words.mesh.visible=true;
      words.mesh.position.set(-138*(1-ramp(t,65.76,66.17)),201+810*ramp(t,66.88,67.51),1160);
      words.mesh.rotation.z=-.08+.17*ramp(t,65.7,67.01);
      words.paint(g=>{
        const top=ramp(t,65.64,65.88);
        letters(g,'into',0,-54-211*top,470,147,cue(4,3)+.063,.15);
        letters(g,'Rainbow',0,-95,1645,263,cue(4,4)+.102,.52,true);
        letters(g,'Philosophy',0,158,1695,213,cue(4,5)+.145,-.23);
      });
    } else words.mesh.visible=false;

    const hit=cue(5,5), age=Math.max(0,hit), twitch=Math.exp(-age*4.2)*Math.sin(age*20);
    const wind=ramp(hit,-.18,0)-ramp(hit,0,.081), extra=1-settle;
    const x=lerp(377*open+135*orbit+19*Math.sin(t*3),cx-960,settle);
    const tiny=ramp(t,65.64,65.94)*(1-open);
    const y=lerp(-307-607*tiny+139*open+24*Math.sin(t*2),540-cy,settle);
    const size=lerp(.83+.62*(1-open)+.029*kick,scale,settle);
    island.position.set(x*(1+z/focal)+extra*twitch*43,y+extra*(105*twitch-23*wind),-focal);
    island.rotation.set(.14*Math.sin(orbit*Math.PI),(-.84+1.20*orbit)*extra,extra*(.047*Math.sin(t*2.36)-.107*twitch));
    island.scale.setScalar(size);
    for(const wall of porches) {
      wall.scale.x=extra;wall.position.z=-83*extra;
    }
    for(const {mesh,paint,p} of pieces) {
      const lift=p===crown?extra*11*Math.sin(age*27)*Math.exp(-age*5.8):0;
      mesh.position.set(0,-p.y+lift,p.z*extra);
      paint(g=>{
        g.translate(0,-p.y);g.lineJoin=g.lineCap='round';
        p.paint(g,t,hit);
      });
    }
    gl.render(world,cam);c.drawImage(gl.domElement,0,0);
    if(t>68.64&&extra>0){
      pin.set(0,crown.y-crownY,0).applyMatrix4(spire.matrixWorld).project(cam);
      tether(c,t,960*(1+pin.x),540*(1-pin.y),hit,extra);
    }
    if(t>67.15&&t<70.5){
      const change=ramp(t,68.42,68.76), leave=ramp(t,69.98,70.53);
      c.save();c.translate(545-1280*leave+75*Math.sin(orbit*Math.PI),472);c.rotate(-.082+.17*leave);
      if(change<1){
        letters(c,'Far',-124,-166-563*change,520,173,cue(5,0)+.089,.36,true);
        letters(c,'Beyond',0,31-563*change,921,206,cue(5,1)+.133,.34);
      }
      letters(c,`Cloudsdale's`,0,-62,982,151,cue(5,4)+.19,.36,true);
      letters(c,'Mythology',0,102,914,151,hit+.15,-.25);c.restore();
    }
    c.save();c.translate(0,218*(1-settle));cityBank(c,t,a,travel);c.restore();
  };
}

function tether(c:Ctx,t:number,x:number,y:number,age:number,extra:number) {
  const tight=ramp(age,-.105,.013), pull=ramp(t,68.64,69.32), slack=1-tight;
  const dy=y+98, dx=190+34*Math.sin(t*1.6);
  c.save();c.globalAlpha=pull*extra;c.lineCap='round';
  c.beginPath();c.moveTo(x,y);
  c.bezierCurveTo(x+dx*.33-331*slack,y-dy*.33+100*slack,x+dx*.67+378*slack,y-dy*.67+185*slack,x+dx,-98);
  c.strokeStyle=plum;c.lineWidth=15;c.stroke();c.strokeStyle='#fa4568';c.lineWidth=10;c.stroke();
  c.setLineDash([18,88]);c.lineDashOffset=-t*360;c.lineWidth=2.5;c.strokeStyle=cream;c.stroke();c.setLineDash([]);
  star(c,x,y,13+48*Math.exp(-Math.abs(age)*19),candy[2],age,4);c.restore();
}

let theatre:ReturnType<typeof build> | undefined;
export function paperCity(c:Ctx,t:number) {
  if(t>=70.82)cloudCity(c,t);
  else (theatre??=build())(c,t);
}
