import * as T from 'three';
import type { rhythm } from '../rhythm';
import { PI, tau, cos, sin, mod, ramp, silk } from '../sugar/design';
import { deck } from './approach';
import { releases } from './hatch';
import { tankAxis, tankHeight, tankRadius, mouthRadius } from './layout';
import { ceramic, coal, ice, iron, kit, steel, warm, white } from './works';

// Looking back up, the underside of the machine and the overhead work
// light describe the same aperture, in two different scales.
function iris(world:T.Scene,y:number,size:number,ceiling=false){
  const pivot=new T.Group(),rotor=new T.Group();world.add(pivot);pivot.add(rotor);
  pivot.position.y=y;pivot.scale.setScalar(size);
  const k=kit(pivot),v=kit(rotor),lamp=ceiling?white:ice;
  k.cylinder(0,0,0,6.79,.34,iron);k.cylinder(0,-.23,0,5.79,.31,coal);
  k.cylinder(0,-.4,0,4.54,.14,lamp,true);k.cylinder(0,-.52,0,4.37,.14,iron);
  k.cylinder(0,-.64,0,3.89,.17,coal);k.cylinder(0,-.77,0,2.6,.16,lamp,true);
  k.cylinder(0,-.87,0,2.36,.18,steel);k.cylinder(0,-1,0,1.95,.17,white,true);
  if(!ceiling){
    k.cylinder(0,-1.08,0,1.88,.12,coal);
    k.cylinder(0,-1.19,0,1.62,.13,'#ffad25',true);
    k.cylinder(0,-1.26,0,1.28,.14,iron);
    k.cylinder(0,-1.37,0,.91,.12,ceramic);k.cylinder(0,-1.45,0,.73,.09,white,true);
    for(let i=0;i<6;i++)k.radial(i*PI/3,1.38,-1.36,.115,.13,1.12,steel);
  }
  for(let j=0;j<72;j++){
    const a=tau*j/72;
    k.radial(a,6.29,-.2,.48,.27,.77,j%6?steel:ceramic);
    k.radial(a,6.3,-.36,.18,.06,j%6?.14:.62,j%6?coal:warm,true);
    k.radial(a,5.44,-.46,.35,.17,.32,j%3?lamp:iron,j%3!==0);
    v.radial(a,3.19,-.81,.17,.36,j%6?.91:1.44,j%6?steel:ceramic);
    if(j%6<4)v.radial(a,4.98,-.59,.45,.31,.38,j%6===0?white:ceiling?warm:silk[Math.floor(j/12)],true);
    if(j%3===0)v.radial(a,3.33,-1,.08,.07,.85,lamp,true);
  }
  k.finish();v.finish();return rotor;
}

// Depth-tested light spill, anchored to each emitter. The narrow horizontal
// streak is camera-facing while the bright core stays behind the metalwork.
function flares(world:T.Scene){
  const geo=new T.PlaneGeometry(),vertexShader=`varying vec2 p;uniform float size;
    void main(){p=position.xy*2.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
      c.xy+=position.xy*size;c.z+=.04;gl_Position=projectionMatrix*c;}`;
  const fragmentShader=`varying vec2 p;uniform vec3 tint;uniform float level;
    void main(){float r=length(p);float haze=pow(max(0.,1.-r),3.);
      float spike=exp(-abs(p.y)*98.-abs(p.x)*4.5)*(1.-smoothstep(.7,1.,abs(p.x)));
      gl_FragColor=vec4(tint*(haze*.83+spike)+vec3(.65)*exp(-r*16.),level);}`;
  return (color:string,size:number,x:number,y:number,z:number)=>{
    const uniforms={tint:{value:new T.Color(color).convertLinearToSRGB()},level:{value:0},size:{value:size}};
    const m=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    world.add(m);m.frustumCulled=false;m.position.set(x,y,z);
    return (power:number,radius?:number)=>{
      m.visible=power>.001;uniforms.level.value=power;
      if(radius!==undefined)m.position.set(x*radius,y,z*radius);
    };
  };
}

function shafts(world:T.Scene){
  const u={time:{value:0},level:{value:0}};
  const mat=new T.ShaderMaterial({uniforms:u,transparent:true,side:T.DoubleSide,depthWrite:false,
    blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float time,level;
      void main(){float a=v.x*6.2831853;float t=v.y;
        float strand=sin(35.*a+time*1.7)*.5+sin(57.*a-time*.7)*.3+sin(119.*a+time)*.2;
        float p=pow(max(0.,cos(6.*a-time)),7.);
        vec3 light=mix(vec3(.04,.92,.63),vec3(1.,.25,.065),.5+.5*sin(3.*a-time));
        gl_FragColor=vec4(light,level*(.28+.62*p+.29*strand)*pow(1.-t,3.6));}`});
  const mesh=new T.Mesh(new T.CylinderGeometry(mouthRadius+2.67,mouthRadius-.27,13,160,1,true),mat);
  mesh.position.y=deck+6.36;world.add(mesh);
  return (time:number,power:number)=>{
    mesh.visible=power>0;u.time.value=time;u.level.value=power;
  };
}

// Narrow slots first, then the light reaches the gallery. The last two
// stations have lost their colour by the time the roof lights go out.
function spill(world:T.Scene){
  const slots=releases.map((at,i)=>{
    const angle=tankAxis(i),tint=i<4?silk[i]:'#acbbc0';
    const blade=new T.Mesh(new T.BoxGeometry(.085,.018,8.98),
      new T.MeshBasicMaterial({color:tint,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    blade.rotation.y=angle;blade.position.set(5.08*sin(angle),deck-.008,5.08*cos(angle));
    world.add(blade);return {at,blade};
  });
  const lamps=[0,1,2,3].map(i=>{
    const lamp=new T.PointLight(silk[i],0,36,1.16);world.add(lamp);return lamp;
  });
  return (t:number,open:number,flash:number)=>{
    slots.forEach(({at,blade},i)=>{
      const start=Math.min(at,releases[(i+1)%6]);
      const power=ramp(134.68,134.848,t)*(1-ramp(start,start+.156,t));
      blade.visible=power>0;blade.material.opacity=power;
    });
    lamps.forEach((lamp,i)=>{
      const a=i*PI/2-.68-(t-137)*1.58;
      lamp.position.set(9.65*sin(a),10.31+2.5*flash,9.65*cos(a));
      lamp.intensity=14*open+53*flash;
    });
  };
}

export function reactorLights(world:T.Scene){
  const base=iris(world,-12.86,1),roof=iris(world,36.45,1.61,true);
  const flare=flares(world),beams=shafts(world),glow=spill(world);
  const heart=flare(ice,14,0,-14.41,0),sky=flare(white,36,0,34.29,0),
    mouth=flare('#ffb668',23,0,deck+.38,0),bed=flare(warm,9,0,-2.66,0);
  const spokes=silk.map((colour,i)=>{
    const a=tankAxis(i),marker=tankRadius+3.51,r=mouthRadius-.6;
    return {tank:flare(colour,10,marker*sin(a),tankHeight-2.32,marker*cos(a)),
      runner:flare(colour,6.8,sin(a),tankHeight-2.72,cos(a)),
      seal:flare(colour,9,r*sin(a),deck+.41,r*cos(a))};
  });
  const bounce=new T.PointLight(0x55edff,100,25),fill=new T.DirectionalLight(0xe0edff,0);
  fill.position.set(3,-13,5);world.add(bounce,fill);
  return (t:number,r:ReturnType<typeof rhythm>)=>{
    const low=ramp(129.42,130.19,t)*(1-ramp(133.89,134.14,t));
    const open=ramp(135.3,137.15,t)*(1-ramp(140.31,142.14,t));
    const flash=ramp(137.035,137.15,t)*(1-ramp(137.15,137.68,t));
    glow(t,open,flash);
    const impact=Math.exp(-(((t-132.345)*6.8)**2));
    base.rotation.y=t*.75+r.drive*.082;roof.rotation.y=-t*.32-r.drive*.04;
    sky((.31+.28*r.snare)*ramp(133.72,134.02,t)*(1-ramp(134.3,134.63,t)));
    heart(low*(.19+.08*r.kick+.39*impact));
    fill.intensity=low*(1.48+.19*r.kick);
    const underground=t>=129.42&&t<134.14;
    bounce.position.y=underground?-16.6:8.9;
    bounce.intensity=underground?low*(39+37*impact+20*r.kick):
      (1-ramp(129.1,129.42,t)+ramp(134.14,134.46,t))*(12+13*r.kick)*(1-.92*ramp(134.44,134.85,t));
    mouth(open*(.09+.12*r.kick+.1*r.snare)+.56*flash);
    beams(t,.61*open*(.63+.38*r.kick+.32*r.snare)+.76*flash);
    bed(.26*ramp(142.36,143.09,t)*(1-ramp(144,145.2,t))*(.42+r.kick));
    spokes.forEach(({tank,runner,seal},i)=>{
      const phase=mod((t-132.345)/.769,1);
      tank(low*(.49+.42*r.kick+.19*cos(phase*tau)));
      runner(low*.81*sin(PI*phase),tankRadius+3.51-13.3*phase);
      const age=t-releases[i];
      seal(.32*open+.49*ramp(134.69,134.848,t)*(1-ramp(.11,.38,age))+.5*Math.exp(-((age*16)**2)));
    });
  };
}
