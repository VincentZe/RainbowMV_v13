import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Each quadrant goes to its own door leaf at the horizontal parting line.
// The bearing and bore share mitres, with a slightly longer cut across X
// to compensate for the narrower stroke scale on the press.
export function octagonalDie(finishes:Map<string,T.MeshStandardMaterial>){
  const parts=new Map<string,T.Group>();
  const outer=[[0,54.6],[26,54.6],[50,34],[50,0]];
  const inner=[[0,38.4],[16,38.4],[29.1,27],[29.1,0]];
  for(const y of [-1,1])for(const x of [-1,1])for(let edge=0;edge<3;edge++){
    const wedge=edge===1,post=edge===2;
    const part=new T.Group(),face=x<0?'Ceramic':'Signal';
    part.name=['beam','wedge','post'][edge]+(x<0?'L':'R')+(y<0?'B':'T');
    parts.set(part.name,part);
    const groups=new Map<string,T.BufferGeometry[]>();
    // u runs along the side, r runs from the outside towards the bore.
    function at(u:number,r:number){
      const line=(points:number[][],k:number)=>T.MathUtils.lerp(points[edge][k],points[edge+1][k],u);
      const axis=(k:number)=>T.MathUtils.lerp(line(outer,k),line(inner,k),r);
      return new T.Vector2(x*axis(0),y*axis(1));
    }
    function solid(mat:string,p:T.Vector2[],z:number,depth:number,bevel:number){
      const g=new T.ExtrudeGeometry(new T.Shape(p),{
        depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1
      });
      g.translate(0,0,z);
      if(!groups.has(mat))groups.set(mat,[]);
      groups.get(mat)!.push(g);
    }
    function plate(mat:string,u:number,v:number,r:number,s:number,z:number,d:number,b=.14){
      solid(mat,[at(u,r),at(v,r),at(v,s),at(u,s)],z,d,b);
    }
    function socket(u:number,r:number,z:number){
      const p=at(u,r);
      const bolt=(d:number)=>Array.from({length:6},(_,i)=>
        new T.Vector2(p.x+d*Math.cos(i*Math.PI/3),p.y+d*Math.sin(i*Math.PI/3)));
      solid('Basalt',bolt(1.91),z,.42,.1);
      solid('Rubber',bolt(1.16),z+.42,.24,.08);
    }

    plate('Rubber',.013,.987,.044,.98,-18,24,.16);
    plate('Basalt',.014,.986,.05,.965,6,7.3,.16);
    plate('Cobalt',.016,.984,.85,.994,13.3,2.1,.1);
    plate('Ion',.045,.955,.935,.968,15.4,.43,.045);
    if(wedge){
      // Raised corner keys clamp the ends of both straight shoes.
      plate(face,.032,.968,.019,.743,13.3,8.34,.32);
      for(const u of [.25,.75])socket(u,.326,21.92);
      plate('Rubber',.444,.556,.444,.74,21.95,.32);
    }else{
      // A recessed comb of steel fins sits between the casing and the bore.
      const count=post?4:3;
      for(let i=0;i<count;i++){
        const c=(i+.5)/count;
        plate(i===0?'Signal':'Alloy',c-.046,c+.046,.51,.84,13.3,3.7);
      }
      plate(face,.028,.972,.018,.57,13.3,6.68,.31);
      socket(.72,.277,20.26);
      if(post){
        plate('Rubber',.25,.46,.146,.449,20.27,.26);
        plate('Alloy',.286,.426,.209,.386,20.56,.29,.08);
      }else{
        plate('Basalt',.04,.131,.116,.565,20.28,.54);
      }
    }
    for(const [finish,geos] of groups){
      // Keep the same metre units and GLB finishes as the other glyphs.
      const material=finishes.get(finish);
      if(!material)throw Error('Missing RF S03 finish '+finish);
      const g=mergeGeometries(geos)!;
      g.clearGroups();g.scale(.001,.001,.001);
      const mesh=new T.Mesh(g,material);
      mesh.name='F05_O | '+part.name+' | '+finish;
      part.add(mesh);
    }
  }
  return parts;
}
