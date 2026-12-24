import * as T from 'three';
import type { Ctx } from '../draw';
import { H, W } from '../util';
import { ramp } from '../sugar/design';
import launch from './launch.json';

export const convergence=new T.Vector3(0,-16.62,0);

// Each pair snaps on at a transient. The last open hat releases the
// three staggered fronts together, just ahead of the main kick.
export function tankPulse(i:number,t:number){
  const age=t-launch.pairs[i%3];
  const gain=ramp(-.036,.043,age);
  const stagger=.38*ramp(-.036,.135,age)+.18*ramp(.08,.76,age);
  const reach=T.MathUtils.lerp(stagger,1,ramp(launch.rush,launch.strike-.017,t));
  const pulse=Math.exp(-((age*17)**2));
  return {gain,reach,pulse};
}

// One exposure over the complete plate. Project the actual hub so the
// separation, zoom and streaks stay locked to the converging beams.
export function launchImpact(){
  const image=new T.Texture();
  image.generateMipmaps=false;image.minFilter=image.magFilter=T.LinearFilter;
  const uniforms={film:{value:image},focus:{value:new T.Vector2()},age:{value:0}};
  const pass=new T.Scene(),eye=new T.Camera(),point=new T.Vector3();
  const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;
    uniform sampler2D film;
    uniform vec2 focus;
    uniform float age;
    float hash(float x){return fract(sin(x*73.38+10.)*13376.478);}
    // Only a hot white filament flanked by saturated air can refract its
    // surroundings. Leave the luminous core and the broad spectrum intact.
    vec3 hotAir(vec2 uv,vec2 px,vec3 base,float radius){
      float fade=smoothstep(-.98,-.72,age)*(1.-smoothstep(.72,1.05,age));
      float gate=fade*smoothstep(70.,150.,radius)*(1.-smoothstep(.38,.78,max(base.r,max(base.g,base.b))));
      if(gate<=0.)return base;
      float heat=0.;
      for(int j=0;j<12;j++){
        float a=float(j)*2.399963;
        vec2 stepUV=vec2(cos(a),sin(a))/px;
        vec2 q=uv+stepUV*(6.+1.35*float(j));
        vec3 core=texture2D(film,q).rgb;
        vec3 rim=texture2D(film,q-stepUV*4.).rgb;
        float white=smoothstep(.63,.93,min(core.r,min(core.g,core.b)));
        float tint=max(rim.r,max(rim.g,rim.b))-min(rim.r,min(rim.g,rim.b));
        heat+=white*smoothstep(.15,.47,tint);
      }
      vec2 p=uv*px;
      vec2 wave=sin(p.yx*vec2(.21,.14)+age*vec2(34.,-42.)+1.4*cos(p*.11+age*18.));
      return texture2D(film,uv+wave/px*(gate*1.65*smoothstep(0.,1.85,heat))).rgb;
    }
    void main(){
      vec2 px=vec2(1920.,1080.);
      float t=max(age,0.);
      float brace=smoothstep(-.185,-.025,age)*(1.-smoothstep(-.025,.01,age));
      float hit=smoothstep(-.021,.005,age)*exp(-t*13.)*(1.-smoothstep(.18,.29,t));
      float angle=.027*hit*cos(t*73.);
      vec2 offset=hit*vec2(31.*sin(72.*t+.4),-58.*cos(66.*t));
      vec2 d=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*(v*px-focus-offset);
      d/=1.+.042*brace+.164*hit;
      float radius=length(d);
      vec2 dir=d/max(radius,1.);
      vec2 uv=(focus+d)/px;
      vec3 col=texture2D(film,uv).rgb;
      if(age<-.016 || age>=.084){
        col=hotAir(uv,px,col,radius);
        vec3 trail=vec3(0.);
        for(int i=1;i<=5;i++)trail+=texture2D(film,uv-d/px*(float(i)*hit*.026)).rgb;
        col=mix(col,trail*.2,.52*hit);
        col*=1.-brace*.42*smoothstep(30.,480.,radius);
        gl_FragColor=vec4(col,1.);return;
      }
      // Three 30 fps exposures: red separation, white strike, black key.
      float spoke=atan(dir.y,dir.x+.00001);
      float split=hash(floor(spoke*117.));
      float slash=step(.952,split)*smoothstep(95.,510.,radius);
      vec3 echo=texture2D(film,uv-dir*(7.+hit*39.)/px).rgb;
      float luma=dot(col,vec3(.28,.53,.19));
      float hot=step(.73,max(col.r,max(col.g,col.b)));
      float solid=step(.79,luma);
      float ghost=step(.62,dot(echo,vec3(.28,.53,.19)));
      vec3 ink=vec3(.014,.006,.023),red=vec3(1.,.013,.049),paper=vec3(1.,.975,.92);
      vec3 print=mix(ink,red,max(ghost,hot));
      if(age<.01)print=mix(red,ink,max(step(.33,luma),ghost));
      else if(age<.046)print=mix(mix(ink,paper,step(.27,luma)),red,hot);
      print=mix(print,paper,max(max(solid,slash),1.-smoothstep(20.,44.,radius)));
      gl_FragColor=vec4(print,1.);
    }`});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  quad.frustumCulled=false;pass.add(quad);
  return (c:Ctx,gl:T.WebGLRenderer,cam:T.PerspectiveCamera,t:number)=>{
    const dt=t-launch.strike;
    if(dt<=-.98||dt>=1.05)return;
    point.copy(convergence).project(cam);
    uniforms.focus.value.set((1+point.x)*W/2,(1+point.y)*H/2);
    uniforms.age.value=dt;
    image.image=c.canvas;image.needsUpdate=true;
    gl.render(pass,eye);
    c.drawImage(gl.domElement,0,0);
  };
}
