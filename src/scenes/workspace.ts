import { FONT_MONO, type Ctx } from '../draw';
import { profile, sideTailAngle } from '../characters/pegasusArt';
import { star } from './storybook';
import { ramp } from '../sugar/design';
import { W,H,hash2,clamp } from '../util';

const dyes=['#f95c7b','#ff924c','#f1be28','#21b99d','#438bfa','#9261e9'];
const ui='"Segoe UI", "Microsoft YaHei UI", sans-serif';

const composerX=420,composerY=833;
export const model={
  tiers:['Dew','Bolt','Surge','Halo'],active:'Bolt',version:'5.5',effort:'high',
  x:composerX+82,y:composerY+108,width:336,height:48,
};
export const modelName=`Claudsdale ${model.active} ${model.version}`;
export const petArrival=227.39;

// Sample the rainbow and its soft edge on the same grid as the pale sky.
// Every cell has its own clock, ink and sequence of replacement characters.
const alphabet='aAbBcCdDeEfFgGhHijkLmMnoPQrsSTvwXyz0123456789+/=<>*';
const skyInk='#8999c5',cloudInk='#6682d7';
function plate(w:number,h:number){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d',{willReadFrequently:true})!;
  c.font=`bold 17px ${FONT_MONO}`;c.textAlign='center';c.textBaseline='middle';
  return c;
}
type Cell={x:number;y:number;glyph:number;ink:number;alpha:number;paperInk:number;faint:number;at:number;duration:number};
function field(){
  const paper=plate(W,H),atlas=plate(14*alphabet.length,22*8),cells:Cell[]=[];
  [...dyes,skyInk,cloudInk].forEach((ink,row)=>{
    atlas.fillStyle=ink;
    for(let i=0;i<alphabet.length;i++)atlas.fillText(alphabet[i],i*14+7,row*22+11);
  });
  for(let j=0;j<=63;j++)for(let i=0;i<194;i++){
    const x=i*10,y=j*17+7,u=x-960,v=y-525;
    const r=Math.hypot(u,v*1.19),seed=hash2(i,j),d=hash2(j,i+317);
    const glyph=Math.floor(seed*alphabet.length);
    const band=(464-r)/29+(d-.5)*.23;
    const arch=ramp(0,60,-v)*ramp(510,456,r)*ramp(250,305,r);
    const dx=Math.abs(u)-398;
    const cloud=Math.min(Math.hypot(dx+69,v+10)-86,Math.hypot(dx-35,v+48)-119,Math.hypot(dx-147,v+7)-58);
    const rim=ramp(26,-18,cloud)*ramp(48,-5,v);
    const haze=.15+.72*Math.exp(-u*u/640000-v*v/217000);
    const faint=((.033+.109*d)*haze+.34*rim*(.25+d))*(1-.62*ramp(525,594,y));
    const paperInk=rim>.4?7:6;
    if(arch>.04&&hash2(j+123,i)<arch){
      // Invert the star's smoothstep to measure the stagger in seconds even at the ends.
      const angle=Math.atan2(-v*1.19,-u)/Math.PI;
      const pass=224.7+2.03*(.5-Math.sin(Math.asin(1-2*angle)/3));
      const at=pass-.14+.39*(hash2(i+27,j)-.5)+.057*Math.sin(4*band+16*angle);
      cells.push({x,y,glyph,ink:clamp(Math.floor(band),0,5),alpha:arch*(.49+.51*d),
        paperInk,faint,at,duration:.32+.26*hash2(i,j+86)});
    }else{
      paper.fillStyle=paperInk===7?cloudInk:skyInk;paper.globalAlpha=faint;
      paper.fillText(alphabet[glyph],x,y);
    }
  }
  const glint=plate(160,160);
  wash(glint,80,80,80,'#ffffffec');
  return {paper:paper.canvas,atlas:atlas.canvas,cells,glint:glint.canvas};
}
function typeset(c:Ctx,t:number,atlas:HTMLCanvasElement,cells:Cell[]){
  const opacity=c.globalAlpha;
  for(const cell of cells){
    const {x,y,glyph,ink,alpha,paperInk,faint,at,duration}=cell;
    const p=(t-at)/duration;
    let code=glyph,row=ink,weight=alpha;
    if(p<=0){
      row=paperInk;weight=faint;
    }else if(p<1){
      const step=Math.floor(p*7);
      // Flick through nearby hues and scramble the type, then lock the glyph before the ink settles.
      if(step<6)code=(glyph+1+Math.floor(hash2(x+step,y)*(alphabet.length-1)))%alphabet.length;
      if(step<4)row=(ink+(glyph%2?1:-1)*(4-step)+6)%6;
      weight=faint+(.87-faint)*ramp(0,.36,p)+(alpha-.87)*ramp(.42,1,p);
    }
    c.globalAlpha=opacity*weight;
    c.drawImage(atlas,code*14,row*22,14,22,x-7,y-11,14,22);
  }
  c.globalAlpha=opacity;
}
let print:ReturnType<typeof field>;
function wash(c:Ctx,x:number,y:number,r:number,colour:string){
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,colour);glow.addColorStop(1,colour.slice(0,7)+'00');
  c.fillStyle=glow;c.fillRect(x-r,y-r,r*2,r*2);
}
function sky(c:Ctx,t:number){
  const {paper,cells,atlas,glint}=print??=field();
  c.fillStyle='#fff';c.fillRect(0,0,W,H);
  wash(c,142,1080,870,'#aad9ff91');wash(c,770,900,585,'#b4ffed4d');
  wash(c,1820,902,850,'#c7b5ff80');wash(c,1392,764,523,'#ffb6cd4a');
  c.save();c.globalAlpha=ramp(224,225.78,t);c.drawImage(paper,0,0);
  const open=ramp(224.7,226.73,t);
  typeset(c,t,atlas,cells);
  for(let j=0;j<17;j++){
    const x=385+hash2(j,4)*1150,y=90+hash2(j,20)*426;
    const beat=.5+.5*Math.sin(3.3*t+j*21);
    star(c,x,y,3+beat*10,dyes[j%6],.11*Math.cos(t+j));
  }
  if(open>0&&open<1){
    const a=Math.PI*open,x=960-371*Math.cos(a),y=525-312*Math.sin(a);
    const spark=ramp(224.7,224.83,t)*ramp(226.73,226.56,t);
    c.globalAlpha*=spark;
    c.drawImage(glint,x-80,y-80);star(c,x,y,22*spark,'#f7bf46',a);
  }
  c.restore();
}
function icon(c:Ctx,x:number,y:number,path:string,color='#506078',width=2.4){
  c.save();c.translate(x,y);c.strokeStyle=color;c.lineCap=c.lineJoin='round';c.lineWidth=width;
  c.stroke(new Path2D(path));c.restore();
}
function box(c:Ctx,x:number,y:number,w:number,h:number,r:number,fill:string,edge?:string){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=1.4;c.strokeStyle=edge;c.stroke();}
}
function rainbow(c:Ctx,x:number,y:number){
  for(let j=0;j<6;j++){
    c.beginPath();c.arc(x,y+6,15-j*1.99,Math.PI,Math.PI*2);
    c.lineWidth=2.4;c.strokeStyle=dyes[j];c.stroke();
  }
}
function prompts(c:Ctx,t:number){
  const lines=['彩虹是怎么制造出来的？','带我飞到云层之上','天马装置是什么？'];
  lines.forEach((s,i)=>{
    const enter=ramp(225.55+.19*i,226.61+.19*i,t);
    c.save();c.globalAlpha=enter;c.translate(454-33*(1-enter),607+46*i);
    if(i===0)rainbow(c,0,0);
    if(i===1)icon(c,0,0,'M-8 9H9A7 7 0 0 0 9-5A10 10 0 0 0-10-3A6 6 0 0 0-8 9Z','#458deb',2.9);
    if(i===2){star(c,-3,0,15,'#9261e9',0);star(c,9,-9,6,'#f49d69',0);}
    c.font=`500 23px ${ui}`;c.fillStyle='#40506a';c.fillText(s,32,0);c.restore();
  });
}
function inputPlate(){
  const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=395;
  const c=canvas.getContext('2d')!;c.translate(100,100);c.textBaseline='alphabetic';
  // Centre the visible ink, including the different Latin and CJK font metrics.
  function baseline(label:string,centre:number){
    const m=c.measureText(label);
    // Hanging tails in "high" and "Factory" should not lift the whole line.
    const tail=Math.min(1.5,m.actualBoundingBoxDescent*.3);
    return Math.round(centre+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5+tail);
  }
  const gap=12,size=model.height,row=model.y-composerY+size/2,edge=22;
  function roundButton(cx:number,path:string,weight=2.4){
    box(c,cx-size/2,row-size/2,size,size,size/2,'#f6f8ff','#d6dfef');
    icon(c,cx,row,path,'#506078',weight);
  }
  function arrow(end:number,y:number){
    icon(c,end-21,y,'M-5-2.5L0 2.5L5-2.5','#71819a',2);
  }
  c.save();c.shadowColor='#6385be32';c.shadowBlur=53;c.shadowOffsetY=18;
  box(c,0,0,1080,177,29,'#ffffff');c.restore();
  box(c,0,0,1080,177,29,'#ffffff','#d7dfeb');
  c.font=`400 25px ${ui}`;c.fillStyle='#8996ad';c.fillText('想问点什么？',41,baseline('想问点什么？',50));
  roundButton(edge+size/2,'M-10 0H10 M0-10V10');
  const mx=model.x-composerX,px=mx+model.width+gap;
  box(c,mx,row-size/2,model.width,size,size/2,'#f6f8ff','#d6dfef');rainbow(c,mx+30,row+1.5);
  c.font=`600 22px ${ui}`;
  const by=baseline(modelName+' '+model.effort,row);
  c.fillStyle='#324363';c.fillText(modelName,mx+56,by);
  c.fillStyle='#6c68d9';c.fillText(model.effort,mx+56+c.measureText(modelName+' ').width,by);
  arrow(mx+model.width,row);
  c.font=`500 21px ${ui}`;
  const pw=80+Math.ceil(c.measureText('权限设置').width);
  box(c,px,row-size/2,pw,size,size/2,'#fff','#d6dfef');
  icon(c,px+25,row,'M0-12L10-8V-1Q10 7 0 12Q-10 7-10-1V-8Z M-4 0L-1 3L5-4','#657389',2);
  c.fillStyle='#47576c';c.fillText('权限设置',px+45,baseline('权限设置',row));
  arrow(px+pw,row);
  const right=1080-edge-size/2;
  roundButton(right-size-gap,'M-5-8A5 5 0 0 1 5-8V1A5 5 0 0 1-5 1Z M-10 0A10 10 0 0 0 10 0 M0 10V14',2.2);
  roundButton(right,'M-10-3V3 M-5-8V8 M0-13V13 M5-6V6 M10-3V3',3);
  const chips=[
    ['本地','M-11-9.5H11V4.5H-11Z M0 4.5V9.5 M-6 9.5H6'],
    ['RainbowFactory.MV','M-12-8.5H-3L0-5.5H12V8.5H-12Z M-11-2.5H11'],
    ['main','M-7-6V6 M-7 5Q-7 0 0 0T7-6 M-7-6a3 3 0 1 1 .01 0 M7-6a3 3 0 1 1 .01 0 M-7 12a3 3 0 1 1 .01 0'],
  ];
  const upper=-43;
  let x=8;
  c.font=`500 20px ${ui}`;
  for(const [label,path] of chips){
    const w=81+Math.ceil(c.measureText(label).width);
    box(c,x,upper-22,w,44,22,'#fff','#dce3f1');
    icon(c,x+26,upper,path,'#65758c',1.95);
    c.fillStyle='#485973';c.fillText(label,x+47,baseline(label,upper));
    arrow(x+w,upper);
    x+=w+gap;
  }
  return canvas;
}
let input:HTMLCanvasElement;
function composer(c:Ctx,t:number){
  const show=ramp(224.87,226.28,t);
  if(!show)return;
  c.save();c.globalAlpha=show;c.translate(composerX,composerY+124*(1-show));
  c.drawImage(input??=inputPlate(),-100,-100);
  if(Math.cos((t-226.24)*Math.PI*2)>-.2){c.fillStyle='#6574ee';c.fillRect(34,34,3,32);}
  c.restore();
}
function pet(c:Ctx,t:number){
  const u=ramp(225.76,petArrival,t);
  if(!u)return;
  const x=966+432*u, y=composerY-36+2.3*Math.sin(4*t);
  // Follow the painted tail's pivot. Propagate its tiny vertical motion back along the strands.
  const phase=t*6.5+u*5,angle=sideTailAngle(phase);
  const tailX=x+.104*(-282-433*Math.cos(angle)-50*Math.sin(angle));
  const tailY=y+.104*(-35-433*Math.sin(angle)+50*Math.cos(angle));
  const start=composerX+565;
  c.save();c.globalAlpha=ramp(0,.14,u);
  if(tailX>start)for(let k=0;k<6;k++){
    c.beginPath();
    for(let i=0;i<=72;i++){
      const px=start+(tailX-start)*i/72,dist=tailX-px;
      const py=composerY-34+1.6*Math.sin(px*.018-t*4);
      c.lineTo(px,py+(tailY-py)*Math.exp(-dist/105)+(k-2.5)*1.65);
    }
    c.lineCap='round';c.lineWidth=1.95;c.strokeStyle=dyes[5-k];c.stroke();
  }
  c.translate(x,y);c.scale(.104,.104);c.translate(-1200,-530);profile(c,phase);c.restore();
}
// Rendered inside the 16:9 film, independent of the player controls.
export function workspace(c:Ctx,t:number){
  c.save();c.textBaseline='middle';c.textAlign='left';
  sky(c,t);prompts(c,t);composer(c,t);pet(c,t);c.restore();
}
