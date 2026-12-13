// Extract pitch-class envelopes and treble attacks from the opening minute.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const hz = 12000, fps = 50, seconds = 65, size = 1440;
const raw = execFileSync('ffmpeg', ['-v','error','-i','audio/rainbow.mp3','-t',String(seconds),
  '-ac','1','-ar',String(hz),'-f','f32le','-'], {maxBuffer: 8*1024*1024});
const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.length/4);
const hann = Float64Array.from({length:size},(_,j)=>.5-.5*Math.cos(2*Math.PI*j/size));
const frame = new Float64Array(size);
const coeff = Array.from({length:60},(_,i)=>2*Math.cos(2*Math.PI*440*2**((i+36-69)/12)/hz));
const frames = [];
let prev = [];
for(let i=0;i<seconds*fps;i++) {
  for(let j=0;j<size;j++) frame[j] = hann[j]*(pcm[i*hz/fps+j-size/2]??0);
  // Goertzel filters, C2 to B6. Ignore the bottom octave for attack detection.
  const bands = coeff.map(k=>{
    let a=0,b=0;
    for(let j=0;j<size;j++){const v=frame[j]+k*a-b;b=a;a=v;}
    return Math.sqrt(Math.max(0,a*a+b*b-k*a*b));
  });
  const chord=Array(12).fill(0);
  let attack=0;
  bands.forEach((v,j)=>{
    chord[j%12]+=v*(j<12?.2:1);
    if(j>=24)attack+=Math.max(0,v-(prev[j]??0));
  });
  frames.push([...chord,attack]);prev=bands;
}
const limit=frames[0].map((_,j)=>frames.map(f=>f[j]).sort((a,b)=>a-b)[Math.floor(frames.length*.985)]);
const levels=frames.map(f=>f.map((v,i)=>Math.min(255,Math.round(255*v/limit[i]))));
const accents=[];
for(let i=4;i<levels.length-4;i++) {
  const peak=levels[i][12];
  if(peak<105||levels.slice(i-4,i+5).some(r=>r[12]>peak))continue;
  if(accents.length&&i/fps-accents.at(-1)[0]<.12)continue;
  accents.push([i/fps,Math.round(peak/2.55)]);
}
writeFileSync('data/score.json',JSON.stringify({fps,levels:levels.map(row=>row.slice(0,12)),accents}));
