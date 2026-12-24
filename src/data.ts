// Song data: beat grid, onsets, envelopes and word-level lyrics.
import { clamp } from './util';

export interface Word { w: string; start: number; end: number; conf: number }
export interface Line { i: number; text: string; start: number; end: number; words: Word[] }
export interface AudioData {
  duration: number; bpm: number; period: number; first_beat: number; fps: number;
  beats: number[]; downbeats: number[];
  sections: { name: string; start: number; end: number }[];
  features: Record<'rms' | 'low' | 'mid' | 'high' | 'vocal' | 'drums' | 'bass' | 'other', number[]>;
  onsets: Record<'kick' | 'snare' | 'hat' | 'vocal', [number, number][]>;
}

export interface MotionData { duration: number; fps: number; rms: number[]; hits: { t: number; v: number }[] }

export let A: AudioData;
export let LINES: Line[];
export let M: MotionData;
export let score: {fps:number; levels:number[][]; accents:[number,number][]};

export async function loadData() {
  // The offline samplers read from the repository root. Browsers use the player's URL.
  const root = typeof document === 'undefined' ? '/assets/data/' : './assets/data/';
  const [a, l, m, music] = await Promise.all([
    fetch(root + 'audio.json').then((r) => r.json()),
    fetch(root + 'lyrics.json').then((r) => r.json()),
    fetch(root + 'motion.json').then((r) => r.json()),
    fetch(root + 'score.json').then((r) => r.json()),
  ]);
  A = a; LINES = l.lines; M = m; score = music;
}

export function chord(t:number) {
  const frame=Math.round(t*score.fps);
  const tones=Array<number>(12).fill(0);
  for(let offset=-6;offset<=2;offset++){
    score.levels[frame+offset]?.forEach((level,i)=>tones[i]+=level/(9*255));
  }
  return tones;
}

export function pluck(t:number,lane:number) {
  let kick=0;
  score.accents.forEach(([at,strength],i)=>{
    const dt=t-at;
    if(dt<0||dt>.64||i%6!==lane)return;
    kick+=Math.cos(dt*31)*Math.exp(-dt*5.8)*strength/100;
  });
  return kick;
}

export function liveEnergy(t: number) {
  if (!M || t < 0 || t >= M.duration) return 0;
  const x = Math.min(t * M.fps, M.rms.length - 1), i = Math.floor(x), f = x - i;
  return M.rms[i] * (1 - f) + (M.rms[i + 1] ?? M.rms[i]) * f;
}

export function liveHit(t: number, window = 0.075) {
  if (!M) return 0;
  let best = 0;
  for (const h of M.hits) { const d = Math.abs(t - h.t); if (d < window) best = Math.max(best, h.v * (1 - d / window)); }
  return best;
}

/** Downbeat (bar line) n. */
export const bar = (n: number) => A.downbeats[n];

/** Envelope value at time t (100 Hz frames, linear interpolation). */
export function feat(name: keyof AudioData['features'], t: number): number {
  const arr = A.features[name];
  const x = t * A.fps;
  const i = Math.floor(x);
  if (i < 0) return arr[0];
  if (i >= arr.length - 1) return arr[arr.length - 1];
  const f = x - i;
  return arr[i] * (1 - f) + arr[i + 1] * f;
}

/** Most recent onset of a kind at or before t, with strength >= minStrength. */
export function lastOnset(kind: keyof AudioData['onsets'], t: number, minStrength = 0.3): [number, number] | null {
  const list = A.onsets[kind];
  let lo = 0, hi = list.length - 1, best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid][0] <= t) { best = mid; lo = mid + 1; } else hi = mid - 1;
  }
  for (let i = best; i >= 0; i--) {
    if (list[i][1] >= minStrength) return list[i];
    if (t - list[i][0] > 4) break;
  }
  return null;
}

/** Exponential decay pulse from the last onset: 1 at the hit, -> 0. */
export function pulse(kind: keyof AudioData['onsets'], t: number, decay = 8, minStrength = 0.3): number {
  const o = lastOnset(kind, t, minStrength);
  if (!o) return 0;
  return Math.exp(-(t - o[0]) * decay) * clamp(0.4 + o[1]);
}

/** Index of the last beat <= t, plus phase within that beat [0,1). */
export function beatAt(t: number): { i: number; phase: number } {
  const b = A.beats;
  if (t < b[0]) return { i: -1, phase: 0 };
  let lo = 0, hi = b.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (b[mid] <= t) lo = mid; else hi = mid - 1;
  }
  const next = b[lo + 1] ?? b[lo] + A.period;
  return { i: lo, phase: (t - b[lo]) / (next - b[lo]) };
}

/** Pulse on every beat, 1 at beat -> 0. */
export function beatPulse(t: number, decay = 10) {
  const { i } = beatAt(t);
  if (i < 0) return 0;
  return Math.exp(-(t - A.beats[i]) * decay);
}

/** Pulse on every downbeat. */
export function barPulse(t: number, decay = 6) {
  let last = -1;
  for (const d of A.downbeats) { if (d <= t) last = d; else break; }
  return last < 0 ? 0 : Math.exp(-(t - last) * decay);
}

/** Smooth beat counter: integer part steps on each beat, eased in-between (for step motions). */
export function stepBeats(t: number, sharpness = 6) {
  const { i, phase } = beatAt(t);
  if (i < 0) return 0;
  const e = 1 - Math.exp(-phase * sharpness);
  return i + e / (1 - Math.exp(-sharpness));
}
