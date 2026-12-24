import * as T from 'three';
import { machining, node, black, oxide, steel, nickel, copper, aqua } from '../studio/machining';
import { PI, cos, sin, tau, ramp } from '../sugar/design';
import { lerp } from '../util';
import { intensity, waferHit } from './path';
import { silicon, exitX } from './silicon';

// Stage reversal times are drum transients. The fast fill section makes
// shorter strokes, then the whole chuck leaves the column for inspection.
const turns=[waferHit,194.594,195.358,196.126,196.906,197.469,197.86,198.255,198.621,199.006,199.409,199.792,200.153,200.738,201.508];
function traverse(t:number){
  const i=turns.findIndex(at=>at>t);
  if(i===0)return {x:0,row:0,power:1};
  if(i<0)return {x:0,row:turns.length-1,power:1};
  const a=turns[i-1],b=turns[i],u=ramp(a,b,t),sign=i%2?1:-1;
  const reach=(j:number)=>j===0||j===turns.length-1?0:j<6||j>=12?2.91:1.82;
  return {x:sign*lerp(-reach(i-1),reach(i),u),row:i-1+ramp(.81,1,u),power:.26+.74*sin(u*PI)};
}

function resist(chuck:T.Group){
  const mat=silicon(true),u=mat.uniforms;
  chuck.add(new T.Mesh(new T.CircleGeometry(4.61,144),mat));
  return (t:number,row:number,power:number)=>{
    u.clock.value=t;u.row.value=row;
    u.power.value=(.76+.31*power)*ramp(waferHit-.02,waferHit,t)*intensity(t);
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
    const expose=Math.max(...[197.663,198.062,198.621,199.215,199.985,200.738,201.508]
      .map(at=>Math.exp(-Math.abs(t-at)*20)));
    const detent=(at:number)=>ramp(at-.085,at,t)-ramp(at,at+.16,t);
    truck.position.x=x-exitX*exit+.118*detent(202.274)-.093*detent(203.811);
    chuck.position.y=(3.05-row*.457)*ramp(193.84,194.19,t)*(1-exit);
    print(t,row,power+1.72*expose);
    return {x,power};
  };
}
