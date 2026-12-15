import type { Ctx } from '../draw';
import type { Rail } from './ribbon';
import type { Contact,Impressions } from './pressure';
import { runoff } from './runoff';
import { six } from '../spectrum';
import { diamond } from '../starFlight';
import { ramp } from '../sugar/design';
import { hash2,lerp } from '../util';

const paper='#fffbea';
function glow(c:Ctx,x:number,y:number,w:number,h:number,a:number,color:string){
  c.save();c.translate(x,y);c.rotate(a);c.scale(w,h);c.globalCompositeOperation='lighter';
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(.19,color+'9b');g.addColorStop(.55,color+'24');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function strip(c:Ctx,start:number,end:number,y:(x:number,u:number)=>number,w:number,color:string,n=44){
  c.beginPath();
  for(const sign of [1,-1])for(let j=0;j<=n;j++){
    const u=sign>0?j/n:1-j/n,x=lerp(start,end,u);
    c.lineTo(x,y(x,u)+sign*w*Math.sin(Math.PI*u));
  }
  c.closePath();c.fillStyle=color;c.fill();
}

// Heat flashes move across the contact patch. After each collision the
// luminous filament and the released chip keep following that same lip.
function spray(c:Ctx,r:Rail,contact:Contact){
  const {left,right,lip,seed,heat,age}=contact;
  const colors=lip<0?['#ff2447','#ff8f15','#ffed91',paper]:['#8841ee','#238aff','#90fbff',paper];
  const width=right-left,force=heat*Math.min(1,width/545),n=Math.ceil(width/7);
  const time=Math.max(age,0)*1.85;
  const vibration=3+6*r.kick;
  const wobble=(seed:number)=>vibration*(Math.sin(r.flow*1.07+37*seed)+.53*Math.sin(r.flow*1.51+57*seed));
  for(let j=0;j<17;j++){
    const k=hash2(j,seed),a=hash2(j+56,seed),b=hash2(j,29+seed);
    const pos=(time*(.8+.8*a)+b)%1,x=left+width*(pos-.25),l=width*(.42+.53*a);
    const height=72*k+21*Math.sin(time*13+7*a)+wobble(k);
    c.globalAlpha=force*(.72+.28*a)*Math.sin(Math.PI*pos);
    strip(c,x,x+l,(s,u)=>r.track(s,lip,-18+height*Math.sin(Math.PI*u)+u*14+vibration*.39*Math.sin(16*u-time*29+7*a)),.43+4*k**4,colors[j%4]);
  }
  for(let j=0;j<n;j++){
    const id=seed*233+j,a=hash2(id,61),b=hash2(id,79),k=hash2(id,93);
    const p=(time*(2.85+b*1.6)+a)%1;
    const x=left+width*hash2(id,107)+p*(316+k*203);
    const alt=(b-.26)*67+p*(k*k*225-36)+wobble(a)*(.4+p),y=r.track(x,lip,alt);
    const angle=Math.atan(r.slope(x,lip,alt))+lip*(k*k-.25)*.17;
    const len=(21+195*k**2)*(.51+p);
    c.globalAlpha=force*(1-p**3)*(.61+.39*b);
    diamond(c,x,y,.61+2.38*b**2,angle,colors[j%4],len/(1+2.38*b**2));
    if(j%4===0)diamond(c,x+len*.56*Math.cos(angle),y+len*.56*Math.sin(angle),3.2+3*k,angle,paper,2.35);
  }
  // A slice leaves the trailing letter with two surfaces: the cream ink
  // and the coloured underside. It accelerates away from the contact and
  // rolls a little as its leading corner clears the word.
  for(let j=0;j<64;j++){
    const id=seed*173+j,a=hash2(id,129),b=hash2(id,117),k=hash2(id,103);
    const u=(time*(2.25+1.54*k)+b)%1;
    const alt=contact.height*(.04+.78*a)+u*(k-.34)*83+u*wobble(b);
    const x=right+alt*.21-69+u*(279+237*u),y=r.track(x,lip,alt);
    const angle=Math.atan(r.slope(x,lip,alt))+lip*(k-.5)*.4*u;
    const length=8+u*(28+126*k**3),w=(.86+b**3*5.5)*(1+.45*u);
    c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha=force*Math.sin(Math.PI*u)**.46;
    c.fillStyle=colors[j%3];c.beginPath();c.moveTo(-length,0);c.lineTo(length*.48,-w);
    c.lineTo(length*.69,w*.28);c.lineTo(0,w);c.fill();
    c.fillStyle=paper;c.beginPath();c.moveTo(-length*.47,0);c.lineTo(length*.65,-w*.74);
    c.lineTo(length*.14,w*.35);c.fill();c.restore();
  }
  for(let j=0;j<4;j++){
    const q=(time*(1.28+.22*j)+hash2(j,seed))%1;
    const x=left+width*(j+.25+q*.84)/4,y=r.track(x,lip,16+5*j+.46*wobble(j)),a=Math.atan(r.slope(x,lip,16));
    const w=(43+90*Math.sin(Math.PI*q)**2)*force;
    c.globalAlpha=force*(.46+.53*Math.sin(q*Math.PI));
    glow(c,x,y,w*2.45,w*.91,a,colors[1]);glow(c,x,y,w*2.3,w*.16,a,'#ffe7c8');
    // Keep a hard core visible against the white ink.
    c.globalAlpha=force*(.72+.28*Math.sin(q*Math.PI));
    diamond(c,x,y,w*.28,a,colors[1],7.8);
    diamond(c,x,y,w*.24,a,paper,8.2);diamond(c,x,y,w*.15,a+.81,paper,1.98);
  }
}

export function abrasion(c:Ctx,r:Rail,{contacts,factory}:Impressions){
  if(!r.turn&&!factory)return;
  c.save();c.translate(960,540);c.rotate(-r.roll);c.translate(-960,-540);
  if(factory)runoff(c,r,factory);
  const light=ramp(.21,.82,r.turn);
  c.globalAlpha=light;
  if(r.ox>-228){
    glow(c,r.ox,r.oy,229,132,0,'#ffa776');
    diamond(c,r.ox,r.oy,32+r.kick*11,-.04,paper,3.1);
  }
  fibres(c,r);
  slipstream(c,r);
  for(const contact of contacts)spray(c,r,contact);
  c.restore();
}

// Loose violet strands and the fast highlights are evaluated in the same
// coordinates as the surface, including the reversal at the half twist.
function fibres(c:Ctx,r:Rail){
  const a=ramp(.81,1,r.turn)*(1-r.flare);
  if(!a)return;
  for(let i=0;i<56;i++){
    const q=hash2(i,79),k=hash2(i,41),p=(r.flow*(.019+.017*k)+q)%1;
    const x=lerp(Math.max(r.start+35,270)-920,2010,p),length=590+815*k;
    const h=22+113*hash2(i,14)**2+(5+r.kick*9)*Math.sin(r.flow*1.47+51*k);
    const jitter=(u:number)=>(2+r.kick*3)*Math.sin(22*u-r.flow*.94+37*k);
    c.globalAlpha=a*(.51+.39*k)*Math.sin(Math.PI*p);
    const left=Math.max(x,r.start),right=x+length;
    if(right>left)strip(c,left,right,(s,u)=>r.track(s,1,(h+jitter(u))*Math.sin(u*Math.PI)-11),.63+2.2*q**5,['#9774ff','#287fff',paper][i%3]);
  }
  for(let i=0;i<91;i++){
    const k=hash2(i,22),v=hash2(i,77)*2-1,p=(r.flow*(.028+.033*k)+hash2(i,52))%1;
    const x=lerp(r.start,2250,p),s=r.section(x),y=s.y+s.h*v*(1+v*s.bend);
    const next=r.section(x+4),angle=Math.atan((next.y+next.h*v*(1+v*next.bend)-y)/4);
    c.globalAlpha=a*(.35+.62*k)*Math.sin(Math.PI*p);
    const dy=(3+5*r.kick)*Math.sin(13*i+r.flow*1.2);
    if(i%5===0)diamond(c,x,y+dy,3+k*6,angle,paper,7.8);
    else diamond(c,x,y+dy,.8+k*k*2.8,angle,paper,62);
  }
}

// Nearer streaks catch up with the spray and break out into the dark when
// the coils vanish. Use the beam tangent even during the final bank.
function slipstream(c:Ctx,r:Rail){
  const power=ramp(178.7,181.3,r.t)*(1-ramp(186.02,186.099,r.t));
  if(!power)return;
  for(let i=0;i<84;i++){
    const side=i%2?1:-1,k=hash2(i,23),q=hash2(i,101),f=hash2(i,15);
    const u=(r.flow*(.036+.023*k)+q)%1;
    const x=lerp(-300,2460,u),jitter=(6+11*r.kick)*Math.sin(r.flow*1.25+f*42);
    const alt=55+420*f*f+jitter+u*(68+32*k);
    const y=r.track(x,side,alt),angle=Math.atan(r.slope(x,side,alt));
    const w=.49+k**4*2.8,tail=119+375*k;
    c.globalAlpha=power*Math.sin(u*Math.PI)*(.15+.55*q*q);
    const tint=i%3===0?paper:six[i%2?4:0];
    diamond(c,x,y,w,angle,tint,tail/w);
    if(i%6===1)diamond(c,x+.43*tail*Math.cos(angle),y+.43*tail*Math.sin(angle),2+k*5,angle,paper,4.6);
  }
}
