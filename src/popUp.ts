import * as T from 'three';
import type { Ctx } from './draw';
import { flightRenderer } from './starFlight';
import { arch, bank, candy, letters, sky, star, tale } from './scenes/storybook';
import { distantCity } from './scenes/cloudsdale';
import { paperStar, tabs } from './scenes/paperStar';
import { temple } from './scenes/temple';
import { spillCloud } from './effects/spillCloud';
import { bookStart, bridgeX, bridgeY, flexBridge } from './scenes/elasticRainbow';
import { H, W, ease, hash2, lerp, smooth } from './util';
import { rhythm } from './rhythm';

// Page units are pixels. At the top of the last crane move, one projected
// page unit is exactly one frame pixel, including the live type on the page.
function makeBook() {
  const gl=flightRenderer(), scene=new T.Scene(), focal=1390;
  const cam=new T.PerspectiveCamera(360/Math.PI*Math.atan(540/focal),W/H,5,7200);
  const book=new T.Group();scene.add(book);
  const cube=new T.BoxGeometry();
  function block(x:number,z:number,w:number,h:number,d:number,color:string) {
    const mesh=new T.Mesh(cube,new T.MeshBasicMaterial({color}));
    mesh.scale.set(w,h,d);mesh.position.set(x,0,z);book.add(mesh);
  }
  block(0,-97,2070,1210,35,'#b6486d');block(0,-77,2060,1200,8,'#ffc05a');
  for(const s of [-1,1]) {
    for(let j=0;j<10;j++)block(s*496,j*6-69,983-j*2,1152-j*2,6,j%3?'#ffeac2':'#cd997f');
    block(s*496,-7,994,1144,12,'#fffae4');
  }
  block(0,-63,40,1198,110,'#954261');
  function layer(w:number,h:number,x:number,y:number,base:number,order:number,cols=1,rows=1) {
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d')!,map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
    const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide});
    mat.forceSinglePass=true;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h,cols,rows).translate(0,base-h/2,0),mat);
    mesh.renderOrder=order;mesh.position.set(x-960,540-y,order*.65);book.add(mesh);
    return {mesh,mat,paint(fn:(c:Ctx)=>void){c.clearRect(0,0,w,h);fn(c);map.needsUpdate=true;}};
  }
  const page=layer(W,H,960,540,540,0),bridge=layer(1580,904,bridgeX,bridgeY,828,1,56,32);
  const surface=bridge.mesh.geometry.getAttribute('position');
  const spark=paperStar(book);
  const hinge=new T.Group(),city=temple();book.add(hinge);hinge.add(city.group);
  city.group.children.forEach(m=>m.renderOrder++);
  const springs=[[161,947,1.08],[384,830,.67],[1459,871,.76],[1723,964,1.18]].map(([x,y,size],i)=>({
    ...layer(408,664,x,y,553,10+i),size,
  }));
  const foreground=layer(W,380,960,1030,330,16);
  return (c:Ctx,t:number)=>{
    const {kick,hat,snare}=rhythm(t);
    const lift=smooth((t-bookStart)/1.25), fly=smooth((t-23.16)/3.46), dive=smooth((t-25.66)/1.56);
    const show=lift*(1-dive), flatten=smooth((t-25.85)/1.42);
    const travel=(t-27.787)*125;
    page.paint(g=>{
      sky(g,t,travel);
      if(show>0){
        g.save();g.globalAlpha=show;
        g.strokeStyle='#fff9d8';g.lineWidth=6;g.strokeRect(25,25,1870,1030);
        g.lineWidth=2;g.setLineDash([13,7]);g.strokeRect(39,39,1842,1002);
        const crease=g.createLinearGradient(832,0,1057,0);
        for(const [f,col] of [[0,'#59324e00'],[.51,'#66305462'],[.57,'#4f295fa0'],[.6,'#fff9d58c'],[1,'#fff9d500']] as const)crease.addColorStop(f,col);
        g.fillStyle=crease;g.fillRect(832,0,225,H);
        g.fillStyle='#5939814c';g.beginPath();g.ellipse(855,805,731,107,0,0,Math.PI*2);g.fill();
        g.restore();
      }
    });
    bridge.paint(g=>arch(g,t,790,828));
    const unfold=ease.outBack(smooth((t-bookStart)/.77))*(1-dive);
    bridge.mesh.rotation.x=1.01*unfold;
    for(let j=0;j<surface.count;j++) {
      surface.setZ(j,unfold*flexBridge(surface.getX(j),surface.getY(j),t));
    }
    surface.needsUpdate=true;
    const island=distantCity(t), rise=ease.outBack((t-23.86)/.74);
    // The same temple as the fly-by folds down to the printed island.
    hinge.rotation.x=1.22*rise*(1-dive);
    hinge.position.set(lerp(862,island.x,flatten)-960,540-lerp(833,island.y+240,flatten),1.3);
    city.group.visible=rise>0;
    city.group.position.y=240*rise;
    city.group.scale.setScalar(lerp(.745+.026*kick,island.s,flatten)*rise);
    if(rise>0)city.update(t,-1,smooth((t-23.89)/.63)*(1-flatten));
    for(const [i,cloud] of springs.entries()){
      const age=t-tabs[i],fold=smooth((t-25.57-i*.05)/.96);
      const lift=ease.outBack(age/.61)*(1-fold);
      cloud.mesh.visible=lift>0;
      if(!cloud.mesh.visible)continue;
      cloud.mesh.rotation.x=(1.12+.08*Math.sin(i*5))*lift;
      cloud.mesh.scale.setScalar(cloud.size*lift*(1+.027*kick));
      cloud.paint(g=>spillCloud(g,t,i,smooth(age/.58)*(1-fold)));
    }
    foreground.mesh.rotation.x=.49*show;
    foreground.paint(g=>{
      g.save();g.translate(0,-700+show*76);bank(g,travel,t);g.restore();
      g.save();g.globalAlpha=show;
      for(let i=0;i<86;i++){
        const x=hash2(i,842)*W,y=257+hash2(i,34)*116;
        g.save();g.translate(x,y);g.rotate(hash2(i,3)*Math.PI);
        if(i%5) { g.fillStyle=candy[i%6];g.beginPath();g.roundRect(-10,-4,20,8,4);g.fill(); }
        else star(g,0,0,17+4*hat,candy[i%6],t);
        g.restore();
      }
      g.restore();
    });
    const theta=show*(.92-.23*fly), yaw=(-.69+1.33*fly)*show;
    const follow=show*(1-smooth((t-25.4)/.72));
    const pan=follow*lerp(-355,325,smooth((t-23.3)/1.78));
    const distance=focal*(1+show*(.49+.095*Math.cos(t*3)-.033*kick)-.22*follow);
    const z=show*91;
    cam.position.set(distance*Math.sin(theta)*Math.sin(yaw),-distance*Math.sin(theta)*Math.cos(yaw),z+distance*Math.cos(theta));
    cam.position.x+=pan;cam.lookAt(pan,0,z);cam.rotateZ((.11-.17*fly)*show);
    spark.draw(t);
    gl.render(scene,cam);c.drawImage(gl.domElement,0,0);
    spark.glint(c,cam,t);
    for(let i=0;i<49;i++) {
      const a=t-bookStart-hash2(i,71)*2.70;
      if(a<0||a>1.44)continue;
      const q=hash2(i,92)*Math.PI*2,r=(218+1015*hash2(i,28))*ease.outQuad(a/1.4);
      const x=945+Math.cos(q)*r,y=487+Math.sin(q)*r*.69+352*a*a-211*a;
      const s=Math.sin(a/1.44*Math.PI)*(7+19*hash2(i,46)+9*hat);
      star(c,x,y,s,i%4?candy[i%6]:'#fff9e5',a*3+i,i%4?4:5);
    }
    if(t>=27.04){
      const exit=smooth((t-27.39)/.19);
      c.save();c.translate(858,510-414*exit);c.scale(1-exit,1-exit);c.rotate(-.08+.24*exit);
      letters(c,'Now',0,0,768,224+16*snare,t-27.04,.48,true);c.restore();
    }
  };
}

let book:ReturnType<typeof makeBook> | undefined;
export function popUp(c:Ctx,t:number) {
  if(t>=27.58)tale(c,t);
  else (book??=makeBook())(c,t);
}
