import * as T from 'three';
import { land } from '../rhythm';
import { type } from '../spectrum';
import { ramp, silk } from '../sugar/design';
import { deck } from './approach';
import { coal, ice, iron, kit, steel, warm, white } from './works';

type Stamp=[at:number,word:string,x:number,y:number,w:number,h:number,color?:string];

// Split the actual ink at the sliding joint, not at a letter boundary. Both
// crops use the same baseline and UVs and are riveted to their own door leaf.
function print(leaves:T.Group[],lift:boolean,[at,text,x,y,w,h,color=white]:Stamp){
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(164*w);canvas.height=Math.ceil(164*h);
  const c=canvas.getContext('2d')!,cx=canvas.width/2,cy=canvas.height/2;
  type(c,text,cx,cy,cx*1.94,cy*1.86,'#ffffff');
  if(text==='RAINBOW'){
    c.globalCompositeOperation='source-in';
    const dye=c.createLinearGradient(0,0,canvas.width,0);
    silk.forEach((s,i)=>{dye.addColorStop(i/6,s);dye.addColorStop((i+1)/6,s);});
    c.fillStyle=dye;c.fillRect(0,0,canvas.width,canvas.height);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map,alphaTest:.36}),ink=new T.Color(color),flash=new T.Color(white);
  const parts:T.Mesh[]=[];
  leaves.forEach((leaf,i)=>{
    const left=!lift&&i===1?Math.max(0,x-w/2):x-w/2;
    const right=!lift&&i===0?Math.min(0,x+w/2):x+w/2;
    const bottom=lift&&i===1?Math.max(0,y-h/2):y-h/2;
    const top=lift&&i===0?Math.min(0,y+h/2):y+h/2;
    if(right<=left||top<=bottom)return;
    const g=new T.PlaneGeometry(right-left,top-bottom),uv=g.getAttribute('uv');
    for(let j=0;j<uv.count;j++)uv.setXY(j,((uv.getX(j)?right:left)-x)/w+.5,((uv.getY(j)?top:bottom)-y)/h+.5);
    const part=new T.Mesh(g,mat);part.position.set((left+right)/2,(bottom+top)/2,.177);
    leaf.add(part);parts.push(part);
  });
  return (t:number)=>{
    const hit=land(t-at,.099),press=hit*(1-ramp(at,at+.14,t));
    mat.color.copy(ink).lerp(flash,.73*press);
    for(const part of parts){
      part.visible=hit>0;
      // Stretch along the joint so the two halves never lose registration.
      part.scale.set(lift?hit+.04*press:1,lift?1:hit+.10*press,1);
    }
  };
}

// Reprise the turbine dial on the pressure locks. The side-sliding leaves
// instead carry recessed ribs and a pair of travelling contact blocks.
function tooling(k:ReturnType<typeof kit>,s:number,lift:boolean,half:number,accent:string){
  if(lift){
    const r=half-1.64;
    for(let i=0;i<72;i++){
      const a=(i+.5)*Math.PI/72,x=s*Math.cos(a),y=s*Math.sin(a);
      for(const radius of [r,r-.33])k.box(x*radius,y*radius,.134,radius*.044,.032,.012,iron,true,0,0,a+Math.PI/2);
      k.box(x*(r-.15),y*(r-.15),.139,i%6?.14:.28,.038,.014,i%6?iron:steel,true,0,0,a);
    }
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const y=s*(half-1.59-i*.205);
      k.box(side*(3.38+i*.11),y,.14,1.76-i*.22,.11,.024,iron,true);
      k.box(side*4.19,y,.15,.16,.06,.022,i?steel:accent,true);
    }
  }else{
    for(const b of [-1,1]){
      for(let j=0;j<6;j++){
        const y=b*(half-1.51-.17*j);
        k.box(s*2.48,y,.141,3.98-j*.26,.069,.021,iron,true);
      }
      k.box(s*3.92,b*(half-1.95),.137,.126,1.15,.019,steel,true,0,0,-s*b*.63);
    }
    for(let j=-9;j<=9;j++){
      k.box(s*2.55,j*.24,.132,3.88,.019,.008,'#1a2b35',true);
      k.box(s*4.29,j*.24,.148,j%3?.12:.21,.031,.02,steel,true);
    }
  }
}

// Local aperture is ten units across. The same tool fits both the wide
// wireframe loading bay and the narrower, square cassette rail inside.
function gate(parent:T.Scene,z:number,release:number,lift:boolean,accent:string,stamps:Stamp[],height=10){
  const root=new T.Group();parent.add(root);root.position.set(0,deck+5.55,z);
  const frame=kit(root),half=height/2;
  for(const s of [-1,1]){
    frame.box(s*5.17,0,0,.52,11.15,.85,iron,true);
    frame.box(s*4.94,0,.43,.091,10.94,.09,accent,true);
    frame.box(0,s*(half+.14),0,10,.3,.63,steel,true);
    frame.box(0,s*(half+.115),.34,4.6,.082,.11,white,true);
    for(let j=-2;j<=2;j++)frame.box(s*5.13,j*.49,.52,.24,.18,.14,white,true,0,0,-s*.55);
    if(z>0&&z<25){
      // The last pair hangs from the reload bridge, clear of the colour pipes.
      frame.box(s*5.23,5.84,-.19,.66,5.4,.75,iron);
      frame.box(s*5.23,5.84,.21,.13,5.4,.11,warm,true);
      frame.box(s*5.26,-5.07,0,1.15,.96,2,steel);
      frame.box(s*5.26,-4.66,0,1.22,.17,2.1,warm,true);
      for(const b of [-1,1])frame.box(s*5.2,b*2.67,0,.38,4.55,.6,iron,false,0,0,s*b*.98);
    }
  }
  frame.finish();
  const leaves=[-1,1].map(s=>{
    const leaf=new T.Group(),k=kit(leaf);root.add(leaf);
    const x=lift?0:s*2.5,y=lift?s*half/2:0,w=lift?10:5,h=lift?half:height;
    k.box(x,y,-.11,w,h,.41,iron,true);
    k.box(x,y,.095,w-.13,h-.13,.062,coal,true);
    tooling(k,s,lift,half,accent);
    for(const side of [-1,1]){
      k.box(x+side*(w/2-.16),y,.132,.044,h-.28,.06,steel,true);
      k.box(x,y+side*(h/2-.16),.132,w-.28,.044,.06,steel,true);
      for(const b of [-1,1]){
        k.box(x+side*(w/2-.42),y+b*(h/2-.4),.157,.18,.18,.12,steel,true,0,0,.785);
        k.box(x+side*(w/2-.42),y+b*(h/2-.4),.22,.06,.06,.05,white,true);
      }
    }
    // Wear strips, paired catches and painted chevrons stay off the text bed.
    for(const b of [-1,1]){
      const a=lift?b:s;
      if(!lift||b===s){
        const row=b*(half-.72);
        k.box(x,row,.145,w-1,.48,.09,iron,true);
        for(let j=0;j<(lift?20:8);j++){
          const u=x+(j-(lift?9.5:3.5))*.42;
          k.box(u,row,.198,.189,.364,.04,j%4===0?white:accent,true,0,0,(u>0?1:-1)*.48);
        }
        k.box(x,row-b*.44,.16,w-.7,.048,.05,steel,true);
      }
      const u=a*4.69,v=lift?s*half*.42:b*half*.45;
      k.box(u,v,.16,.17,half*.56,.22,steel,true);
      k.box(u,v,.28,.065,half*.42,.045,accent,true);
    }
    if(lift)k.box(0,s*.041,.14,9.9,.032,.05,accent,true);
    else k.box(s*.041,0,.14,.032,height-.1,.05,accent,true);
    k.finish();return leaf;
  });
  const text=stamps.map(stamp=>print(leaves,lift,stamp));
  function update(t:number){
    root.visible=t>85.9&&t<release+1.3;
    if(!root.visible)return;
    const unlock=ramp(release-.08,release,t),open=ramp(release,release+.31,t);
    leaves.forEach((leaf,i)=>{
      const travel=(i?1:-1)*(.018*unlock+(lift?half:5)*open);
      leaf.position.set(lift?0:travel,lift?travel:0,-.16*unlock);
    });
    text.forEach(draw=>draw(t));
  }
  return {root,update};
}

// The automatic transcript overlaps ANSWER/IS and FACILITY/IN. These hits
// follow the isolated vocal, in song seconds.
export function warehouseGate(world:T.Scene){
  const lock=gate(world,-219,87.105,true,warm,[
    [86.596,'THE',0,2.41,2.65,1.25,ice],[86.78,'ANSWER',0,.14,8.17,2.62],[87.029,'IS',0,-2.36,1.63,1.53,warm],
  ]);
  lock.root.scale.set(41.9,24.6,25);lock.root.position.y=-423;
  return lock.update;
}

export function lyricGates(world:T.Scene){
  const locks=[
    gate(world,82,87.795,false,ice,[
      [87.203,'IN',-.84,1.8,1.34,1.24,ice],[87.409,'A',.78,1.8,1.07,1.24,ice],
      [87.618,'SIMPLE',0,-.43,8.35,2.54],
    ]),
    gate(world,71.5,88.574,true,warm,[[87.982,'FACILITY',0,0,8.72,2.58]]),
    gate(world,53.12,89.633,false,ice,[
      [88.89,'IN',-1.38,1.96,1.44,1.41],[89.058,'THE',1.03,1.96,2.39,1.41],
      [89.312,'RAINBOW',0,-.52,8.9,2.76],
    ]),
    gate(world,35.45,90.8,true,warm,[[89.933,'FACTORY',0,0,8.81,2.94,warm]]),
    gate(world,26.85,91.54,false,ice,[[91.205,'WHERE',0,0,8.43,2.43]],7.8),
    gate(world,18.1,92.534,true,warm,[
      [91.754,'ALL',-1.99,1.27,2.98,1.8],[92.018,'YOUR',1.72,1.27,3.44,1.8],
      [92.245,'FEARS',0,-1.39,7.34,2.35,warm],
    ],8.4),
    gate(world,9.64,93.685,false,warm,[
      [92.68,'AND',0,2.13,2.36,1.07,ice],[92.872,'HORRORS',0,.35,8.24,2.15,warm],
      [93.42,'COME',-1.72,-1.81,3.16,1.44],[93.626,'TRUE',1.72,-1.81,3.16,1.44],
    ],8.2),
  ];
  return (t:number)=>locks.forEach(lock=>lock.update(t));
}
