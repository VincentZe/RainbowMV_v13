import * as T from 'three';
import { kit, plate, coal, steel, ice, warm, ceramic, iron } from '../reactor/works';
import { ramp } from '../sugar/design';
import { wrist } from './drives';
import { lerp } from '../util';

// Datum and control points are in the 512 x 762 reference image. All three
// dies use this same registration, including the grooves on the back.
const p=(x:number,y:number)=>new T.Vector2((x-232)/100,(378-y)/100);
type Span=[number,number,number,number,number,number];
function trace(x:number,y:number,...arcs:Span[]){
  const shape=new T.Shape(),start=p(x,y);shape.moveTo(start.x,start.y);
  for(const [a,b,c,d,e,f] of arcs){
    const u=p(a,b),v=p(c,d),w=p(e,f);
    shape.bezierCurveTo(u.x,u.y,v.x,v.y,w.x,w.y);
  }
  return shape;
}
const shell=trace(266,57,[198,-5,78,30,124,126],[12,139,9,257,103,307],
  [151,334,199,316,219,275],[272,323,373,302,321,202],[460,218,421,34,266,57]);
const milk=trace(266,64,[406,43,447,211,303,195],[355,266,316,347,227,229],
  [207,318,138,329,82,280],[22,229,46,137,139,134],[83,38,207,9,261,64],
  [303,108,258,119,238,117],[271,181,249,204,205,206],[169,209,156,171,190,155],
  [136,166,154,226,213,216],[264,209,275,175,253,126],[297,120,301,88,266,64]);
const curl=trace(265,60,[295,85,295,120,246,122],[270,178,254,209,207,211],[159,217,148,173,187,157]);

function finish(col:string,shine=48){
  return new T.MeshPhongMaterial({color:col,emissive:new T.Color(col).multiplyScalar(.28),
    shininess:shine,specular:0xa0c4d7,side:T.DoubleSide});
}
function cast(parent:T.Group,outline:T.Shape,col:string,z:number,depth:number,r:number){
  const geo=new T.ExtrudeGeometry(outline,{curveSegments:32,depth,bevelSegments:4,bevelSize:r,bevelThickness:r});
  const part=new T.Mesh(geo,finish(col));part.position.z=z;parent.add(part);return part;
}

// The moving front is local to the cavity. A narrow specular ridge follows
// the leading edge and leaves the original silhouette and spiral intact.
function flood(parts:T.MeshPhongMaterial[]){
  const level={value:0};
  for(const mat of parts)mat.onBeforeCompile=shader=>{
    shader.uniforms.level=level;
    shader.vertexShader='varying vec2 cavity;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n cavity=position.xy-vec2(-.45,2.21);');
    shader.fragmentShader='varying vec2 cavity;uniform float level;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float a=atan(cavity.y,cavity.x);
      float d=level-length(cavity*vec2(.87,1.07))-.08*sin(3.*a+level)-.045*sin(7.*a-2.*level);
      if(d<0.)discard;
      outgoingLight+=vec3(.23,.67,1.)*(1.-smoothstep(.0,.09,d));
      #include <opaque_fragment>`);
  };
  return (t:number)=>{level.value=2.55*ramp(103.56,104.64,t);};
}

// Two rigid links meet at an elbow. Solve from the tool tip every frame so
// seeking to the middle of a curve gives the same pose as a continuous run.
function applicator(parent:T.Group,nib:T.Group){
  const base=new T.Group();parent.add(base);
  const links=[0,1].map(i=>{
    const arm=new T.Group();base.add(arm);const k=kit(arm);
    k.box(0,1.89,0,.26,3.78,.19,iron);
    for(const s of [-1,1])k.box(.09*s,1.89,.105,.033,3.46,.04,i?ceramic:ice,true);
    k.box(0,1.52,.11,.39,1.42,.14,steel);k.box(0,1.52,.189,.19,.96,.041,coal);
    for(let j=0;j<4;j++)k.box(0,1.19+j*.19,.22,.16,.063,.02,warm,true);
    for(const [r,h,c] of [[.304,.27,coal],[.244,.34,steel],[.15,.37,i?warm:ice]] as const)
      k.cylinder(0,0,0,r,h,c,r===.15,Math.PI/2);
    k.finish();wrist(arm,!!i);return arm;
  });
  const high=new T.Vector2(4.76,4.2),tip=new T.Vector2(),mid=new T.Vector2();
  return (t:number)=>{
    nib.visible=base.visible=t>100.16&&t<104.57;
    if(!base.visible)return;
    const withdraw=ramp(104.04,104.57,t);
    tip.set(nib.position.x,nib.position.y).lerp(high,withdraw*.98);
    nib.position.set(tip.x,tip.y,.22+.21*withdraw);
    const dx=high.x-tip.x,dy=high.y-tip.y;
    const height=Math.sqrt(Math.max(0,3.78**2/(dx*dx+dy*dy)-.25));
    mid.set(tip.x+dx*.5+dy*height,tip.y+dy*.5-dx*height);
    links.forEach((link,i)=>{
      const a=i?mid:tip,b=i?high:mid;
      link.position.set(a.x,a.y,nib.position.z+.56+.09*i);
      link.rotation.z=Math.atan2(a.x-b.x,b.y-a.y);
    });
  };
}

// Each interlocking edge has two hard corners. Loft the adjacent profiles
// together so the straight strips can bend without tearing at either fold.
function edge(x:number,y:number,upper:Span,a:number,b:number,lower:Span){
  const bottom=trace(a,b,lower).getPoints(48);
  return trace(x,y,upper).getPoints(42).concat(bottom);
}
const edges=[
  edge(189,239,[209,268,248,302,264,366],210,318,[248,460,191,619,122,730]),
  edge(278,222,[298,283,309,359,309,422],251,373,[267,497,201,639,122,730]),
  edge(339,190,[371,270,377,401,360,494],282,415,[281,523,210,641,122,730]),
  edge(391,176,[435,295,443,446,383,574],304,472,[297,553,219,649,122,730]),
];
const bevel=[[0,-.084],[.036,-.108],[.964,-.108],[1,-.084],[1,.075],[.96,.1],[.04,.1],[0,.075]];
const dyes=['#008fd5','#ffed68','#ff3831'];
function strip(parent:T.Group,i:number){
  const n=edges[0].length,m=bevel.length,geo=new T.BufferGeometry(),index:number[]=[];
  const pos=new T.Float32BufferAttribute(new Float32Array(n*m*3),3).setUsage(T.DynamicDrawUsage);
  for(let j=1;j<n;j++)for(let k=0;k<m;k++){
    const a=(j-1)*m+k,b=(j-1)*m+(k+1)%m;
    index.push(a,b,b+m,b+m,a+m,a);
  }
  for(let j=1;j<m-1;j++)index.push(0,j+1,j);
  geo.setIndex(index);geo.setAttribute('position',pos);
  const mat=finish(dyes[i]),part=new T.Mesh(geo,mat);part.frustumCulled=false;parent.add(part);
  return (t:number)=>{
    const delay=.048*i,first=ramp(97.31+delay,97.949+delay,t),second=ramp(98.1+delay,98.56+delay,t);
    const lock=ramp(98.74,99.3,t),glow=ramp(108.42,109.24,t)*(1-ramp(109.24,109.61,t));
    mat.emissive.copy(mat.color).multiplyScalar(.3+.54*glow);
    for(let j=0;j<n;j++){
      const a=edges[i][j],b=edges[i+1][j],u=j/(n-1),fold=j<=42?first:second;
      for(let k=0;k<m;k++){
        const [v,z]=bevel[k],x=lerp(a.x,b.x,v),y=lerp(a.y,b.y,v);
        const stock=.78*(i-1)+.51*(v-.5)+.44;
        pos.setXYZ(j*m+k,lerp(stock,x,fold)+.13*(i-1)*(1-lock)*fold,
          lerp(1.76-5.28*u,y,fold),z+(.31-.13*i)*Math.sin(u*Math.PI)*(1-lock));
      }
    }
    pos.needsUpdate=true;geo.computeVertexNormals();
  };
}

export function insignia(world:T.Scene){
  const crest=new T.Group(),bolt=new T.Group(),cloud=new T.Group();world.add(crest);crest.add(cloud,bolt);
  crest.name='RF_013';cloud.name='Porcelain';bolt.name='Tricolour';
  const ribbons=dyes.map((_,i)=>strip(bolt,i));
  const rim=cast(cloud,shell,'#008bc5',-.125,.285,.027);
  const white=cast(cloud,milk,'#f9fcff',.16,.049,.022);
  const fill=flood([rim.material,white.material]);
  const backing=new T.Group();cloud.add(backing);
  const rear=kit(backing);
  rear.cylinder(0,2.14,-.18,.79,.08,steel,false,Math.PI/2);
  for(const x of [-1,1])for(const y of [1.74,2.21]){
    rear.cylinder(x*.91,y,-.187,.104,.097,steel,false,Math.PI/2);
    rear.cylinder(x*.91,y,-.238,.063,.017,coal,false,Math.PI/2);
  }
  rear.finish();
  const tag=plate(cloud,'RF / 013',1.46,.41,ice);tag.position.set(0,2.01,-.228);tag.rotation.y=Math.PI;
  const nib=new T.Group();cloud.add(nib);
  const head=kit(nib);
  for(const [z,r,h,col] of [[.07,.095,.14,ice],[.17,.16,.1,coal],[.27,.135,.17,steel],[.43,.089,.31,ice]] as const)
    head.cylinder(0,0,z,r,h,col,col===ice,Math.PI/2);
  head.finish();
  const apply=applicator(cloud,nib);
  // Draw the wire from a moving feed tip, including the small internal spiral.
  function drawWire(shape:T.Shape,r:number){
    const path=new T.CatmullRomCurve3(shape.getSpacedPoints(168).map(v=>new T.Vector3(v.x,v.y,.187)));
    const tube=new T.TubeGeometry(path,240,r,10);
    const wire=new T.Mesh(tube,finish('#00a2e8'));cloud.add(wire);
    return (amount:number)=>{
      tube.setDrawRange(0,Math.floor(240*amount)*60);
      wire.visible=amount>0&&tFill<1;
      if(amount>0)path.getPointAt(amount,nib.position);
    };
  }
  let tFill=0;
  const outline=drawWire(shell,.052),spiral=drawWire(curl,.048);
  return {crest,bolt,cloud,update(t:number){
    ribbons.forEach(bend=>bend(t));
    tFill=ramp(103.56,104.61,t);
    const a=ramp(100.16,102.59,t),b=ramp(102.59,103.66,t);
    outline(a);spiral(b);apply(t);fill(t);
    rim.visible=white.visible=tFill>0;
    tag.visible=backing.visible=tFill===1;
  }};
}
