import * as T from 'three';
import { hash2 } from '../util';
import { cos, sin, tau } from '../sugar/design';
import { deck } from './approach';
import { grateInner, grateOuter, mouthRadius } from './layout';
import { ceramic, coal, iron, kit, steel, warm } from './works';

const sectors=6, perSector=12, count=sectors*perSector;

// Stamp all plate faces into one atlas. The top of each stamp points
// inward, so the numbers read from the walkway around the opening.
function stamps(){
  const w=192,h=192,canvas=document.createElement('canvas');
  canvas.width=w*perSector;canvas.height=h*sectors;
  const g=canvas.getContext('2d')!;
  for(let i=0;i<count;i++){
    const datum=i%perSector===0,accent=i%perSector===6;
    g.save();g.translate(i%perSector*w,Math.floor(i/perSector)*h);
    g.fillStyle=datum?warm:accent?'#df9b43':['#bec4bd','#d4d6c9','#b7c2c2','#c9cdc5'][i%4];
    g.fillRect(0,0,w,h);
    for(let j=0;j<110;j++){
      g.fillStyle=j%2?'#ffffff15':'#14191a0d';
      g.fillRect(hash2(i,j)*w*.55,hash2(j,i+44)*h,w*hash2(j+22,i)*.45,1.4);
    }
    g.fillStyle='#ffffff88';g.fillRect(0,0,w,4);g.fillRect(0,0,3,h);
    g.fillStyle='#1b262d66';g.fillRect(w-4,0,4,h);g.fillRect(0,h-4,w,4);
    g.font='bold 78px Consolas, monospace';g.textAlign='center';
    const label=String(i+1).padStart(2,'0');
    g.fillStyle='#ffffff77';g.fillText(label,w/2,78,71);
    g.fillStyle='#152029';g.fillText(label,w/2,75,71);
    for(const x of [13,w-36]){
      g.fillRect(x,21,22,8);g.fillRect(x,37,13,5);
      for(let n=0;n<2;n++)g.fillRect(x+n*13,116,8,48);
    }
    g.restore();
  }
  const atlas=new T.CanvasTexture(canvas);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8;
  return atlas;
}

export function deckRim(world:T.Scene,k:ReturnType<typeof kit>){
  const xyz:number[]=[],uv:number[]=[],index:number[]=[];
  const step=tau/count;
  for(let i=0;i<count;i++){
    const a=i*step,phase=i%perSector;
    const depth=.88+[-.11,0,.11,0][i%4],outer=mouthRadius+.29+depth;
    const u=i%perSector,v=Math.floor(i/perSector);
    const y=deck+.024+.013*(i%3);
    // Each trapezoid fits the next one without a wedge-shaped crack.
    for(const row of [0,1])for(const side of [0,1]){
      const b=a+(side-.5)*(step-.0028),r=row?outer:mouthRadius+.29;
      xyz.push(r*sin(b),y,r*cos(b));
      uv.push((u+.006+side*.988)/perSector,1-(v+.006+row*.988)/sectors);
    }
    const n=i*4;index.push(n,n+2,n+1,n+1,n+2,n+3);
    k.radial(a,outer-depth/2,y-.124,.925,.24,depth,steel);
    const bolt=outer-depth*.31;
    k.cylinder(bolt*sin(a),y+.004,bolt*cos(a),.113,.015,coal);
    k.cylinder(bolt*sin(a),y+.014,bolt*cos(a),.078,.046,'#859598');
    k.radial(a,bolt,y+.039,.109,.008,.021,iron);
    k.radial(a,(outer+grateInner-.18)/2,deck-.013,.99,.06,grateInner-.21-outer,iron);
    for(const j of [-1,0,1]){
      const b=a+j*step/3,r=mouthRadius+.139;
      const dark=hash2(i,j+10)<.14;
      k.radial(b,r,deck-.104,.288,.248,.251,dark?iron:j===0&&phase===0?warm:ceramic);
      k.cylinder(r*sin(b),deck+.021,r*cos(b),.048,.01,dark?steel:coal);
      k.radial(b,grateInner-.082,deck+.013,.236,.041,.088,phase===0?warm:phase%3?steel:ceramic,true);
    }
  }
  const faces=new T.BufferGeometry();
  faces.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  faces.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  faces.setIndex(index);faces.computeVertexNormals();
  world.add(new T.Mesh(faces,new T.MeshPhongMaterial({map:stamps(),specular:0x697679,shininess:38})));

  // Stepped service covers on the fixed floor beyond the moving grates.
  for(let i=0;i<96;i++){
    const a=(i+.5)*tau/96;
    if(Math.abs(sin(a))<.13&&cos(a)>0)continue;
    const depth=1.07+[0,.36,.72,.72,.36,0,.36,0][i%8],end=grateOuter+.28+depth;
    k.radial(a,end-depth/2,deck+.006,1.19,.055,depth,coal);
    k.radial(a,end-depth/2,deck+.03,1.15,.048,depth-.055,i%3?'#40525a':'#53636a');
    for(const s of [-1,1]){
      const b=a+s*.018,r=grateOuter+.5;
      k.cylinder(r*sin(b),deck+.055,r*cos(b),.062,.025,iron);
      k.radial(a+s*.004,end-.21,deck+.056,.061,.014,.24,coal);
    }
  }
}
