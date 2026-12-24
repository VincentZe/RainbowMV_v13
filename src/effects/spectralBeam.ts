// The hardware pass supplies the actual distance to the first solid along
// the view ray. It also lets us rack focus without softening the spectrum.
export const depth=`
  uniform sampler2D hardwareDepth;
  uniform vec2 size,clip;
  float eyeDepth(vec2 uv){
    float d=texture2D(hardwareDepth,uv).r;
    return clip.x*clip.y/mix(clip.y,clip.x,d);
  }`;
export const volume=`${depth}
  varying vec3 world;
  uniform float clock,hit,power;
  vec3 ray;
  float wall(){
    ray=normalize(world-cameraPosition);
    return eyeDepth(gl_FragCoord.xy/size)/max(.001,-(mat3(viewMatrix)*ray).z);
  }`;
export const vertexShader=`varying vec3 world;
  void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;

// Analytic chords through six circular cross sections. The box is only
// a bound for the fragment shader. Both ends clip to real mirror planes,
// even looking along a ray, through the gate or past the moving reticle.
export const beamShader=`${volume}
  uniform vec3 origin,axis,side,normalAxis,dye[6];
  uniform vec2 cut;
  uniform float reach,span,spacing,travel,heat,curve;
  void trim(inout vec2 range,float offset,float rate){
    if(abs(rate)<.00001){if(offset<0.)range.y=-1.;return;}
    float t=-offset/rate;
    if(rate>0.)range.x=max(range.x,t);else range.y=min(range.y,t);
  }
  void main(){
    vec2 windowT=vec2(0.,wall());
    vec3 rel=cameraPosition-origin;
    vec3 p=vec3(dot(rel,side),dot(rel,normalAxis),dot(rel,axis));
    vec3 d=vec3(dot(ray,side),dot(ray,normalAxis),dot(ray,axis));
    float endSlope=mix(cut.x,cut.y,reach);
    trim(windowT,p.z-cut.x*p.x,d.z-cut.x*d.x);
    trim(windowT,reach*span+endSlope*p.x-p.z,endSlope*d.x-d.z);
    float pitch=spacing;
    #ifdef RF_INLET
      // One shared throat. The six colours fan out together, then travel
      // parallel. Clip the advancing front by the same two bevel planes.
      float shoulder=RF_INLET*3.*spacing;
      float throat=.055*3.*spacing, slope=.945/RF_INLET;
      for(int j=0;j<2;j++){
        float signX=j==0?1.:-1.;
        trim(windowT,throat+slope*p.z+signX*p.x,slope*d.z+signX*d.x);
        trim(windowT,throat+slope*(reach*span-p.z)+signX*p.x,signX*d.x-slope*d.z);
      }
      if(windowT.x>=windowT.y)discard;
      // Evaluate the colour spacing on the centre plane of the ribbon.
      float sampleT=abs(d.y)>.0001?clamp(-p.y/d.y,windowT.x,windowT.y):windowT.x;
      float z=p.z+sampleT*d.z;
      pitch*=mix(.055,1.,clamp(min(z,reach*span-z)/shoulder,0.,1.));
    #endif
    if(windowT.x>=windowT.y)discard;
    // A travelling front is convex. Clip the same view ray to the tangent
    // planes of the parabola, then flatten it against the entrance glass.
    if(curve>0.){
      for(int j=-6;j<=6;j++){
        float y=float(j)*.5*spacing;
        float slope=endSlope-2.*curve*y;
        trim(windowT,reach*span+curve*y*y+slope*p.x-p.z,slope*d.x-d.z);
      }
      if(windowT.x>=windowT.y)discard;
    }
    float inv=inversesqrt(max(dot(d.xy,d.xy),.0000001));
    vec2 tangent=d.xy*inv,perp=vec2(-tangent.y,tangent.x);
    float r=pitch*.507,alpha=0.;vec3 sum=vec3(0.);
    for(int j=0;j<6;j++){
      float id=float(j);
      vec2 q=p.xy-vec2((2.5-id)*pitch,0.);
      float line=dot(q,perp)/r;
      float c=-dot(q,tangent)*inv;
      float closest=clamp(c,windowT.x,windowT.y);
      float nearest=length(q+closest*d.xy)/r;
      if(nearest>3.3)continue;
      float halfChord=r*inv*sqrt(max(0.,1.-line*line));
      float thickness=max(0.,min(windowT.y,c+halfChord)-max(windowT.x,c-halfChord))/r;
      float core=1.-exp(-1.36*thickness);
      float glow=exp(-nearest*nearest*.48)*min(1.,(windowT.y-windowT.x)/r);
      float s=p.z+closest*d.z;
      float dist=travel+s-mix(cut.x,cut.y,s/span)*((2.5-id)*spacing);
      float phase=dist*.18-clock*7.55;
      float wave=pow(.5+.5*cos(phase*6.28318),10.);
      float edge=exp(-abs(line-.68)*16.)+.47*exp(-abs(line+.89)*23.);
      float hair=pow(.5+.5*cos(36.*line+id),6.)*pow(fract(phase+floor(line*7.)*.37),3.);
      float x=p.x+closest*d.x;
      float tip=smoothstep(0.,min(2.,.037*span),span*(1.-reach))*exp(-abs(reach*span+(endSlope-curve*x)*x-s)*6.);
      float grain=pow(max(0.,1.-abs(line)),.46);
      float runner=pow(.5+.5*cos(6.28318*(dist*.31-clock*11.1+id*.19)),16.);
      vec3 col=mix(dye[j],vec3(1.,.96,.87),heat);
      vec3 white=vec3(.03*hit+.26*wave*grain+.19*edge+.56*hair+.56*runner*edge);
      sum+=core*(col*(.73+.24*grain)+white)+glow*(col*.11+vec3(1.,.87,.8)*tip*.53);
      alpha+=core;
    }
    gl_FragColor=vec4(sum*power,min(1.,alpha)*min(1.,power)*.89);
  }`;
