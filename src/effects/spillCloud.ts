import type { Ctx } from '../draw';
import { hash2, smooth } from '../util';

const dyes=['#ff678c','#ff9a58','#ffe376','#50e0bd','#66bffb','#a386f2'];
const body=new Path2D('M-144 5 Q-156 -18 -117 -23 Q-116 -58 -75 -56 C-59 -131 62 -142 82 -53 Q121 -60 126 -23 C174 -20 162 19 128 22 Q3 42 -112 26 Q-137 23 -144 5Z');
const curl=new Path2D('M-137 8 Q-83 2 -78 -31 C-73 -64 -128 -52 -104 -31 Q-94 -26 -94 -36 M68 -28 C70 8 131 13 122 -17 C117 -32 91 -25 103 -14');

// Each cloud pivots about its own pool on the book. The fall widens over
// the lip and breaks into individual threads at the bottom.
export function spillCloud(c:Ctx,t:number,index:number,amount:number){
  const clock=t+index*1.37;
  const length=326+39*Math.sin(index*4)+15*Math.sin(clock*3);
  c.save();c.translate(204,553-length);c.lineJoin=c.lineCap='round';
  const ink=c.createLinearGradient(0,-120,0,38);
  ink.addColorStop(0,'#ffffed');ink.addColorStop(.65,'#fff9f0');ink.addColorStop(1,'#c2d9ff');
  c.fillStyle=ink;c.fill(body);c.lineWidth=5;c.strokeStyle='#887bb9';c.stroke(body);
  c.strokeStyle='#fff';c.lineWidth=6;c.stroke(curl);
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);c.strokeStyle='#f8ffff';c.lineWidth=4;
    c.beginPath();c.moveTo(64,12);c.bezierCurveTo(77,44,155,39,164,57);
    c.bezierCurveTo(185,87,121,94,137,69);c.quadraticCurveTo(145,59,149,72);c.stroke();
    c.beginPath();c.moveTo(94,31);c.bezierCurveTo(92,82,72,83,83,112);
    c.bezierCurveTo(97,139,127,97,104,99);c.stroke();c.restore();
  }
  c.fillStyle='#b4bfed';c.beginPath();c.ellipse(0,8,61,11,0,0,Math.PI*2);c.fill();
  const edge=(lane:number,u:number):[number,number]=>{
    const ripple=u*(10*Math.sin(8*u-clock*3.9)+8*Math.sin(clock*2));
    return [(lane-3)*(10.5+6.4*Math.exp(-u*27)+u*u*3.5)+ripple,7+u*length];
  };
  for(let i=0;i<6;i++){
    const end=smooth((amount-i*.03)/.8)*(.92+.075*Math.sin(i*8+clock*4));
    if(end<=0)continue;
    c.beginPath();
    for(let j=0;j<=42;j++)c.lineTo(...edge(i,end*j/42));
    for(let j=42;j>=0;j--)c.lineTo(...edge(i+1.06,end*j/42));
    c.fillStyle=dyes[i];c.fill();
    c.beginPath();for(let j=0;j<=36;j++)c.lineTo(...edge(i+.26,end*j/36));
    c.lineWidth=2.8;c.strokeStyle='#fffdecbf';c.setLineDash([27,17,5,48,67,54]);
    c.lineDashOffset=-clock*(244+i*17);c.stroke();c.setLineDash([]);
    for(let k=0;k<3;k++){
      const a=(clock*(1.7+hash2(k,i))+hash2(i,k))%1;
      const [x,y]=edge(i+.5,end);c.fillStyle=dyes[i];c.beginPath();
      c.ellipse(x+(i-2.5)*a*7,y+7+a*a*77,4*(1-a),9*(1-a),0,0,Math.PI*2);c.fill();
    }
  }
  c.strokeStyle='#fffef2';c.lineWidth=4;c.beginPath();c.ellipse(0,9,57,9,0,Math.PI,Math.PI*2);c.stroke();
  c.restore();
}
