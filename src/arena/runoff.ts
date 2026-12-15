import type { CanvasTexture } from 'three';

// Both receivers use the same lamp in the unbanked camera plane. The glyph
// mask travels with the type, while the cast light stays on the six ribbons.
export type Projection={ink:CanvasTexture,x:number,y:number,w:number,h:number,amount:number};
const rays=`
  vec3 spectrum(float x){
    const vec3 dye[6]=vec3[6](vec3(1.,.066,.19),vec3(1.,.36,.065),vec3(1.,.84,.12),
      vec3(.041,1.,.71),vec3(.09,.53,1.),vec3(.62,.21,1.));
    float h=clamp(x*6.-.5,0.,4.999);
    return mix(dye[int(h)],dye[int(h)+1],smoothstep(.23,.77,fract(h)));
  }
  vec3 ripples(float k,float phase){
    float t=phase*.0625;
    float a=k*87.+.36*sin(k*17.+t*8.);
    float ripple=.5+.5*sin(a+sin(a*.44-t*5.)+1.3*cos(a*.87+t*3.2));
    float stream=.5+.5*cos(k*348.+2.*sin(k*107.+t*9.)+sin(k*58.-t*6.));
    float ray=pow(stream,5.)*(.34+.66*ripple);
    return vec3(ripple,ray,pow(.5+.5*sin(phase*1.56+48.*k+1.7*sin(88.*k-phase*.5)),8.));
  }`;

export const runoff=`${rays}
  uniform sampler2D ink;
  uniform vec2 pad,source;
  uniform vec4 rect;
  uniform float phase,exposure;
  vec3 projectLight(vec2 pixel,float lane){
    vec2 p=(pixel-rect.xy)/rect.zw,lamp=(source-rect.xy)/rect.zw;
    float k=(p.x-lamp.x)/max(.01,p.y-lamp.y);
    vec3 col=spectrum(lane),r=ripples(k,phase);
    float ripple=r.x,ray=r.y,flare=r.z;
    // Integrate occlusion from the cap to the foot. A narrow slit between
    // two letters remains bright long after it has left the actual plate.
    float shadow=0.,mist=0.,exitLight=0.,top=clamp(p.y,0.,1.);
    for(int i=0;i<32;i++){
      float v=(float(i)+.5)*top/32.;
      vec2 q=vec2(lamp.x+k*(v-lamp.y),v);
      float cover=texture2D(ink,pad+q*(1.-2.*pad)).r;
      shadow+=cover;
      mist+=cover*(1.-v);
      exitLight+=(1.-cover)*smoothstep(.59,.94,v);
    }
    float shade=exp(-.108*shadow*top)+.115*exitLight;
    float y=max(0.,p.y),lum=exp(-.151*y);
    float flicker=pow(.5+.5*cos(y*5.-phase*3.+k*48.),3.);
    float back=shade*(.48+.67*ripple+.51*ray+.36*flicker)+.23*exp(-mist*.049);
    vec3 light=mix(col,vec3(1.),.18+.24*ray)*back*lum*(1.+.6*kick);
    // Small glints travel down the same rays as the broad shafts.
    float id=floor(294.*k),n=rand(id);
    float line=1.-smoothstep(.025,.22,abs(fract(294.*k)-.5));
    float tail=pow(fract(y*.29-phase*(.134+n*.16)+rand(id+2.)),9.);
    light+=mix(col,vec3(1.),.69)*line*tail*shade*(.4+2.*n);
    float glow=exp(-abs(p.y)*26.)*(.2+.85*flare+.45*ray);
    return vec3(.011,.009,.034)+light+col*glow;
  }`;

export const rimLight=`${rays}
  uniform vec2 lamp;
  uniform float spread;
  vec4 wash(vec2 p){
    float k=(p.x-lamp.x)/max(.01,p.y-lamp.y);
    vec3 col=spectrum(.5+.5*k/spread),r=ripples(k,phase);
    float ripple=r.x,ray=r.y,flare=r.z,y=max(0.,p.y);
    vec2 px=1.68/size;
    float body=sampleInk(p).r;
    float edge=min(min(sampleInk(p+vec2(px.x,0.)*2.).r,sampleInk(p-vec2(px.x,0.)*2.).r),
                   min(sampleInk(p+vec2(0.,px.y)*2.).r,sampleInk(p-vec2(0.,px.y)*2.).r));
    float skin=exp(-6.3*y)*(.4+ripple*.46+ray*1.3+flare*.8);
    float rim=1.-smoothstep(0.,1.,edge);
    vec3 face=vec3(.012,.012,.043)+col*(.048+skin*.77);
    face+=vec3(1.,.97,.87)*(.32*skin+rim*(.93+.41*flare));
    return vec4(face,body);
  }`;
