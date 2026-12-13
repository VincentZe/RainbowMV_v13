import * as T from 'three';
import type { Ctx } from './draw';
import { flightRenderer, diamond } from './starFlight';
import { rhythm } from './rhythm';
import { LINES } from './data';
import { spline } from './spectrum';
import { smooth, W } from './util';

// Indexed by ink station, red through violet. The colour proof, the world and
// the moving type all lose the same ink, even across an edit or a direct seek.
const off = [158.482, 156.949, 155.788, 140.034, 133.882, 114.643];
const on = [186.538, 189.22, 192.283, 195.358, 197.663, 199.985];
export function pigment(i:number,t:number) {
  const duration=i<3?.38:1.32;
  return 1-smooth((t-off[i])/duration+.5)+smooth((t-on[i])/.95+.24);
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

// The unprinted thread sits outside the ink pass. It pulls through the cap
// lines on the vocal and is reeled back into the first rosette in the coda.
function redThread(c:Ctx,t:number) {
  const {kick,voice,snare,drive}=rhythm(t);
  const a=t-158.482,draw=smooth(a/.72), reel=smooth((t-186.44)/.94);
  const chorus=smooth((t-161.36)/.47)*(1-smooth((t-185.86)/.59));
  const line=LINES[t<167.741?16:t<174.01?17:t<180.069?18:19];
  const cue=(word:number)=>smooth((t-line.words[word].start+.11)/.22);
  // Catch the gap between RAINBOW and FACTORY, then pull the split between
  // WHERE and its answer. Only the moving transition crosses the lettering.
  const split=cue(3)-cue(4), answer=cue(7)-cue(line.words.length-2);
  const centre=540+chorus*(455-394*split-711*answer);
  const head=(.16*a+.027*drive)%1;
  const point=(u:number):[number,number]=>{
    const q=u*draw, d=q-head;
    const pulse=Math.exp(-d*d*80)*Math.sin(41*d)*(38+64*voice+48*kick)*(1-.56*chorus)*(1-.72*(split+answer));
    const oscillation=(10+11*snare+135*(1-smooth(a/2.28)))*Math.sin(q*13-4.4*a-.29*drive);
    const turn=q*Math.PI*2+1.7*a;
    return [960+(q-.5)*(W+50)*(1-reel)+Math.cos(turn)*310*reel,
      centre+(pulse+oscillation)*(1-reel)+Math.sin(turn)*310*reel];
  };
  c.save();c.globalAlpha=1-reel;
  spline(c,point,'#ff193539',13+kick*6,190);spline(c,point,'#ff183b',4.6+kick*2.4,190);
  diamond(c,...point(draw<1?1:head),19+12*snare,a*.82,'#ff183b');c.restore();
}

let grade:ReturnType<typeof makeGrade> | undefined;
export function gradePrint(c:Ctx,t:number) {
  if(t<off[5]-.66||t>on[5]+.76)return;
  (grade??=makeGrade(c.canvas))(c,t);
  if(t>off[0]&&t<187.38)redThread(c,t);
}
