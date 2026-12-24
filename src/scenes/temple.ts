import * as T from 'three';
import { arcade, crown, plates, wrapFrieze } from './cloudsdale';
import { smooth } from '../util';

// World units match the illustration: +Y is up, the painted pediment is at Z=0.
// Bake the masonry into one mesh. Colour the facets like the cut-paper artwork.
function masonry() {
  const pos:number[]=[],rgb:number[]=[];
  const plum='#483962', gold='#ffc865', cream='#fff9e6', lilac='#ac9bc9';
  type Point=[number,number,number];
  function face(color:string,a:Point,b:Point,c:Point,d?:Point) {
    const {r,g,b:blue}=new T.Color(color);
    for(const p of d?[a,b,c,a,c,d]:[a,b,c]){pos.push(...p);rgb.push(r,g,blue);}
  }
  function block(x:number,y:number,z:number,w:number,h:number,depth:number,front:string,side:string,top=cream) {
    const l=x-w/2,r=x+w/2,b=y-h,f=z-depth;
    face(front,[l,b,z],[r,b,z],[r,y,z],[l,y,z]);
    face(top,[l,y,z],[r,y,z],[r,y,f],[l,y,f]);
    face(plum,[l,b,z],[r,b,z],[r,b,f],[l,b,f]);
    for(const xx of [l,r])face(side,[xx,b,z],[xx,b,f],[xx,y,f],[xx,y,z]);
  }
  function pillar(x:number,z:number) {
    const point=(i:number,y:number,r:number):Point=>[x+r*Math.cos(i*Math.PI/32),y,z+r*Math.sin(i*Math.PI/32)];
    for(let i=0;i<64;i++) {
      const light=.77*Math.sin((i+.5)*Math.PI/32)-.55*Math.cos((i+.5)*Math.PI/32);
      const col=light<-.24?'#9182b1':light<.19?'#c8b7d2':light<.55?'#f3d7bd':cream;
      const groove=i%4===3;
      face(groove?(light<.1?'#826993':'#d8af98'):col,point(i,109,20),point(i+1,109,20),point(i+1,261,16),point(i,261,16));
      face('#9786ac',point(i,247,16.5),point(i+1,247,16.5),point(i+1,262,16.5),point(i,262,16.5));
    }
    block(x,283,z+27,55,12,54,plum,plum);
    block(x,281,z+27.5,54,7,55,cream,lilac);
    block(x,271,z+23,46,10,46,gold,'#c98465');
    block(x,261,z+20,40,4,40,plum,plum);
    block(x,119,z+23,46,10,46,cream,lilac);
  }
  for(let i=0;i<8;i++)pillar((i-3.5)*78,-29);
  for(const side of [-1,1])for(let j=1;j<=3;j++)pillar(273*side,-29-j*72);
  block(0,297,-95,500,188,172,'#43386e','#645482');
  for(let j=0;j<4;j++)block(0,110-15*j,-2,614+32*j,16,287,'#ede1e2',j===2?'#3d648f':lilac);
  block(0,341,-3,622,60,288,cream,'#dcc5cc');
  for(const y of [338,294])block(0,y,-4,626,7,290,gold,'#de9c62');
  for(const side of [-1,1]) {
    for(let j=0;j<8;j++)block(side*312,326,-14-j*36,4,23,16,'#57b5bc','#376e95');
    const x=side*338;
    face('#488caf',[0,438,-5],[x,340,-5],[x,340,-302],[0,438,-302]);
    for(let j=0;j<25;j++){
      const z=-7-12*j;
      face('#78ced3',[0,439,z],[x,341,z],[x,341,z-3],[0,439,z-3]);
    }
    block(x,344,-3,10,16,300,plum,'#d68268');
    block(x,342,-3,12,6,300,gold,gold);
  }
  block(0,443,-4,16,9,304,gold,'#d58558');
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  return new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
}

// The orbit and the fly-by share this model. Only the frontal, fold-flat
// book pose goes back to the printed columns as the physical depth vanishes.
export function temple(density=1) {
  const group=new T.Group(),stone=masonry();group.add(stone);
  const layers=plates.map((p,i)=>{
    const sheet=document.createElement('canvas');
    const res=p===crown?density*1.5:density;
    sheet.width=p.w*res;sheet.height=p.h*res;
    const g=sheet.getContext('2d',{willReadFrequently:!p.fixed})!,map=new T.CanvasTexture(sheet);
    map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
    const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide});
    mat.forceSinglePass=true;
    const mesh=new T.Mesh(new T.PlaneGeometry(p.w,p.h),mat);mesh.renderOrder=i+1;group.add(mesh);
    function paint(t:number,age:number,depth:number) {
      g.setTransform(res,0,0,res,0,0);g.clearRect(0,0,p.w,p.h);
      g.save();g.translate(p.w/2-(p.x??0),p.h/2-p.y);g.lineJoin=g.lineCap='round';
      if(p===arcade){
        wrapFrieze(g,t);
        if(depth<.23){g.globalAlpha=1-smooth((depth-.025)/.205);p.paint(g,t,age);}
      }else p.paint(g,t,age);
      g.restore();map.needsUpdate=true;
    }
    // The camera and depth still change each frame. Upload static paint only once.
    if(p.fixed)paint(0,0,1);
    return {p,mesh,paint};
  });
  function update(t:number,age:number,depth=1,lift=0) {
    stone.visible=depth>.025;stone.scale.z=depth;
    for(const {p,mesh,paint} of layers) {
      mesh.position.set(p.x??0,-p.y+(p===crown?lift:0),p.z*depth);
      if(!p.fixed)paint(t,age,depth);
    }
  }
  return {group,update,spire:layers[plates.indexOf(crown)].mesh};
}
