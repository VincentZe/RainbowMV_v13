import type { Ctx } from '../draw';

export const black='#101416', white='#e5eae6', orange='#ff4d19', cyan='#39eed7', metal='#394348';
export function rect(c:Ctx,x:number,y:number,w:number,h:number,col:string){c.fillStyle=col;c.fillRect(x,y,w,h);}
export function label(c:Ctx,x:number,y:number,text:string,size:number,col:string) {
  c.font=`bold ${size}px Consolas, monospace`; c.textAlign='left';c.textBaseline='middle'; c.fillStyle=col;c.fillText(text,x,y);
}
