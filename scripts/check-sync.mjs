// Compare contrast-weighted frame changes at annotated drum attacks and in the
// gaps around them. This is a timing diagnostic, not a perceptual quality score.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const audio=JSON.parse(readFileSync(new URL('../assets/data/audio.json',import.meta.url)));
const times=audio.onsets.kick.filter(([,s])=>s>=0.8).map(([t])=>t);
const fps=30, area=96*54;
const ranges=[[38.55,64.686],[87.7475,112.3465],[112.3465,143.1],[143.1,161.5445],[186.44,209.5]];
for(const path of process.argv.slice(2)) {
  const frames=execFileSync('ffmpeg',['-nostdin','-v','error','-i',path,'-an','-vf',
    'fps=30,scale=96:54:flags=area,format=gray','-f','rawvideo','-'],{maxBuffer:48*1024*1024});
  const change=[0];
  for(let i=area;i<frames.length;i+=area) {
    let d=0;
    for(let j=i;j<i+area;j++) d+=Math.abs(frames[j]-frames[j-area]);
    change.push(d/area);
  }
  console.log(path,change.length,'frames');
  for (const [start,end] of ranges) {
    const hits=times.filter(t=>t>start+0.17 && t<end-0.17);
    if(!hits.length || change.length<end*fps) continue;
    let on=0,off=0,aligned=0;
    for(const t of hits) {
      // Frame i minus frame i-1 measures motion at (i-0.5)/fps.
      const center=Math.round(t*fps+0.5);
      const near=change.slice(center-1,center+2), sides=[-3,-2,2,3].map(d=>change[center+d]);
      on+=near.reduce((a,b)=>a+b)/near.length; off+=sides.reduce((a,b)=>a+b)/sides.length;
      if(Math.max(...near)>Math.max(...sides)) aligned++;
    }
    console.log(`${start}-${end}s: ${aligned}/${hits.length} peaks within +/-1 frame; motion on/around hit ${(on/off).toFixed(2)}x`);
  }
}
