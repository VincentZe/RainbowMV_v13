import type { Scene } from '../scenes';
import type { Ctx } from '../draw';
import { invLerp } from '../util';
import { intro, land, mint } from './candy';
import { pose, ramp, silk, sound, type Sound } from './design';
import { black, lattice, osc, press, rect, turbine, tunnel } from './plant';
import { refrain, title, verse, transfer } from './type';
import { hall, separator, transport } from './space';
import { production } from './production';

function finish(c:Ctx,s:Sound,p:number) {
  const t=s.t;
  land(c,s,0);
  mint(c,960,555,160+20*s.body,t*1.5);
  c.save();c.beginPath();c.rect(0,0,1920,1080);
  c.moveTo(960+1190*(1-ramp(216.23,227.13,t)),555);
  c.arc(960,555,1190*(1-ramp(216.23,227.13,t)),0,Math.PI*2);c.clip('evenodd');
  rect(c,0,0,1920,1080,black);
  c.restore();
  const fade=ramp(225.5,229.83,t);rect(c,0,0,1920,1080,`rgba(0,0,0,${fade})`);
}

type Shot=(ctx:Ctx,s:Sound,p:number,mode:number)=>void;
type Cut=[number,string,Shot,number?,boolean?];
const cuts:Cut[]=[
  [0,'wind up',intro],[3.205,'release',intro,1],[8.331,'slide',intro,2],
  [15.291,'intake',turbine,0,true],[21.637,'rainbow factory',title,0,true],
  [27.18,'tale',verse,0],[30.1,'spice',verse,1],[33.14,'easy',verse,2],
  [35.62,'device',transfer],[39.514,'gantry',production],
  [41.623,'stamping',production],[44.692,'indexing',production],[47.771,'conduit',production],
  [50.85,'valve',production],[53.913,'assembly',production],[56.992,'compression',production],
  [60.065,'dispense',transport,2,true],
  [64.3,'philosophy',verse,4],[67.34,'mythology',verse,5],[69.82,'floating city',verse,6],
  [72.986,'decor',verse,7],[76.403,'responsibility',verse,8],[79.78,'stability',verse,9],
  [82.617,'task',verse,10],[85.677,'facility',verse,11],
  [88.27,'factory 01',refrain,12],[94.45,'factory 02',refrain,13],
  [100.55,'factory 03',refrain,14],[106.7,'factory 04',refrain,15],
  [112.56,'wave',osc,0],[115.42,'feedback',osc,1],[118.487,'harmonics',osc,2],
  [121.56,'transit',hall,1],[124.637,'switchboard',lattice,1],[127.72,'bender',press,1],
  [130.807,'optics',turbine,0],[133.88,'flow',osc,0,true],[136.95,'backflow',tunnel,2],
  [140.028,'load',separator,1],[143.107,'stamp',press,2],[146.18,'clutch',turbine,1],
  [149.259,'fault',tunnel,0],[152.337,'rupture',osc,2],[155.407,'overload',lattice,2],
  [158.48,'residual',osc,1,true],[161.5445,'inversion',refrain,16],[168.26,'isolation',refrain,17],
  [174.41,'reboot',refrain,18],[180.54,'locked',refrain,19],
  [186.38,'release',hall],[189.22,'eject',transport],[192.29,'sort',lattice,2],
  [195.37,'return',osc,0,true],[198.44,'candy',intro,2],[204.59,'optics II',turbine,0],
  [210.74,'seal',osc,2,true],[216.23,'last sweet',finish],
];

export const sugarScenes:Scene[]=cuts.map(([start,id,draw,variant=0,wipe],i)=>{
  const end=cuts[i+1]?.[0]??229.974;
  return {id,start,end,draw(c,t){
    const s=sound(t);
    c.save(); draw(c,s,invLerp(start,end,t),variant); c.restore();
    if(!wipe || t<end-.4) return;
    const x=-610+3160*ramp(end-.4,end,t), next=cuts[i+1];
    c.save();pose(c,x,540,1,-.31);c.beginPath();c.rect(-3620,-1700,3620,3400);c.restore();
    c.clip(); next[2](c,sound(end),0,next[3]??0); c.restore();
    pose(c,x,540,1,-.31);
    silk.forEach((col,j)=>rect(c,j*48-2,-1700,49,3400,col));c.restore();
  }};
});
