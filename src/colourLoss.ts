import * as T from 'three';
import type { Ctx } from './draw';
import { flightRenderer, diamond } from './starFlight';
import { rhythm } from './rhythm';
import { spline } from './spectrum';
import { lerp, smooth, W } from './util';
import { ramp } from './sugar/design';
import { guide } from './arena/iris';
import { redArc } from './arena/camera';
import { pickFace, pickSpin } from './arena/pick';
import { strikes, release } from './arena/reprise';

// Indexed by ink station, red through violet. The colour proof, the world and
// the moving type all lose the same ink, even across an edit or a direct seek.
// The missing violet plate is local to the printing sequence. The full
// spectrum returns when the camera passes through the print into the plant.
const pressLoss=114.643, returnStart=122.12, returnEnd=122.9;
const on = [168.35, 169.59, 171.06, 172.306, 173.476, 174.819];
export function pigment(i:number,t:number) {
  const loss=strikes[5-i].at;
  const press=i===5?smooth((t-pressLoss)/1.32+.5)*(1-ramp(returnStart,returnEnd,t)):0;
  return (1-press)*(1-smooth((t-loss-.04)/.29))+smooth((t-on[i])/.95+.24);
}

function makeGrade(canvas:HTMLCanvasElement) {
  const gl=flightRenderer(),scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const image=new T.CanvasTexture(canvas);
  image.generateMipmaps=false;image.minFilter=T.NearestFilter;image.magFilter=T.NearestFilter;
  const dye=new Float32Array(6);
  // Work directly in the compositor's display RGB. Soft hue boundaries keep
  // specular edges and gradients intact as each family drains to its own luma.
  const mat=new T.ShaderMaterial({
    uniforms:{image:{value:image},dye:{value:dye}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform sampler2D image; uniform float dye[6]; varying vec2 v;
    void main(){
      vec3 rgb=texture2D(image,v).rgb;
      float hi=max(max(rgb.r,rgb.g),rgb.b), lo=min(min(rgb.r,rgb.g),rgb.b), diff=max(.0001,hi-lo);
      float h=hi==rgb.r?(rgb.g-rgb.b)/diff:(hi==rgb.g?2.+(rgb.b-rgb.r)/diff:4.+(rgb.r-rgb.g)/diff);
      h=mod(h*60.+360.,360.);
      float ink=mix(dye[0],dye[1],smoothstep(8.,17.,h));
      ink=mix(ink,dye[2],smoothstep(31.,41.,h));
      ink=mix(ink,dye[3],smoothstep(64.,95.,h));
      ink=mix(ink,dye[4],smoothstep(175.,192.,h));
      ink=mix(ink,dye[5],smoothstep(225.,249.,h));
      ink=mix(ink,dye[0],smoothstep(294.,329.,h));
      float luma=dot(rgb,vec3(.268,.629,.103));
      gl_FragColor=vec4(mix(vec3(luma),rgb,ink),1.);
    }`,
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
  return (c:Ctx,t:number)=>{
    for(let i=0;i<6;i++)dye[i]=pigment(i,t);
    image.image=c.canvas;image.needsUpdate=true;
    gl.render(scene,cam);c.drawImage(gl.domElement,0,0);
  };
}

// The drums strike the same point of a taut string. The QRS silhouette is
// the deformation at maximum excursion. It relaxes and rings about zero,
// while a softer transverse wave leaves the impact in both directions.
const pulses=[
  [160.002,235],[160.403,273],
  // Snare pickup, three ratchets of the counter, then a diminishing answer.
  [160.769,115],[160.978,182],[161.172,215],[161.367,257],
  [161.539,151],[161.748,137],[161.944,99],
];
const trace=[[-.224,0],[-.183,-.029],[-.154,-.139],[-.125,-.037],[-.086,0],
  [-.049,0],[-.027,.174],[0,-1],[.023,.439],[.048,-.014],[.064,0],
  [.098,-.043],[.141,-.226],[.162,-.20],[.204,-.047],[.244,0]];
function strikeShape(d:number){
  const i=trace.findIndex(([x])=>x>=d);
  if(i<=0)return 0;
  const [x,y]=trace[i-1],[z,w]=trace[i];
  return lerp(y,w,(d-x)/(z-x));
}
export function cardiogram(q:number,t:number){
  const x=q-.5,d=Math.abs(x);
  let delta=0;
  for(const [beat,height] of pulses){
    const age=t-beat;
    if(age<-.05||age>.47)continue;
    const dt=Math.max(0,age-.018);
    const spring=ramp(-.05,0,age)*(1-ramp(.24,.36,dt))*Math.exp(-11*dt)
      *(Math.cos(29*dt)+.38*Math.sin(29*dt));
    const lag=age-d*.55;
    const wave=lag<=0?0:Math.sin(42*lag)*Math.exp(-15*lag)*(1-ramp(.12,.19,lag));
    delta+=height*(strikeShape(x/(1+dt*1.88))*spring+.19*wave*Math.sin(Math.PI*q));
  }
  return delta;
}

// The star comes to rest over the counter, then rides the drum fill.
function redThread(c:Ctx,t:number) {
  const r=rhythm(t),{kick,voice,snare,drive}=r;
  const follow=t>160.43?guide(t,r):null;
  const a=t-release,draw=smooth(a/.49),reel=ramp(168.43,168.71,t);
  const chorus=smooth((t-161.36)/.47),monitor=ramp(159.31,159.78,t)*(1-ramp(161.984,162.21,t));
  const arc=a<1.12?redArc(t,kick):null;
  const pull=smooth((a-.32)/.8);
  const centre=540+210*(1-ramp(160.63,161.17,t))+chorus*455;
  const head=lerp((.16*a+.027*drive)%1,.5,ramp(159.22,159.82,t)*(1-ramp(162.014,162.45,t)));
  const shock=Math.abs(cardiogram(.5,t))/273;
  const point=(u:number):[number,number]=>{
    const q=.5+(u-.5)*draw,d=q-head;
    const pulse=Math.exp(-d*d*80)*Math.sin(41*d)*(38+64*voice+48*kick)*(1-.56*chorus);
    const oscillation=(10+11*snare+135*(1-smooth(a/2.28)))*Math.sin(q*13-4.4*a-.29*drive);
    const x=960+(q-.5)*(W+50);
    const y=centre+(pulse+oscillation)*(1-monitor);
    if(arc){
      const [px,py]=arc(q);
      return [lerp(px,x,pull),lerp(py,y,pull)];
    }
    const [px,py]=follow?follow(q,[x,y]):[x,y];
    // Bend the projected line so the rising cylinder carries the pulse
    // without stretching or attenuating it as the free end locks on.
    return [px,py+cardiogram(.5+(px-960)/(W+50),t)];
  };
  c.save();c.globalAlpha=1-reel;c.lineCap='round';
  const n=monitor>0?500:190;
  if(monitor>0){
    c.globalAlpha=monitor;spline(c,point,'#17030acf',12.5+kick*2,n);c.globalAlpha=1-reel;
  }
  spline(c,point,'#ff193539',13+kick*6+monitor*13,n);spline(c,point,'#ff183b',4.6+kick*2.4+monitor*2.5,n);
  const [x,y]=point(head),fade=ramp(159.16,159.66,t);
  if(fade<1){
    const flash=Math.exp(-14*a);
    c.globalAlpha=1-fade;pickFace(c,x,y,pickSpin(t),lerp(71,22,smooth(a/1.05))+44*flash,'#ff183b',flash);
  }
  c.globalAlpha=fade*(1-reel);
  if(monitor>0){
    c.globalAlpha=fade*monitor;
    const radius=64+108*shock;
    const glow=c.createRadialGradient(x,y,0,x,y,radius);
    glow.addColorStop(0,'#fffad9');glow.addColorStop(.18,'#ff163dbf');glow.addColorStop(1,'#ff163d00');
    c.fillStyle=glow;c.fillRect(x-radius,y-radius,2*radius,2*radius);c.globalAlpha=fade;
  }
  diamond(c,x,y,19+12*snare+monitor*29*shock,a*.82,'#ff183b');
  if(monitor>0)diamond(c,x,y,(13+22*shock)*monitor,a*.82,'#fff8df');
  c.restore();
}

let grade:ReturnType<typeof makeGrade> | undefined;
export function gradePrint(c:Ctx,t:number) {
  if(t<pressLoss-.66||(t>=returnEnd&&t<strikes[0].at)||t>on[5]+.76)return;
  (grade??=makeGrade(c.canvas))(c,t);
  if(t>=release&&t<168.71)redThread(c,t);
}
