import * as T from 'three';
import { machining, node, black, oxide, steel, nickel, copper, aqua } from '../machining';
import { PI, cos, sin, tau, ramp, silk } from '../sugar/design';
import { lerp } from '../util';
import { across, pitch, last, intensity, waferHit } from './path';

// Stage reversal times are drum transients. The fast fill section makes
// shorter strokes, then the whole chuck leaves the column for inspection.
const turns=[waferHit,194.594,195.358,196.126,196.906,197.469,197.86,198.255,198.621,199.006,199.409,199.792,200.153,200.738,201.508];
export const exitX=-12.8;
function traverse(t:number){
  const i=turns.findIndex(at=>at>t);
  if(i===0)return {x:0,row:0,power:1};
  if(i<0)return {x:0,row:turns.length-1,power:1};
  const a=turns[i-1],b=turns[i],u=ramp(a,b,t),sign=i%2?1:-1;
  const reach=(j:number)=>j===0||j===turns.length-1?0:j<6||j>=12?2.91:1.82;
  return {x:sign*lerp(-reach(i-1),reach(i),u),row:i-1+ramp(.81,1,u),power:.26+.74*sin(u*PI)};
}

// At the overhead mark a world unit subtends 144 pixels. Each of the
// six exposed arcs continues directly into a group of strings in the coda.
function resist(chuck:T.Group){
  const step=-across(last-1,1,new T.Vector3()).x*pitch;
  const uniforms={clock:{value:0},row:{value:0},power:{value:0},head:{value:new T.Vector2()},
    spacing:{value:step},inks:{value:silk.map(c=>new T.Color(c))},develop:{value:0}};
  const mat=new T.ShaderMaterial({uniforms,
    vertexShader:`varying vec2 xy;varying vec3 eye;
      void main(){xy=position.xy;vec4 p=modelViewMatrix*vec4(position,1.);eye=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 xy;varying vec3 eye;uniform float clock,row,power,develop;uniform vec2 head;
      uniform float spacing;uniform vec3 inks[6];
      float line(float x,float w){float aa=max(.002,fwidth(x)*.6);return 1.-smoothstep(w-aa,w+aa,abs(x));}
      void main(){
        vec2 p=xy,uv=p*144.,cell=p*vec2(1.6,2.18),id=floor(cell),q=abs(fract(cell)-.5);
        float n=fract(sin(dot(id,vec2(17.71,23.93)))*431.457);
        float edge=max(q.x,q.y),mirror=dot(eye,normalize(vec3(.37,.81,.45)));
        vec3 base=vec3(.021,.026,.061)+.12*pow(abs(mirror),8.);
        vec3 tint=.53+.47*cos(vec3(-.8,.9,2.6)+p.x*.62+p.y*.32+mirror*6.+n*.35);
        float dies=line(edge-.469,.012)+.34*line(edge-.409,.009)+.18*line(edge-.27,.013);
        float wires=.34*line(fract(q.x*18.)-.5,.084)*step(.29,q.y)+.36*line(fract(q.y*14.)-.5,.092)*step(.34,q.x);
        float scan=(p.y+3.05)*2.18;
        float dir=mod(floor(row),2.)*2.-1.;
        float trail=smoothstep(-.32,.17,(head.x-p.x)*dir);
        float exposed=smoothstep(-.49,.49,floor(row)-scan+trail)*smoothstep(193.79,193.93,clock);
        vec3 col=base+tint*(.079+exposed*.24+n*.049)*(dies+wires+.43);
        col+=vec3(.18,.12,.36)*line(abs(p.y-head.y),.18)*power*exp(-abs(p.x-head.x)*.59);
        for(int i=0;i<6;i++){
          vec2 q=p-head-vec2((2.5-float(i))*spacing,0.);
          col+=inks[i]*power*(.78*exp(-dot(q,q)*38.)+.041*exp(-dot(q,q)*1.8));
        }
        vec2 arc=uv+vec2(0.,217.);float radius=length(arc),lane=(462.-radius)/62.;
        float phase=atan(arc.y,arc.x)/3.14159;
        if(lane>=0.&&lane<6.&&arc.y>=0.){
          float band=floor(lane);vec3 ink=inks[int(band)];
          float amount=smoothstep(-.05,.07,develop-band-1.+phase);
          float trace=line(fract(lane*6.)-.5,.071);
          col+=ink*(.12+.73*exposed)*trace;
          col=mix(col,ink+vec3(.78)*exp(-abs(develop-band-1.+phase)*21.),amount);
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`});
  chuck.add(new T.Mesh(new T.CircleGeometry(4.61,144),mat));
  return (t:number,x:number,y:number,row:number,power:number)=>{
    uniforms.clock.value=t; uniforms.head.value.set(-x,-y);uniforms.row.value=row;
    uniforms.power.value=power*ramp(waferHit-.02,waferHit,t)*intensity(t);
    uniforms.develop.value=0;
    const hits=[201.508,202.081,202.468,203.047,203.611,204.214,204.86];
    for(let j=0;j<6;j++)uniforms.develop.value+=ramp(hits[j]-.05,hits[j+1],t);
    uniforms.develop.value+=.1*ramp(204.84,205.08,t);
  };
}

export function stage(world:T.Scene){
  // Mirror the guide rails and travel in the chuck's local coordinates.
  const deck=node(world,0,-6,0);deck.rotation.x=-PI/2;deck.scale.x=-1;
  const bed=machining(deck),truck=node(deck),k=machining(truck),chuck=node(truck),d=machining(chuck);
  bed.block(1,0,-2.13,42,25,1.45,oxide);
  for(let j=-12;j<=12;j++){
    bed.block(4,j*.814,-1.36,34,.788,.16,j%3?steel:oxide);
    for(let i=-2;i<=3;i++)bed.bolt(5.04*i,j*.814,-1.243,.083);
  }
  for(const s of [-1,1]){
    bed.block(5.52,s*4.02,-1.12,29,1.39,.41,black);
    bed.rod(5.52,s*4.02,-.982,.236,29,nickel,'x');
    bed.block(5.52,s*4.58,-.922,29,.101,.099,aqua,0,true);
    for(let i=0;i<93;i++)bed.block(i*.31-8.89,4.99*s,-1.11,.16,.584,.31,i%6?steel:copper);
    k.block(s*4.71,0,-.616,1.17,14.32,.76,nickel);
    k.block(s*4.71,0,-.186,.786,14.05,.171,black);
    k.rod(s*4.71,0,-.136,.159,13.95,steel,'y');
    for(let j=0;j<29;j++)k.bolt(s*5.19,j*.481-6.7,-.22,.068);
    k.block(s*5.76,0,-.68,.877,9.12,1.16,oxide);
    for(let i=0;i<14;i++){
      k.block(s*5.77,i*.56-3.65,-.079,.808,.491,.21,steel);
      k.block(s*5.77,i*.56-3.65,.037,.411,.167,.041,i%3?black:aqua,0,true);
    }
    for(const b of [-1,1]){
      d.block(s*4.636,b*2.83,-.097,1.13,1.2,.618,steel);
      d.block(s*4.636,b*2.83,.218,.942,.865,.112,oxide);
      for(const v of [-1,1])d.bolt(s*4.636+v*.337,b*2.83,.302,.093);
      d.block(s*4.636,b*2.83,.287,.26,.69,.054,copper);
    }
  }
  d.block(0,0,-.67,9.15,9.81,.736,black);
  d.rod(0,0,-.272,4.82,.47,steel);
  d.ring(-.026,4.879,4.616,.145,nickel);d.ring(.016,4.674,4.626,.07,aqua,true);
  for(let j=0;j<96;j++){
    const a=tau*j/96;
    if(j%3)d.block(4.76*cos(a),4.76*sin(a),.05,.125,.031,.021,oxide,a);
    else d.bolt(4.76*cos(a),4.76*sin(a),.055,.067);
  }
  bed.finish();k.finish();d.finish();
  const print=resist(chuck);
  return (t:number)=>{
    const {x,row,power}=traverse(t),exit=ramp(201.69,203.25,t);
    truck.position.x=x-exitX*exit;
    chuck.position.y=(3.05-row*.457)*ramp(193.84,194.19,t)*(1-exit);
    print(t,x,chuck.position.y,row,power);
    return {x,power};
  };
}
