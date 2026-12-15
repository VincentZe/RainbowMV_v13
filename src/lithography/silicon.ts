import * as T from 'three';
import { hash2 } from '../util';
import { silk } from '../sugar/design';
import { across, last, pitch, slit, spans } from './path';

// One die is the unit of the packaging shot. The saw streets line up with
// the pitch of the moving exposure stage, including the centre die.
export const exitX=-12.8;
export const dieWidth=.625, aspect=.457/dieWidth, handover=205.732;
let reticle:T.CanvasTexture;
function layout(){
  if(reticle)return reticle;
  // R: exposed metal, G: grating orientation, B: top-level bus / contacts.
  // Use a mipmapped mask so the thousands of lines turn into anisotropic
  // glints at grazing angles, without aliasing between rows at a distance.
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1120;
  const c=canvas.getContext('2d')!;
  function rect(x:number,y:number,w:number,h:number,color:string){c.fillStyle=color;c.fillRect(x,y,w,h);}
  rect(0,0,1536,1120,'#ad80a2');rect(10,10,1516,1100,'#050900');
  for(let k=0;k<4;k++){
    c.strokeStyle=k%2?'#ee9a7a':'#532338';c.lineWidth=2;
    const x=21+4*k;c.strokeRect(x,x,1536-2*x,1120-2*x);
  }
  function bank(x:number,y:number,w:number,h:number,id:number,vertical:boolean){
    c.save();c.translate(x,y);
    if(vertical){c.translate(w,0);c.rotate(Math.PI/2);[w,h]=[h,w];}
    const active=hash2(id,3)>.24;
    const g=vertical?38:188,level=Math.floor(51+hash2(id,6)*101);
    rect(0,0,w,h,`rgb(${level},${g},8)`);
    for(let j=1;j<h-1;j+=4){
      const margin=Math.floor(hash2(id,Math.floor(j/16))*4)*3;
      rect(1+margin,j,w-2-margin,2,active?(vertical?'#fc4808':'#efbc0c'):'#271e18');
    }
    for(let k=0;k<w-2;k+=27)rect(k,0,2,h,'#210f05');
    rect(w-4,0,3,h,'#dc50ad');c.restore();
  }
  for(let side=0;side<2;side++){
    c.save();if(side){c.translate(1536,0);c.scale(-1,1);}
    // Matched compute tiles, memory banks and shared horizontal interconnect.
    for(let j=0;j<2;j++)for(let i=0;i<6;i++){
      const x=74+i*115,y=66+224*j,id=i+7*j;
      bank(x,y,86,67,id,false);bank(x,y+73,86,56,id+84,false);
      bank(x+91,y,17,148,id+11,true);bank(x,y+139,108,52,id+49,false);
      for(let k=0;k<15;k++)rect(x+k*7,y+196,4,9,k%4?'#5e2704':'#f7d0eb');
    }
    for(let j=0;j<18;j++)rect(52,506+j*4,692,2,j%5?'#ac5037':'#f4a0c9');
    for(let j=0;j<8;j++){
      const x=70+j*85;
      bank(x,589,76,136,j+61,true);
      for(let i=0;i<6;i++)rect(x+i*12,732,5,14,'#ff87fe');
    }
    for(let k=0;k<3;k++){
      let x=64,id=0;
      while(x<733){
        const width=Math.min(750-x,39+Math.floor(115*hash2(k,id)));
        bank(x,764+k*102,width,91,89+k*30+id,k===1);x+=7+width;id++;
      }
    }
    for(let j=0;j<80;j++)rect(44,64+j*12,9,7,j%3?'#ffd2ff':'#945848');
    c.restore();
  }
  // Registration targets on the centre spine and contacts in the margins.
  for(let k=0;k<7;k++){rect(754,72+k*155,28,28,'#f590a4');rect(759,77+k*155,18,18,'#080501');}
  for(let k=0;k<123;k++)rect(44+12*k,39,8,12,'#f78aec');
  reticle=new T.CanvasTexture(canvas);reticle.wrapS=reticle.wrapT=T.RepeatWrapping;reticle.anisotropy=8;
  return reticle;
}

export function silicon(wafer=false){
  const scale=wafer?new T.Vector2(-1,1):new T.Vector2(dieWidth,dieWidth);
  const uniforms={circuit:{value:layout()},scaleXY:{value:scale},clock:{value:0},row:{value:0},power:{value:0},
    inspectionOffset:{value:-exitX},spacing:{value:across(last-1,1,new T.Vector3()).x*pitch},
    inks:{value:silk.map(c=>new T.Color(c))},cell:{value:new T.Vector2(dieWidth,dieWidth*aspect)}};
  return new T.ShaderMaterial({uniforms,defines:{BEAM_HEIGHT:spans[slit].length.toFixed(5)},
    vertexShader:`varying vec2 p,field;varying vec3 view;uniform vec2 scaleXY;
      void main(){
        p=position.xy*scaleXY;
        vec4 world=modelMatrix*vec4(position,1.);
        // Only the etching is in chuck space. The two inspection lights
        // and the virtual image below the objective stay in the lab frame.
        field=scaleXY.x<0.?vec2(world.x,-world.z):p;
        view=(cameraPosition-world.xyz)*mat3(modelMatrix);
        view.xy*=sign(scaleXY);
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`varying vec2 p,field;varying vec3 view;
      uniform sampler2D circuit;uniform float clock,row,power,spacing;
      uniform float inspectionOffset;uniform vec2 cell;uniform vec3 inks[6];
      vec3 spectrum(float f){
        vec3 d=(f-vec3(.37,.0,-.35))*vec3(4.6,4.25,4.35);
        return exp(-d*d)+vec3(.24,.01,.28)*exp(-55.*(f+.53)*(f+.53));
      }
      void main(){
        vec2 uv=p/cell+.5;
        vec3 mask=texture2D(circuit,uv).rgb;
        vec3 eye=normalize(view);
        // The curved reflection moves across the fixed lithographic mask.
        // Two orientations of etched lines split the softbox differently.
        float angle=dot(eye.xy,vec2(.82,.48))-.27*(1.-eye.z);
        float phase=dot(field,vec2(.305,.141))+.037*field.y*field.y-angle;
        float split=(mask.g-.5)*.24;
        vec3 band=spectrum(phase+split)+.16*spectrum(phase*1.67-.74-split);
        float second=phase+.305*inspectionOffset;
        band+=spectrum(second+split)+.16*spectrum(second*1.67-.74-split);
        float panel=dot(eye,vec3(.34,.82,.41));
        float gloss=.053+.53*exp(-abs(panel-.48)*18.)+.31*exp(-abs(panel+.23)*24.);
        vec3 base=vec3(.009,.011,.022)+vec3(.6,.74,1.)*gloss*(.18+.46*mask.r)+vec3(.24,.18,.13)*mask.b;
        float scanned=smoothstep(-.53,.41,row-(p.y+3.05)/cell.y+.48)*smoothstep(193.79,193.93,clock);
        vec3 col=base+band*(.58+.52*scanned)*(.046+1.45*mask.r*mask.r);
        if(power>0.){
          vec2 r=field;
          // Closest point on each finite mirrored tube along the viewing
          // ray. Roughness broadens the reflection away from the footprint.
          float slope=max(.00001,dot(eye.xy,eye.xy));
          float span=BEAM_HEIGHT/max(.001,eye.z);
          col+=vec3(.13,.12,.37)*power*exp(-abs(r.x)*.69-abs(r.y)*13.);
          for(int i=0;i<6;i++){
            vec2 q=r-vec2((2.5-float(i))*spacing,0.);
            float d=clamp(dot(q,eye.xy)/slope,0.,span);
            vec2 delta=q-eye.xy*d;
            float depth=d/span;
            float w=abs(spacing)*(.48+depth*(.34+.41*(1.-mask.r)));
            float dist=dot(delta,delta)/(w*w);
            float spec=(.29+.68*mask.r+.25*mask.b)*(1.-.57*depth);
            float core=1.-smoothstep(.22,1.42+depth,dist);
            float image=spec*(core+.38*exp(-.47*dist)+.065*exp(-.076*dist));
            col+=inks[i]*power*(image+.78*exp(-dot(q,q)*38.)+.041*exp(-dot(q,q)*1.8));
          }
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`});
}
