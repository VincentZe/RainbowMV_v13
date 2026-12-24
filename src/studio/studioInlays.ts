import * as T from 'three';

// RF S03 millimetres, relative to the moving part, in its seated pose.
type Point = [number,number];
type Marker = [seatZ:number,from:Point,to:Point,end?:Point];
export type LockDrive=(travel:number)=>void;
const marks:Record<string,Record<string,Marker[]>>={
  R01_R:{stem:[[8,[-37,29],[-37,17]]]},
  R06_O:{rod:[[21,[-35,-3],[-35,3]],[21,[35,-3],[35,3]]]},
  F02_A:{
    left:[
      [12.1,[-19,11],[-22,4],[-8,-1]],
      [17.2,[-38.5,-39.5],[-44.5,-51.5],[-28,-51.5]]
    ],
    right:[[17.2,[27,-40.5],[31.8,-51.5]]]
  },
  F04_T:{ram:[[10,[10.5,-45],[10.5,-53],[-9,-53]]]},
  F06_R:{
    stem:[
      [17.4,[-43,-12],[-43,-36]],
      [17.4,[-25.8,-32],[-25.8,-52.6],[-42,-52.6]]
    ],
    leg:[[16.9,[30,-35],[42,-52.5],[20,-52.5]]]
  },
  F07_Y:{stem:[[18.8,[-10.8,-45],[-10.8,-53.2],[7,-53.2]]]}
};

const shoeMetal=new T.MeshStandardMaterial({
  name:'Inlay | Gunmetal',color:0x4c5864,metalness:.78,roughness:.32
});
const gold=new T.MeshStandardMaterial({
  name:'Inlay | Champagne anodised aluminium',color:0xe7c78e,metalness:.69,roughness:.28
});
const ivory=new T.MeshStandardMaterial({
  name:'Inlay | Ivory alumina',color:0xffefce,metalness:.035,roughness:.31,
  emissive:0xffe2b6,emissiveIntensity:.18
});

// Offset a chamfered centre line so the inner reveal follows the outer
// edge. Splay the ends like the locking tabs on the die.
function markerFace(from:Point,to:Point,end:Point|undefined,r:number,pad:number){
  const a=new T.Vector2(...from),b=new T.Vector2(...to);
  const c=end?new T.Vector2(...end):b,axis=b.clone().sub(a).normalize();
  const tail=end?c.clone().sub(b).normalize():axis;
  const normal=(v:T.Vector2)=>new T.Vector2(-v.y,v.x);
  const n=normal(axis),m=normal(tail),cut=n.clone().add(m).normalize();
  const offset=(u:T.Vector2,v:T.Vector2)=>u.clone().add(v).multiplyScalar(1/(1+u.dot(v)));
  const bevel=Math.min(3.6,a.distanceTo(b)*.39,b.distanceTo(c)*.39);
  const side=(w:number)=>{
    const start=a.clone().addScaledVector(n,w).addScaledVector(axis,-pad+.44*w);
    const finish=c.clone().addScaledVector(m,w).addScaledVector(tail,pad-.44*w);
    if(!end)return [start,finish];
    return [start,
      b.clone().addScaledVector(axis,-bevel).addScaledVector(offset(n,cut),w),
      b.clone().addScaledVector(tail,bevel).addScaledVector(offset(cut,m),w),
      finish];
  };
  return new T.Shape([...side(r),...side(-r).reverse()]);
}

// Build the rail, liner and insert at different heights. All front edges
// have a small bevel to catch the travelling inspection light.
function strip(parent:T.Group,label:string,mat:T.Material,z:number,depth:number,r:number,
    from:Point,to:Point,end?:Point,pad=0){
  const bevel=Math.min(.19,r*.21,depth*.29);
  const geo=new T.ExtrudeGeometry(markerFace(from,to,end,r,pad),{
    depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1
  });
  const m=new T.Mesh(geo,mat);
  m.name=label;m.position.z=z;parent.add(m);
}

function shaft(parent:T.Group,label:string,mat:T.Material,from:Point,to:Point,z:number,r:number){
  const dx=to[0]-from[0],dy=to[1]-from[1];
  const m=new T.Mesh(new T.CylinderGeometry(r,r,Math.hypot(dx,dy),16),mat);
  m.rotation.z=Math.atan2(-dx,dy);
  m.position.set(from[0]+dx/2,from[1]+dy/2,z);
  m.name=label;parent.add(m);
}

function pin(parent:T.Group,x:number,y:number,z:number,r:number){
  for(const [radius,depth,mat] of [[r,.64,gold],[r*.56,.87,shoeMetal]] as const){
    const m=new T.Mesh(new T.CylinderGeometry(radius,radius,depth,6),mat);
    m.rotation.x=Math.PI/2;m.position.set(x,y,z+depth/2);
    m.name='Lock | hex pin';parent.add(m);
  }
}

export function inlay(block:T.Group,part:T.Group,glyph:string,light:T.MeshStandardMaterial,locks:LockDrive[]){
  const markers=marks[glyph]?.[part.name];
  if(!markers)return;
  for(const [z,from,to,end] of markers){
    if(glyph.startsWith('R')){
      strip(block,glyph+' | marker',light,z-.84,1.5,1.35,from,to,end);
      continue;
    }
    const clamp=glyph==='F02_A'&&from[1]>0;
    const foot=glyph==='F06_R'&&part.name==='leg';
    const stop=glyph==='F04_T'||glyph==='F07_Y';
    const slide=new T.Group();
    slide.name=glyph+' | '+(clamp?'collar':foot?'damper':stop?'travel stop':'keeper');
    block.add(slide);
    if(!foot)strip(slide,'Lock | steel carrier',shoeMetal,z-4.24,4.5,2.21,from,to,end,1.4);
    if(clamp){
      // Three witness marks on the collar turn past the fixed pivot.
      const pivot=new T.Group();
      pivot.position.set(-15,4,0);block.add(pivot);pivot.add(slide);
      slide.position.set(15,-4,0);
      strip(slide,'Lock | collar lip',gold,z+.22,.45,1.31,from,to,end);
      strip(slide,'Lock | index',light,z+.66,.36,.89,from,to,[-18,2.57]);
      for(const x of [-16.4,-13.35,-10.3]){
        const y=4-(x+22)*5/14;
        strip(slide,'Lock | graduation',light,z+.66,.38,.72,[x-.37,y-1.08],[x+.37,y+1.08]);
      }
      pin(block,-15,4,z-.42,1.68);
      locks.push(q=>pivot.rotation.z=-.59*q);
    }else if(foot){
      // The bright gasket sits between the heel and its toe guard. Slide
      // the plunger into the fixed sleeve along the diagonal of the leg.
      const axis=new T.Vector2(...to).sub(new T.Vector2(...from)).normalize();
      const along=(d:number):Point=>[from[0]+d*axis.x,from[1]+d*axis.y];
      shaft(block,'Damper | sleeve',shoeMetal,along(-6),along(2),z-.36,2.32);
      shaft(block,'Damper | ferrule',gold,along(.3),along(1.75),z-.36,2.46);
      shaft(slide,'Damper | plunger',gold,along(-5),along(7),z-.36,1.16);
      strip(slide,'Damper | shoe',shoeMetal,z-4.24,4.5,2.21,along(5),to,end,1.28);
      strip(slide,'Damper | heel',gold,z+.24,.51,1.54,along(4),to,end);
      strip(slide,'Damper | gasket',light,z+.75,.33,.96,along(5),to,end);
      strip(slide,'Damper | guard',shoeMetal,z+.63,.84,.47,[43,-53.95],[20,-53.95]);
      pin(slide,40.25,-51.6,z+1.11,1.26);
      locks.push(q=>slide.position.set(axis.x*5*q,axis.y*5*q,0));
    }else if(stop){
      const x=from[0],side=Math.sign(x);
      shaft(block,'Stop | guide',shoeMetal,[x,-45],[x,-53],z-.42,1.53);
      strip(slide,'Stop | bezel',gold,z+.24,.52,1.56,from,to,end,.36);
      strip(slide,'Stop | ceramic',ivory,z+.78,.64,1.06,[x,-48.5],to,end);
      strip(slide,'Stop | telltale',light,z+.78,.47,.91,from,[x,-47.32]);
      pin(slide,x-side*3,to[1]+.13,z+1.4,1.02);
      locks.push(q=>slide.position.y=-4.6*q);
    }else{
      const a=new T.Vector2(...to).sub(new T.Vector2(...from)).normalize();
      strip(slide,'Keeper | seat',gold,z+.25,.46,1.29,from,to,end);
      strip(slide,'Keeper | window',light,z+.71,.39,.89,from,to,end);
      const x=from[0]+3*a.x,y=from[1]+3*a.y;
      strip(slide,'Keeper | bridge',shoeMetal,z+1.08,.43,.48,
        [x-1.65*a.y,y+1.65*a.x],[x+1.65*a.y,y-1.65*a.x]);
      locks.push(q=>slide.position.set(3.65*q*a.x,3.65*q*a.y,0));
    }
  }
}
