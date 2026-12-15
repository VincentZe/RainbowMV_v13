import * as T from 'three';
import type {rhythm} from '../rhythm';
import {ramp} from '../sugar/design';
import {lerp,clamp} from '../util';
import {type Rail,type Lip,vertex} from './ribbon';
import {vocal} from './vocal';
import {rimLight,type Projection} from './runoff';
import {finalFlash} from './impact';

// Rasterise only the flat ink once. Leave room for the outline; the mesh
// extends beyond this texture so peeled sections can clear the last letter.
function impression(label:string){
  const image=document.createElement('canvas');image.width=label.length*216+40;image.height=354;
  const c=image.getContext('2d')!;c.lineJoin='round';c.font='200px Impact, "Arial Black", sans-serif';
  const chars=[...label],metrics=chars.map(ch=>c.measureText(ch));
  const widths=metrics.map((m,i)=>{
    return (m.actualBoundingBoxLeft+m.actualBoundingBoxRight)*(.86+.32*i/Math.max(1,chars.length-1));
  });
  const gap=20,k=(image.width-40-gap*(chars.length-1))/widths.reduce((a,b)=>a+b,0);
  for(const stroke of [13,0]){
    let x=20;
    chars.forEach((ch,i)=>{
      const w=widths[i]*k,m=metrics[i];
      c.save();c.translate(x,20);c.scale(w/(m.actualBoundingBoxLeft+m.actualBoundingBoxRight),314/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent));
      if(stroke){c.lineWidth=stroke;c.strokeText(ch,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)}
      else{c.fillStyle='white';c.fillText(ch,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)}
      c.restore();x+=w+gap;
    });
  }
  const map=new T.CanvasTexture(image);map.flipY=false;map.premultiplyAlpha=true;map.minFilter=T.LinearFilter;map.generateMipmaps=false;
  return map;
}

// The teeth are sections of the glyph's UVs pulled downstream at constant
// height above the rail. No screen axes, even when the entire rig banks.
function inkMaterial(){
  return new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{ink:{value:null as T.CanvasTexture|null},size:{value:new T.Vector2()},pad:{value:new T.Vector2()},
      washMix:{value:0},lamp:{value:new T.Vector2()},spread:{value:1},phase:{value:0},force:{value:0},opacity:{value:0},trail:{value:0},lip:{value:0}},
    vertexShader:`varying vec2 st;
      void main(){st=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;uniform sampler2D ink;uniform vec2 size,pad;
      uniform float phase,force,opacity,trail,lip,washMix;
      float hash(float n){return fract(sin(n*37.79+72.13)*4727.851);}
      float notch(float q,float seed){
        float i=floor(q)+seed,f=fract(q),k=hash(i),h=.23+.51*hash(i+15.);
        return min(f/h,(1.-f)/(1.-h))*(k*k*1.74-.32)*(.8+.28*sin(phase*(.6+k)+i));
      }
      vec4 sampleInk(vec2 p){return texture2D(ink,pad+p*(1.-2.*pad));}
      ${rimLight}
      void main(){
        float y=(lip<0.?1.-st.y:st.y)*size.y;
        float heat=exp(-abs(y)*.022),tip=smoothstep(.86,1.04,st.x);
        float teeth=notch(y/16.8,7.)*32.+notch(y/6.8,3.)*22.+notch(y/2.7,53.)*12.;
        float shear=(teeth+notch(y/27.,93.)*61.)*heat*smoothstep(-.15,.4,st.x)+(teeth+notch(y/9.,21.)*39.)*tip*(.92-.83*smoothstep(.5,1.04,abs(y)/size.y));
        vec2 uv=st-vec2(force*shear/size.x,0.);
        vec4 face=sampleInk(uv);
        vec3 warm=mix(vec3(1.,.98,.92),vec3(1.,.78,.56),.72*heat);
        vec3 cold=mix(vec3(.98,.98,1.),vec3(.54,.91,1.),.77*heat);
        vec3 color=mix(vec3(.035,.03,.12),lip<0.?warm:cold,face.r);
        float a=face.a;
        if(a<.99&&washMix<1.){
          vec2 depth=vec2(trail*(.33+.67*clamp(st.x,0.,1.)),lip*trail*.14)/size;
          for(int i=1;i<=14;i++){
            float q=float(i)/14.;
            if(sampleInk(uv+depth*q).a>.45){
              vec3 tint=q<.23?vec3(1.,.30,.10):q<.44?vec3(.83,.08,.31):
                q<.62?vec3(.41,.12,.44):q<.82?vec3(.21,.16,.6):vec3(.04,.03,.13);
              if(lip>0.)tint=tint.bgr;
              color=mix(tint,color,a);a=1.;break;
            }
          }
        }
        if(washMix>0.){
          vec4 fan=wash(uv);
          float alpha=mix(a,fan.a,washMix);
          color=mix(color*a,fan.rgb*fan.a,washMix)/max(alpha,.0001);
          a=alpha;
        }
        gl_FragColor=vec4(color,a*opacity);
      }`});
}

const nx=100,ny=8;
function banner(group:T.Group,index:number){
  const g=new T.PlaneGeometry(1,1,nx,ny),p=g.getAttribute('position') as T.BufferAttribute;
  p.setUsage(T.DynamicDrawUsage);
  const uv=g.getAttribute('uv');
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)uv.setXY(j*(nx+1)+i,1.5*i/nx-.24,1.18-j/ny*1.36);
  const m=inkMaterial(),mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=4+index;group.add(mesh);
  return {mesh,p,u:m.uniforms};
}
export type Contact={lip:Lip,left:number,right:number,height:number,heat:number,seed:number,age:number};

export type Impressions={contacts:Contact[],cast?:Projection};

export function pressure(group:T.Group){
  const slots:ReturnType<typeof banner>[]=[];
  const plates=new Map<string,T.CanvasTexture>(),contacts:Contact[]=[];
  return (r:Rail,beat:ReturnType<typeof rhythm>):Impressions=>{
    const {t,side,clear}=r,second=t>=181.1,notes=vocal[second?3:2];
    let count=0;contacts.length=0;
    let cast:Projection|undefined;
    const impact=.64*beat.kick+.36*beat.snare;
    const engaged=ramp(177.68,177.93,t);
    const hit=(i:number,d=.12)=>ramp(notes[i]-.007,notes[i]+d,t);
    function word(i:number,label:string,lip:Lip,x0:number,x1:number,h:number,off:number,lift=0){
      const age=t-notes[i],enter=hit(i,.105);
      const exit=off===finalFlash?ramp(off+.023,off+.079,t):ramp(off-.135,off+.035,t);
      if(!enter||exit===1)return;
      const {mesh,p,u}=slots[count]??=banner(group,count);
      count++;mesh.visible=true;
      let plate=plates.get(label);if(!plate){plate=impression(label);plates.set(label,plate)}
      const width=x1-x0,small=h<127,tail=Math.exp(-Math.max(age,0)*6.8);
      const push=.86*tail+.58*impact,alpha=enter*(1-exit),wake=1-enter;
      const drag=(side*70+19)*Math.tanh(age-.42)+impact*14+exit**3*482;
      const lagStart=enter*(1-ramp(.09,.22,age));
      const left=x0+drag-wake**2*185-26*lagStart,right=x1+drag-wake**2*width*.52;
      const wash=i===3&&!second?r.wash:0;
      u.washMix.value=wash;
      u.ink.value=plate;u.size.value.set(width,h);u.pad.value.set(20/plate.image.width,20/354);
      u.opacity.value=alpha;u.lip.value=lip;u.phase.value=(t-175)*16;
      u.trail.value=Math.min(113,width*.105)*(1+.8*push+1.7*exit);
      u.force.value=(lerp(.04,Math.min(1,h/248),ramp(122,178,h)))*(.1+.9*engaged)*(.88+.79*push+2*exit);
      function column(q:number){
        const s=lerp(left,right,q);
        const front=clamp(q),lag=1-ramp(-.014,.102,age-.041*front);
        const flick=Math.sin((age-.043*front)*31)*tail;
        const twist=r.twist(s),curved=r.edge(s,lip);
        const rise=1+.11*flick+.033*impact-.65*lag-.28*exit;
        const hinge=lag*(.42+.28*Math.sin(twist))*(front-.5);
        const k=r.scale(s),bank=.084+.133*ramp(405,1136,s)+.12*side;
        const lean=lerp(.12-.11*wash,bank,engaged)+lag*(.62+.24*Math.cos(twist))+.41*exit;
        const anchor=lerp(494+lip*35+32*(1-.94*wash)*Math.sin(.0037*s+t*3.6),curved,engaged);
        const base=lift*(1-.79*lag)+10+hinge*h+exit**3*(small?34:83)+lagStart*(1-front)*12;
        const thickness=lerp(1,k,engaged)*(1-.097*clear-.045*r.bank);
        return {s,base,lean,thickness,anchor,rise,lag,z:r.depth(s)*(1+.36*lag)};
      }
      if(wash>0){
        const mid=column(.5),top=mid.anchor+mid.base*mid.thickness;
        const w=right-left,height=h*mid.rise*mid.thickness;
        cast={ink:plate,x:left,y:top,w,h:height,amount:wash*alpha};
        u.lamp.value.set((r.ox-left)/w,(r.oy-top)/height);
        u.spread.value=r.spread*height/w;
      }
      for(let a=0;a<=nx;a++){
        const {s,base,lean,thickness,anchor,rise,lag,z}=column(1.5*a/nx-.24);
        for(let j=0;j<=ny;j++){
          const v=j/ny*1.36-.18,alt=base+(lip<0?1-v:v)*h*rise;
          const x=s+alt*thickness*lean,y=anchor+lip*alt*thickness;
          vertex(p,j*(nx+1)+a,x,y,z*(1+.12*lag*v),r.focal);
        }
      }
      p.needsUpdate=true;
      if(!small&&engaged>0)contacts.push({lip,left,right,age,height:h,heat:clamp(engaged*alpha*(.87+.44*push)*ramp(120,179,h)),seed:i});
    }
    // Clear the upper row a frame before the large type unfurls. The
    // incoming words still use their original vocal onsets.
    const liftRow=(i:number)=>ramp(notes[i]-.038,notes[i]+.084,t);
    const name=liftRow(2),the=hit(1),reply=notes[second?9:10],big=liftRow(7);
    const end=second?finalFlash:180.79;
    const top=second?210:205;
    word(0,'IN',-1,lerp(713,412,the),lerp(1138,554,the),lerp(255,92,the),notes[4],name*(top+26));
    word(1,'THE',-1,594,849,92,notes[4],name*(top+26));
    word(2,'RAINBOW',-1,second?296:402,second?1545:1459,top,notes[4]);
    word(3,'FACTORY',1,second?406:451,second?1639:1501,252,notes[4]);
    const answer=hit(5,.166),size=lerp(246,214,clear),row=(size+37)*big;
    word(4,'WHERE',-1,lerp(510,398,answer),lerp(1395,749,answer),lerp(225,119,answer)-24*big,reply,row);
    word(5,second?'NOT':'ALL',-1,790,second?1051:972,119-24*big,reply,row);
    word(6,second?'A':'YOUR',-1,second?1085:1011,second?1187:1322,119-24*big,reply,row);
    word(7,second?'SINGLE':'FEARS',-1,421,second?1517:1579,size,reply);
    if(second)word(8,'SOUL',1,549,1511,294,reply);
    else{
      word(8,'AND',1,347,683,181,reply);
      word(9,'HORRORS',1,725,1624,181,reply);
    }
    word(second?9:10,second?'GETS':'COME',-1,413,1330,274,end);
    word(second?10:11,second?'THROUGH':'TRUE',1,second?286:659,second?1658:1564,second?283:236,end);
    for(;count<slots.length;count++)slots[count].mesh.visible=false;
    return {contacts,cast};
  };
}
