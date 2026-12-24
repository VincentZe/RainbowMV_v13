import * as T from 'three';
import { node, machining, steel, oxide, nickel } from './machining';
import { ramp, silk } from '../sugar/design';
import { dies, type Word } from './studioDies';
import { inlay, type LockDrive } from './studioInlays';

// A joint works in the local mm coordinates of the studio model. Each fold
// returns to the authored rest pose at q=0, including the depth of the tooling.
function joint(parent:T.Group,part:T.Group,glyph:string,light:T.MeshStandardMaterial,locks:LockDrive[]){
  const key=part.name,s=key==='left'||key==='bottom'?-1:1;
  const block=new T.Group(),model=part.clone();
  model.scale.setScalar(1000);block.add(model);parent.add(block);
  inlay(block,part,glyph,light,locks);
  function pivot(x:number,y:number){
    const axle=node(parent,x,y);block.position.set(-x,-y,0);axle.add(block);return axle;
  }
  switch(glyph){
    case 'R01_R':case 'F06_R':{
      if(key==='leg'){
        const knee=pivot(1,1);
        return (q:number)=>knee.rotation.set(-.86*q,0,-.72*q,'ZXY');
      }
      if(key==='bow'){
        const bow=pivot(glyph==='R01_R'?5:-32,44);
        return (q:number)=>bow.rotation.y=-1.36*q;
      }
      break;
    }
    case 'R02_A':
      if(key==='crown')return (q:number)=>block.position.y=39*q;
      if(key==='brace')return (q:number)=>block.rotation.x=1.49*q;
      if(key==='shield')return (q:number)=>{block.rotation.x=.9*q;block.position.z=64*q;};
      return (q:number)=>block.position.x=s*14*q;
    case 'R03_I':
      if(key==='spring')return (q:number)=>block.scale.y=1-.66*q;
      if(key==='lock')return (q:number)=>block.rotation.y=3.14*q;
      return (q:number)=>block.position.y=-s*22*q;
    case 'R04_N':
      if(key==='latch'){
        const bolt=pivot(-33,45);
        return (q:number)=>bolt.rotation.set(-.6*q,0,-.65*q,'ZXY');
      }
      return (q:number)=>block.position.y=-s*48*q;
    case 'R05_B':
      if(key==='bolt')return (q:number)=>block.position.x=-34*q;
      if(key!=='stem'){
        const loop=pivot(8,0);
        return (q:number)=>loop.rotation.y=-1.5*q;
      }
      break;
    case 'R06_O':
      if(key==='rod')return (q:number)=>block.scale.y=1-.66*q;
      return (q:number)=>block.position.y=-s*19*q;
    case 'R07_W':
      if(key!=='brace'){
        const wing=pivot(26*s,-45);
        return (q:number)=>wing.rotation.set(1.13*q,0,.45*s*q,'ZXY');
      }
      break;
    case 'F01_F':
      if(key!=='stem'){
        const blade=pivot(-29,key==='top'?44:0);
        return (q:number)=>blade.rotation.set(0,-1.12*q,(key==='top'?-1:1)*1.32*q,'ZYX');
      }
      break;
    case 'F02_A':
      if(key==='bar')return (q:number)=>{block.scale.x=1-.8*q;block.position.y=42*q;};
      if(key!=='pin'){
        const arm=pivot(0,43);
        return (q:number)=>arm.rotation.z=-s*.36*q;
      }
      break;
    case 'F03_C':
      if(key==='mask')return (q:number)=>{block.rotation.y=1.19*q;block.position.z=39*q;};
      if(key!=='back')return (q:number)=>{block.position.y=-s*33*q;block.rotation.x=s*1.39*q;};
      break;
    case 'F04_T':
      if(key==='ram')return (q:number)=>block.position.y=42*q;
      if(key==='top')return (q:number)=>{block.rotation.z=1.48*q;block.position.set(44*q,-34*q,34*q);};
      return (q:number)=>{block.position.x=-s*21*q;block.position.y=-24*q;};
    case 'F05_O':{
      const x=key.at(-2)==='L'?-1:1,y=key.endsWith('B')?-1:1;
      const wedge=key.startsWith('wedge'),post=key.startsWith('post');
      // Insert the chamfer keys from the front once the rails have met.
      if(wedge)return (q:number)=>block.position.set(x*8.4*q,y*10.2*q,32*q);
      return (q:number)=>block.position.set(x*(post?4.3:1.3)*q,y*(post?4:18)*q,-8*q);
    }
    case 'F07_Y':
      if(key!=='stem'){
        const fork=pivot(0,-8);
        return (q:number)=>fork.rotation.set(.84*q,0,s*.56*q,'ZXY');
      }
      break;
  }
  return (q:number)=>block.rotation.y=-.82*q;
}

// Keep moving parts on their own door leaves. The diagonal of N bolts to the
// left post. The pressure lock separates at the joints of the second word.
function leafFor(name:string,key:string,i:number){
  switch(name){
    case 'R04_N':return key==='right'?1:0;
    case 'F01_F':return key==='top'?1:0;
    case 'F02_A':return key==='pin'?1:0;
    case 'F03_C':return key==='bottom'||key==='back'?0:1;
    case 'F04_T':return key==='ram'?0:1;
    case 'F05_O':return key.endsWith('T')?1:0;
    case 'F06_R':return key==='bow'?1:0;
    case 'F07_Y':return key==='stem'?0:1;
    default:return i<3?0:1;
  }
}

export function studioType(leaves:T.Group[],word:Word,at:number,release:number){
  const press=leaves.length===1,rainbow=word==='RAINBOW';
  const width=press?3.89:8.59,height=press?.849:rainbow?1.63:1.687;
  const y=rainbow?-.48:0,base=press?.53:.18,depth=press?.234:.457;
  const holders=leaves.map(leaf=>node(leaf,0,y,base));
  const glint=press?new T.PointLight(0xd5ecff,0,.73):undefined;
  if(glint){
    glint.name='Inspection | die sweep';
    holders[0].add(glint);
  }
  const rails=holders.map(h=>machining(h));
  const drives:((t:number)=>void)[]=[];
  // Seat the guide shoes behind actual strokes, clear of the counters.
  const shoes=rainbow?[[-33,-18],[-36,0],[0,0],[-33,-33],[-31,-31],[0,0],[-26,-44]]:
    [[-30,-18],[-36,0],[-17,-17],[0,0],[0,0],[-34,-29],[0,30]];
  for(const [i,{name,origin,parts}] of dies[word].entries()){
    const x=width*origin.x/.724+(press?.042:0),side=i%2?-1:1,octagon=name==='F05_O';
    // A fast left-to-right rack, a centre-out pressure seal, then an opposing
    // sweep on the returning jaw. Only the spring and piston strokes stretch.
    const phase=press?(6-i)/6:rainbow?i/6:Math.abs(3-i)/3;
    const hit=at+(press?.018:rainbow?.014:.036)+phase*(press?.127:rainbow?.088:.138);
    const start=hit-(press?.243:rainbow?.218:.285);
    const relief=[.06,.88,.39,.08,1,.23,.68][i];
    const roots=holders.map(h=>{
      const root=node(h);root.name=name;
      root.scale.set(width/724,height/110,width/724);
      return root;
    });
    const lens=rainbow?['#ff626f','#ff9a35','#ffe047','#49eca3','#48caff','#9482ff','#e17aff'][i]:'#ffdc8f';
    const light=new T.MeshStandardMaterial({name:'Edge | '+name,color:lens,metalness:.17,roughness:.26,emissive:lens});
    const locks:LockDrive[]=[];
    const joints=[...parts].map(([key,part])=>{
      const carrier=roots[press?0:leafFor(name,key,i)];
      const drive=joint(carrier,part,name,light,locks);
      const wedge=key.startsWith('wedge');
      const delay=wedge?.39:key==='latch'||key==='leg'||key==='bar'||key==='mask'?.27:key==='top'?.15:0;
      return {drive,delay,wedge,close:wedge?1.075:octagon?.837:.96};
    });
    const paint=rainbow?silk[Math.floor(i*5/6+.5)]:'#ffb12f';
    const stops:T.Group[]=[];
    for(const s of [-1,1]){
      const leaf=press?0:rainbow?(i<4?0:1):s<0?0:1;
      const r=rails[leaf],cy=s*height*.634;
      const shoe=x+width*shoes[i][s<0?0:1]/724;
      // A cross slide and a sprung guide running behind the letter.
      r.block(x,cy,0,width*.111,.078*height,.09,steel);
      r.block(x,cy,.047,width*.094,.041*height,.018,oxide);
      r.bolt(x-width*.047,cy,.054,width*.005);
      r.bolt(x+width*.047,cy,.054,width*.005);
      r.rod(shoe,cy*.808,.029,.018*height,.245*height,nickel,'y');
      r.block(shoe,cy*.66,.052,.073*height,.165*height,.098,steel);
      r.rod(shoe,cy*.66,depth*.39,.033*height,depth*.77,oxide);
      const stop=node(holders[leaf],x,cy,.06);
      const light=machining(stop);light.block(0,0,0,width*.072,.024*height,.012,paint,0,true);light.finish();
      stops.push(stop);
    }
    drives.push(t=>{
      const age=Math.max(0,t-hit),seat=Math.sin(79*age)*Math.exp(-21*age);
      const open=(t-start)/(hit-start),exit=ramp(release+(press?-.21:-.035)+phase*.036,release+(press?-.01:.173),t);
      const feed=ramp(0,.55,open)*(1-ramp(.48,1,exit));
      const fold=1-ramp(.13,1,open)+exit;
      const lit=ramp(-.055,.007,t-hit)*(1-ramp(.09,.57,exit));
      if(locks.length){
        // The spring shoes have their own final stroke after the main die
        // seats. Release the catch before the parent part starts to fold.
        const dt=t-hit-.053,elapsed=Math.max(0,dt);
        const bounce=.205*Math.sin(72*elapsed)*Math.exp(-20*elapsed);
        const unlocked=ramp(0,.23,exit);
        const travel=1-ramp(-.108,0,dt)-bounce+unlocked;
        for(const lock of locks)lock(travel);
        const flash=ramp(-.047,0,dt)*Math.exp(-elapsed*17);
        light.emissiveIntensity=.03+(1-unlocked)*(.49*ramp(-.064,0,dt)+1.05*flash);
      }else light.emissiveIntensity=.06+lit*(.53+.23*Math.exp(-age*24));
      for(const stop of stops)stop.scale.x=.04+.96*lit;
      const clear=press||rainbow?0:ramp(release-.029,release+.112,t);
      for(const [j,root] of roots.entries()){
        root.visible=feed>.015;if(!root.visible)continue;
        root.position.set(x+width*(.5-i/6)*.12*(1-feed),
          height*((j?1:-1)*.58*clear+side*.24*(1-feed)+(origin.y-(rainbow?.067:-.067))/.11),
          depth*(feed*2.9-1.9+.24*relief+.33*fold-.24*seat)+origin.z*width/.724);
        if(octagon){
          // Leave the swept volume of R's bow clear during feed and return.
          root.position.x-=6.5*width/724*fold;
          root.rotation.set(fold*1.17-.078*seat,0,0);
        }else root.rotation.set(side*(fold*1.17-.078*seat),(.5-i/6)*fold*1.15,side*(.17*fold-.026*seat));
      }
      for(const {drive,delay,wedge,close} of joints){
        const spread=1-ramp(.18+delay,close,open)+(wedge?ramp(0,.69,exit):exit);
        drive(spread-(octagon?.012:.054)*seat);
      }
    });
  }
  rails.forEach(r=>r.finish());
  return (t:number)=>{
    const show=t>at-.33&&t<release+(press?0:.34);
    holders.forEach(h=>h.visible=show);
    if(!show)return;
    const rise=ramp(at-.33,at-.185,t)-(press?ramp(release-.087,release,t):0);
    holders.forEach(h=>h.position.z=base-.36*(1-rise));
    if(glint){
      const u=T.MathUtils.clamp((t-at-.168)/.29,0,1);
      glint.position.set(2.29-4.58*u,.21-.38*u,.635);
      glint.intensity=.076*ramp(0,.14,u)*(1-ramp(.86,1,u));
    }
    drives.forEach(f=>f(t));
  };
}
