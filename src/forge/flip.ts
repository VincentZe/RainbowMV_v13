import * as T from 'three';
import { aqua, black, machining, nickel, node, oxide, steel } from '../studio/machining';
import { clutch } from './typeRig';
import { type } from '../spectrum';
import { cos, PI, ramp, silk, sin } from '../sugar/design';

// A pair of leaves per glyph, with a common pin through the waist. Cut the
// atlas between letters so the two halves never pick up their neighbours.
export function flaps(parent:T.Object3D,word:string,at:number,end:number,w:number,h:number,
    ink:string,x=0,z=0,start=at-.155){
  const root=node(parent,x,0,z),sheet=document.createElement('canvas');
  sheet.width=Math.round(w*152);sheet.height=Math.round(h*152);
  const g=sheet.getContext('2d')!,n=word.length;
  const pitch=w/n,sw=sheet.width/n,sh=sheet.height;
  const geo=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(n*8*3),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Float32Array(n*8*3),3).setUsage(T.DynamicDrawUsage);
  const uv:number[]=[],indices:number[]=[];
  for(let i=0;i<n;i++){
    const a=i*sw;
    const gloss=g.createLinearGradient(0,0,0,sh);gloss.addColorStop(0,'#293441');gloss.addColorStop(.5,'#111a24');gloss.addColorStop(1,'#08111c');
    g.fillStyle=gloss;g.fillRect(a,0,sw,sh);
    type(g,word[i],a+sw/2,sh*.5,sw*(word[i]==='I'?.58:.885),sh*.858,ink);
    for(const row of [0,1]){
      const j=i*8+4*row;
      for(const v of [0,1])for(const u of [0,1])uv.push((i+.008+.984*u)/n,(row+.007+.986*v)*.5);
      indices.push(j,j+1,j+2,j+1,j+3,j+2);
    }
    g.fillStyle='#abbccd';g.fillRect(a+.11*sw,0,.78*sw,sh*.008);
    g.fillStyle='#657388';g.fillRect(a+.08*sw,.991*sh,.84*sw,sh*.009);
    for(const u of [.01,.94]){
      g.fillStyle='#040711';g.fillRect(a+sw*u,sh*.459,sw*.05,sh*.082);
      g.fillStyle='#c5d1da';g.fillRect(a+sw*u,sh*.48,sw*.05,sh*.035);
    }
  }
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  geo.setAttribute('position',points);geo.setAttribute('color',colors);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide}));
  mesh.frustumCulled=false;root.add(mesh);
  const pin=machining(root);pin.rod(0,0,-.017,.021,w+.035,steel,'x');pin.finish();
  return (t:number)=>{
    root.visible=t>start&&t<end;if(!root.visible)return;
    for(let i=0;i<n;i++){
      const delay=i/Math.max(1,n-1);
      const age=(t-at)*(t<at?.155/(at-start):1)+.047*(1-delay);
      const close=ramp(end-.125+.049*delay,end-.032+.032*delay,t);
      for(const row of [0,1]){
        const a=age-.016*row;
        const drop=1-ramp(-.108,.004,a)+close;
        const angle=drop*PI*.5+.115*sin(59*Math.max(0,a))*Math.exp(-23*Math.max(0,a));
        const dy=cos(angle),dz=sin(angle),light=.09+.91*Math.max(0,dy);
        for(let v=0;v<2;v++)for(let u=0;u<2;u++){
          const j=i*8+4*row+v*2+u,dist=(row===v?.496:.006)*h;
          points.setXYZ(j,-w*.5+(i+.012+u*.976)*pitch,(row*2-1)*dist*dy,dist*dz+.008);
          colors.setXYZ(j,light,light,light);
        }
      }
    }
    points.needsUpdate=colors.needsUpdate=true;
  };
}

// Address the emitters in local panel space, including the return flaps.
// Each texel is one physical lamp. Fade the grid into its mean intensity
// once a projected lamp approaches a pixel on the fast tracking shots.
const dotVertex=`
  varying vec2 panel;
  void main(){
    panel=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const dotFragment=`
  uniform sampler2D letters;
  uniform vec2 resolution;
  uniform float scan,clock,signX;
  varying vec2 panel;
  void main(){
    vec2 p=panel*resolution, cell=floor(p), uvCell=(cell+.5)/resolution;
    vec4 tex=texture2D(letters,uvCell);
    float d=length(fract(p)-.5);
    float dx=max(fwidth(p.x),fwidth(p.y));
    float aa=clamp(dx*.53,.022,.28);
    float bulb=1.-smoothstep(.407-aa,.425+aa,d);
    float bloom=exp(-5.2*d*d);
    float filterWeight=smoothstep(.23,.58,dx);
    float lens=mix(bulb*.89+bloom*.41,.69,filterWeight);
    float edge=scan-(.5+signX*(uvCell.x-.5));
    float lit=smoothstep(-.025,.045,edge)*smoothstep(.235,.69,tex.a);
    float row=.962+.038*cos(.86*cell.y+clock*24.);
    float flash=.48*exp(-abs(edge)*19.);
    vec3 glass=vec3(.002,.004,.009)+vec3(.012,.019,.028)*mix(bulb,.53,filterWeight);
    glass+=vec3(.012,.016,.018)*smoothstep(.48,.98,panel.y);
    vec3 c=glass+tex.rgb*(lens*1.48+flash)*lit*row;
    c+=vec3(.22,.45,.56)*flash*(lens+.04);
    if(!gl_FrontFacing)c=vec3(.029,.042,.069)*(.64+.36*cos(panel.y*25.13));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

// Seven columns by eleven rows. Two-column strokes and explicit counters
// keep even HORRORS legible on the 63-lamp jaw. The screen never resamples
// the print font, and the gap between letters is always two unlit columns.
const alphabet:Record<string,string>={
  A:'1c 3e 77 63 63 7f 7f 63 63 63 63', B:'7e 7f 63 63 7e 7e 63 63 63 7f 7e',
  C:'3e 7f 63 60 60 60 60 60 63 7f 3e', E:'7f 7f 60 60 7c 7c 60 60 60 7f 7f',
  F:'7f 7f 60 60 7c 7c 60 60 60 60 60', G:'3e 7f 63 60 60 6f 6f 63 63 7f 3e',
  H:'63 63 63 63 7f 7f 63 63 63 63 63', I:'7f 7f 1c 1c 1c 1c 1c 1c 1c 7f 7f',
  L:'60 60 60 60 60 60 60 60 60 7f 7f', M:'63 77 77 7f 6b 6b 63 63 63 63 63',
  N:'63 63 73 73 7b 6b 6f 67 67 63 63', O:'3e 7f 63 63 63 63 63 63 63 7f 3e',
  R:'7e 7f 63 63 63 7f 7e 6c 66 63 63', S:'3e 7f 63 60 78 3e 0f 03 63 7f 3e',
  T:'7f 7f 1c 1c 1c 1c 1c 1c 1c 1c 1c', U:'63 63 63 63 63 63 63 63 63 7f 3e',
  W:'63 63 63 63 63 6b 6b 7f 77 77 63', Y:'63 63 63 36 36 1c 1c 1c 1c 1c 1c',
};
function lamps(word:string,ink:string,columns:number,litWidth:number,rows:number){
  const sheet=document.createElement('canvas');sheet.width=columns;sheet.height=rows;
  const g=sheet.getContext('2d')!,n=word.length;
  const width=Math.min(columns-2,Math.round(litWidth)),left=Math.round((columns-width)/2);
  for(let i=0;i<n;i++){
    const start=Math.round((width+2)*i/n),stop=Math.round((width+2)*(i+1)/n)-2;
    const mask=alphabet[word[i]].split(' ').map(hex=>parseInt(hex,16));
    for(let j=start;j<stop;j++){
      const bit=6-Math.floor(7*(j-start+.5)/(stop-start));
      g.fillStyle=word==='RAINBOW'?silk[Math.floor(6*j/width)]:ink;
      for(let y=0;y<11;y++)if(mask[y]&(1<<bit))g.fillRect(left+j,rows/2-11+2*y,1,2);
    }
  }
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;
  map.magFilter=map.minFilter=T.NearestFilter;return map;
}

type Cue=[text:string,at:number,end:number,width:number,ink:string];
export function matrixDisplay(parent:T.Group,width:number,height:number,z:number,cues:Cue[],jaw?:{width:number,side:number,extraHits?:number[]}){
  const root=node(parent,0,0,z),frame=machining(root),rows=28,cols=Math.round(width*rows/height);
  // Swap the lamp map only when every blade faces away from the lens.
  // Short back-to-back words borrow the last tenth of a second to turn.
  const cards=cues.map(([word,at,end,w,color],i)=>({
    map:lamps(word,color,cols,cols*w/width,rows),at,
    open:at-.143,closed:Math.min(end+.068,(cues[i+1]?.[1]??Infinity)-.143),
  }));
  const start=cards[0].open,finish=cards[cards.length-1].closed;
  const engage=jaw&&clutch(parent,jaw.side,jaw.width,[...(jaw.extraHits??[]),...cards.map(c=>c.at)]);
  const uniforms={letters:{value:cards[0].map},resolution:{value:new T.Vector2(cols,rows)},
    clock:{value:0},scan:{value:0},signX:{value:jaw?-jaw.side:1}};
  const shader=new T.ShaderMaterial({uniforms,vertexShader:dotVertex,fragmentShader:dotFragment,side:T.DoubleSide});
  const blades:T.Mesh[]=[];
  for(let j=0;j<4;j++){
    const y=height*(j-1.5)/4,plane=new T.PlaneGeometry(width,height/4-.009),uv=plane.getAttribute('uv');
    for(let i=0;i<uv.count;i++)uv.setY(i,(j+uv.getY(i))/4);
    const blade=new T.Mesh(plane,shader);blade.position.y=y;root.add(blade);blades.push(blade);
    for(const s of [-1,1]){
      const x=s*(width*.5+.046);
      frame.rod(x,y,0,.049,.161,nickel,'x');
      frame.block(x,y,-.064,.112,height*.225,.225,steel);
      frame.rod(x,y,.057,.047,.026,black);
      frame.rod(x,y,.082,.022,.034,j?nickel:aqua,'z',!j);
    }
  }
  frame.block(0,0,-.22,width+.13,height+.028,.044,oxide);
  for(const s of [-1,1])frame.rod(0,s*(height/2+.018),-.067,.036,width+.186,nickel,'x');
  frame.finish();
  return (t:number)=>{
    engage?.(t);
    root.visible=t>start-.099&&t<finish+.073;if(!root.visible)return;
    const drive=ramp(start-.099,start+.018,t)-ramp(finish-.023,finish+.073,t);
    root.position.z=z-.37*(1-drive);
    let i=0;
    while(i+1<cards.length&&t>=cards[i+1].open)i++;
    const {map,at,open,closed}=cards[i];
    uniforms.letters.value=map;uniforms.clock.value=t-at;
    uniforms.scan.value=-.28+1.68*ramp(at-.097,at+.027,t)*(1-ramp(closed-.134,closed-.05,t));
    for(const [j,blade] of blades.entries()){
      const d=.013*(3-j);
      const feed=ramp(open+d,at-.031+d,t),release=ramp(closed-.144+d,closed-.039+d,t);
      const age=Math.max(0,t-at+.031-d);
      blade.rotation.x=PI*(1-feed-release)+.086*sin(54*age)*Math.exp(-19*age)*(1-release);
    }
  };
}
