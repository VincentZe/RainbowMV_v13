import * as T from 'three';
import { W, H } from '../util';
import { ramp } from './design';

// Keep the contact plane crisp, let the gallery fall out of focus and
// spread only practical highlights. The arc cores are inked afterwards.
export function towerLens(gl:T.WebGLRenderer,world:T.Scene){
  const target=new T.WebGLRenderTarget(W,H,{depthTexture:new T.DepthTexture(W,H),samples:4,
    colorSpace:T.SRGBColorSpace,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const uniforms={plate:{value:target.texture},depth:{value:target.depthTexture},clip:{value:new T.Vector2()},
    focus:{value:0},aperture:{value:0},glare:{value:0},texel:{value:new T.Vector2(1/W,1/H)}};
  const screen=new T.Scene();
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform sampler2D plate,depth;uniform vec2 clip,texel;
      uniform float focus,aperture,glare;varying vec2 v;
      vec3 spread(float level){
        vec2 d=texel*exp2(level)*.51;
        vec3 c=.25*(textureLod(plate,v+d,level).rgb+textureLod(plate,v-d,level).rgb+
          textureLod(plate,v+vec2(d.x,-d.y),level).rgb+textureLod(plate,v+vec2(-d.x,d.y),level).rgb);
        return c*smoothstep(.072,.66,max(c.r,max(c.g,c.b)));
      }
      void main(){
        float z=clip.x*clip.y/mix(clip.y,clip.x,texture2D(depth,v).r);
        float coc=clamp((abs(z-focus)/max(z,1.)-.187)*aperture,0.,8.);
        float lod=log2(max(1.,.83*coc));
        vec3 col=textureLod(plate,v,lod).rgb;
        if(coc>.55){
          vec2 d=vec2(coc*.79,0.);
          for(int i=0;i<6;i++){
            d=mat2(.5,.866025,-.866025,.5)*d;
            col+=textureLod(plate,v+texel*d,lod).rgb;
          }
          col/=7.;
        }
        // Soft falloff into the service void beyond the press.
        float rear=smoothstep(focus*1.18,focus*1.99,z);
        col*=1.-.32*rear-.35*smoothstep(.29,.67,length(v-.5));
        vec3 halo=spread(2.6)*.16+spread(4.4)*.39+spread(6.1)*.84;
        col+=halo*glare*(1.-.85*smoothstep(.28,.96,max(col.r,max(col.g,col.b))));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`}));
  quad.frustumCulled=false;screen.add(quad);
  return (cam:T.PerspectiveCamera,t:number,focus:number)=>{
    const near=ramp(48.97,49.64,t)*(1-ramp(55.18,55.79,t));
    uniforms.clip.value.set(cam.near,cam.far);uniforms.focus.value=focus-3.34*ramp(56.61,57.38,t)*(1-ramp(57.38,57.8,t));
    uniforms.aperture.value=5.6+6*near;
    uniforms.glare.value=.46+.21*near+.28*ramp(55.21,55.58,t)*(1-ramp(56.2,57,t));
    const output=gl.getRenderTarget();
    gl.setRenderTarget(target);gl.render(world,cam);
    gl.setRenderTarget(output);gl.render(screen,cam);
  };
}
