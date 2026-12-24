import * as T from 'three';
import { smooth,lerp,hash2,W,H } from '../util';
import { star,candy } from './storybook';
import type { Ctx } from '../draw';

// The string endpoint catches paper tabs, left to right, then loops
// around the pediment. Coordinates in the book's local space.
export const tabs=[23.12,23.46,24.57,24.92];
const keys=[
  [22.56,-121,143,44],[22.86,-453,-60,423],[tabs[0],-799,-406,39],
  [23.3,-706,-334,249],[tabs[1],-576,-290,39],[23.68,-335,-381,214],
  [23.86,-98,-293,43],[24.09,102,-81,516],[24.34,344,-64,403],
  [tabs[2],499,-331,39],[24.73,656,-349,261],[tabs[3],763,-424,39],
  [25.14,745,-364,569],[25.46,343,-430,827],[25.81,-231,-434,642],
  [26.14,-514,-153,318],[26.4,-317,188,213],[26.84,-104,24,38],
];
const path=new T.CubicInterpolant(keys.map(k=>k[0]),keys.flatMap(k=>k.slice(1)),3);
const point=(t:number)=>new T.Vector3().fromArray(path.evaluate(t));
export function paperStar(book:T.Group){
  const count=62;
  const silk=candy.slice(0,6).map((color,i)=>{
    const geo=new T.PlaneGeometry(1,1,1,count);
    const band=new T.Mesh(geo,new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,depthWrite:false}));
    band.frustumCulled=false;band.renderOrder=19+i;book.add(band);
    return band;
  });
  function draw(t:number){
    const scale=smooth((t-22.56)/.28)*(1-smooth((t-26.44)/.45));
    for(const band of silk)band.visible=scale>0;
    if(!scale)return;
    for(let j=0;j<=count;j++){
      const u=j/count,age=t-u*.59,a=point(age);
      const d=point(age+.012).sub(point(age-.012)).normalize();
      const normal=new T.Vector3().crossVectors(d,new T.Vector3(0,-1,1)).normalize();
      normal.applyAxisAngle(d,.55*Math.sin(6*age)+.19);
      const width=scale*(1-u**1.9)*(9+4*Math.sin(age*5)+7*smooth((age-25)/.42));
      silk.forEach((band,i)=>{
        const positions=band.geometry.getAttribute('position');
        for(let k=0;k<2;k++){
          const v=(i+k-3)*width;
          positions.setXYZ(2*j+k,a.x+v*normal.x,a.y+v*normal.y,a.z+v*normal.z);
        }
        if(j===count)positions.needsUpdate=true;
      });
    }
  }
  function glint(c:Ctx,cam:T.Camera,t:number){
    if(t<22.56||t>27.1)return;
    const project=(v:T.Vector3)=>{v.project(cam);return [(1+v.x)*W/2,(1-v.y)*H/2];};
    const [x,y]=project(point(t)), pop=[...tabs,23.86,26.84];
    let impact=0;
    for(const [i,hit] of pop.entries()){
      const age=t-hit;
      if(age<0||age>.58)continue;
      impact+=Math.exp(-age*12);
      const [cx,cy]=project(point(hit)),q=age/.58;
      for(let j=0;j<13;j++){
        const ang=j*2.4+i,rad=(55+hash2(i,j)*105)*(1-(1-q)**3);
        star(c,cx+Math.cos(ang)*rad,cy+Math.sin(ang)*rad-98*q+99*q*q,
          (1-q)*(8+hash2(j,18)*16),j%2?candy[j%6]:'#fff8c9',ang+q*3);
      }
    }
    const r=smooth((t-22.56)/.18)*(1-smooth((t-26.84)/.23))*
      (lerp(38,70,smooth((t-25)/.33)*(1-smooth((t-25.76)/.46)))+impact*34);
    if(r<=0)return;
    c.save();c.shadowColor='#ffac25';c.shadowBlur=22;
    star(c,x,y,r*1.16,'#eb793e',t*3.4,5);c.shadowBlur=0;
    star(c,x,y,r,'#ffde56',t*3.4,5);star(c,x,y,r*.62,'#fffdeb',t*3.4,5);
    c.restore();
  }
  return {draw,glint};
}
