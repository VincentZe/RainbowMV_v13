// Record scene-space depth, letters and per-frame animation from the same draw as the film.
import * as T from 'three';

const W=1920,H=1080;
const target=new T.WebGLRenderTarget(W,H,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
target.depthTexture=new T.DepthTexture(W,H,T.UnsignedIntType);
const packed=new T.WebGLRenderTarget(W,H,{depthBuffer:false});
const plane=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
const pack=new T.ShaderMaterial({
  uniforms:{z:{value:target.depthTexture},id:{value:target.texture},nf:{value:new T.Vector2()}},
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D z,id;uniform vec2 nf;varying vec2 st;
    void main(){
      float u=texture2D(z,st).r;
      float d=nf.x*nf.y/(nf.y-u*(nf.y-nf.x));
      float i=clamp(floor(d*1000.+.5),0.,65535.);
      gl_FragColor=vec4(floor(i/256.)/255.,mod(i,256.)/255.,texture2D(id,st).a,1.);
    }`
});
plane.add(new T.Mesh(new T.PlaneGeometry(2,2),pack));
const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
const ctx=canvas.getContext('2d'),image=ctx.createImageData(W,H),bytes=new Uint8Array(W*H*4);
function read(gl,rt){
  gl.readRenderTargetPixels(rt,0,0,W,H,bytes);
  for(let y=0;y<H;y++)image.data.set(bytes.subarray(y*4*W,(y+1)*4*W),(H-1-y)*4*W);
  ctx.putImageData(image,0,0);
  return canvas.toDataURL();
}
function camera(cam){
  cam.updateMatrixWorld();
  return {camera:cam.matrixWorld.toArray(),fov:cam.getEffectiveFOV(),near:cam.near,far:cam.far};
}
export const capture={
  begin(id,f){
    this.id=id;this.f=f;this.glyph=null;this.cleanWave=this.hideGlyph=false;
    this.data={meta:{id,f,time:f/30}};
  },
  surface(id,gl,scene,cam){
    if(!this.data||this.data.depth||!(id==='reactor'&&this.id==='vortex'||id==='optics'&&this.id==='lens'))return;
    const {meta}=this.data;
    Object.assign(meta,camera(cam));
    const prev=gl.getRenderTarget(),bg=scene.background,black=gl.getClearColor(new T.Color()),alpha=gl.getClearAlpha();
    const visible=[],colors=new Map();
    let surface,order;
    try{
      scene.background=null;gl.setClearColor(0,0);
      scene.traverseVisible(o=>{
        if(!o.material)return;
        const mats=[].concat(o.material);
        if(!o.isMesh||mats.every(m=>!m.depthWrite||m.transparent)){
          visible.push(o);o.visible=false;return;
        }
        for(const m of mats){
          if(m.uniforms?.dyes){
            const {spin,beat,bore,dip,clock}=m.uniforms;
            Object.assign(meta,{spin:spin.value,beat:beat.value,bore:bore.value,dip:dip.value,
              clock:clock.value,world:o.matrixWorld.toArray()});
            surface=o;order=o.renderOrder;o.renderOrder=100000;
          }else if(!colors.has(m)){colors.set(m,m.colorWrite);m.colorWrite=false;}
        }
      });
      gl.setRenderTarget(target);gl.clear();gl.render(scene,cam);
      pack.uniforms.nf.value.set(cam.near,cam.far);
      gl.setRenderTarget(packed);gl.render(plane,ortho);
      this.data.depth=read(gl,packed);
    }finally{
      for(const [m,write] of colors)m.colorWrite=write;
      if(surface)surface.renderOrder=order;
      for(const o of visible)o.visible=true;
      gl.setRenderTarget(prev);scene.background=bg;gl.setClearColor(black,alpha);
    }
  },
  ink(gl,jet,cam,rail,cast){
    if(this.id!=='factory'||this.hideGlyph||this.data.mask)return;
    const g=this.glyph;
    if(!cast||!g)throw Error('No type projection '+this.f);
    const {x,y,w,h,amount}=cast;
    const {roll,ox,oy,focal,kick,spread}=rail;
    const {meta}=this.data;
    Object.assign(meta,camera(cam),{x,y,w,h,amount,roll,ox,oy,focal,kick,spread,
      // Geometry recorded after the perspective type has been posed.
      grid:Array.from(g.geometry.attributes.position.array),mw:g.matrixWorld.toArray()});
    if(this.f===5281||this.f===5294)this.data.ink=cast.ink.image.toDataURL();
    const prev=gl.getRenderTarget(),black=gl.getClearColor(new T.Color()),alpha=gl.getClearAlpha();
    const old=jet.children.filter(o=>o!==g&&o.visible);
    try{
      for(const o of old)o.visible=false;
      g.material.uniforms.matteMode.value=1;
      gl.setClearColor(0,1);gl.setRenderTarget(target);gl.clear();gl.render(jet,cam);
      this.data.mask=read(gl,target);
    }finally{
      g.material.uniforms.matteMode.value=0;
      for(const o of old)o.visible=true;
      gl.setRenderTarget(prev);gl.setClearColor(black,alpha);
    }
  },
  read(){
    if(!this.data.meta.camera||this.id==='factory'&&!this.data.mask||this.id!=='factory'&&!this.data.depth)throw Error('Missing FX inputs '+this.f);
    return this.data;
  }
};
