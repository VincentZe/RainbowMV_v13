import * as T from 'three';
import { node, machining, steel, oxide, nickel } from './machining';
import { ramp, silk } from './sugar/design';
import { dies, type Word } from './studioDies';

// A joint works in the local mm coordinates of the studio model. Each fold
// returns to the authored rest pose at q=0, including the depth of the tooling.
function joint(parent:T.Group,part:T.Group,glyph:string){
  const key=part.name,s=key==='left'||key==='bottom'?-1:1;
  const block=new T.Group(),model=part.clone();
  model.scale.setScalar(1000);block.add(model);parent.add(block);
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
      if(key==='hub')return (q:number)=>block.rotation.z=-3.5*q;
      const a=Number(key.slice(-1))*Math.PI/3;
      return (q:number)=>{
        const angle=a+q*2.4;
        block.rotation.z=angle-a;
        block.position.set(26*q*Math.cos(angle),26*q*Math.sin(angle),18*q);
      };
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
    case 'F05_O':return ['shoe0','shoe1','shoe2'].includes(key)?1:0;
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
  const rails=holders.map(h=>machining(h));
  const drives:((t:number)=>void)[]=[];
  // Seat the guide shoes behind actual strokes, clear of the counters.
  const shoes=rainbow?[[-33,-18],[-36,0],[0,0],[-33,-33],[-31,-31],[0,0],[-26,-44]]:
    [[-30,-18],[-36,0],[-17,-17],[0,0],[0,0],[-34,-29],[0,30]];
  for(const [i,{name,origin,parts}] of dies[word].entries()){
    const x=width*origin.x/.724+(press?.042:0),side=i%2?-1:1;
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
    const joints=[...parts].map(([key,part])=>{
      const carrier=roots[press?0:leafFor(name,key,i)];
      // The unsplit central race must tilt down into the bottom cassette
      // before the door leaves part. The six shoes can travel independently.
      const race=key==='hub'&&!press?node(carrier):undefined;
      const drive=joint(race??carrier,part,name);
      const delay=key==='latch'||key==='leg'||key==='bar'||key==='mask'?.27:key==='top'||key.startsWith('shoe')?.15:0;
      return {drive,delay,race};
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
      for(const stop of stops)stop.scale.x=.04+.96*lit;
      const clear=press||rainbow?0:ramp(release-.029,release+.112,t);
      for(const [j,root] of roots.entries()){
        root.visible=feed>.015;if(!root.visible)continue;
        root.position.set(x+width*(.5-i/6)*.12*(1-feed),
          height*((j?1:-1)*.58*clear+side*.24*(1-feed)+(origin.y-(rainbow?.067:-.067))/.11),
          depth*(feed*2.9-1.9+.24*relief+.33*fold-.24*seat)+origin.z*width/.724);
        root.rotation.set(side*(fold*1.17-.078*seat),(.5-i/6)*fold*1.15,side*(.17*fold-.026*seat));
      }
      for(const {drive,delay,race} of joints){
        if(race){
          const stow=ramp(release-.056,release+.087,t);
          race.position.set(0,-22*stow,-17*stow);race.rotation.x=.96*stow;
        }
        drive(1-ramp(.18+delay,.96,open)+exit-.054*seat);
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
    drives.forEach(f=>f(t));
  };
}
