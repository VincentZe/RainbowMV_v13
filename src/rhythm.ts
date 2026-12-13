import { A, type AudioData, feat } from './data';
import { clamp, smooth } from './util';

type Part = keyof AudioData['onsets'];
const min: Record<Part, number> = { kick: 0.43, snare: 0.40, hat: 0.59, vocal: 0.51 };
const release: Record<Part, number> = { kick: 0.245, snare: 0.19, hat: 0.098, vocal: 0.18 };
const lanes = new WeakMap<AudioData['onsets'][Part], [number,number][]>();

// Seekable, including the wind-up. Index is discrete, travel advances once per
// transient, hit has a short contact plateau so it survives sampling at 30 fps.
export function strike(part: Part, t: number) {
  const raw = A.onsets[part];
  let notes = lanes.get(raw);
  if (!notes) {
    notes = raw.filter(([, strength]) => strength >= min[part]);
    lanes.set(raw, notes);
  }
  let lo=0, hi=notes.length;
  while(lo<hi) {
    const mid=(lo+hi)>>>1;
    if(notes[mid][0]<=t+0.042) lo=mid+1;
    else hi=mid;
  }
  const i=lo-1;
  if(i<0) return {index:-1, travel:0, age:Infinity, hit:0};
  const [time, strength]=notes[i], age=t-time;
  const tail=Math.min(release[part], (notes[lo]?.[0] ?? Infinity)-time-0.043);
  const amplitude=clamp(0.23+0.79*strength);
  const hit=amplitude*smooth((age+0.042)/0.045)*(1-smooth((age-0.018)/Math.max(0.044,tail-0.018)));
  const travel=i+smooth((age+0.042)/0.104);
  return {index:age < -0.011 ? i-1 : i, travel, age, hit};
}

export function rhythm(t:number) {
  const kick=strike('kick',t), snare=strike('snare',t), hat=strike('hat',t);
  return {kick:kick.hit, snare:snare.hit, hat:hat.hit,
    drive:kick.travel, turn:snare.travel, tick:hat.index,
    bass:feat('bass',t), voice:feat('vocal',t)};
}

// An animation cue is the landing, not the moment the object starts to move.
export function land(age:number, anticipation=0.12) {
  return smooth((age+anticipation)/(anticipation+0.016));
}
