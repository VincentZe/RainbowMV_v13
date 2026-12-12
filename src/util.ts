// Pure helpers. Everything here is deterministic: no Math.random, no Date.

export const W = 1920;
export const H = 1080;

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
export const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };

export const ease = {
  inQuad: (t: number) => clamp(t) ** 2,
  outQuad: (t: number) => { t = clamp(t); return 1 - (1 - t) * (1 - t); },
  inOutQuad: (t: number) => { t = clamp(t); return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; },
  outCubic: (t: number) => { t = clamp(t); return 1 - (1 - t) ** 3; },
  inCubic: (t: number) => clamp(t) ** 3,
  inOutCubic: (t: number) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; },
  outExpo: (t: number) => { t = clamp(t); return t >= 1 ? 1 : 1 - 2 ** (-10 * t); },
  inExpo: (t: number) => { t = clamp(t); return t <= 0 ? 0 : 2 ** (10 * t - 10); },
  outBack: (t: number) => { t = clamp(t); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; },
  outElastic: (t: number) => {
    t = clamp(t);
    if (t === 0 || t === 1) return t;
    return 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
};

// Integer hash -> [0,1)
export function hash(n: number): number {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
export const hash2 = (a: number, b: number) => hash(Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663));

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1D value noise, smooth
export function noise1(x: number, seed = 0): number {
  const i = Math.floor(x), f = x - i;
  const a = hash2(i, seed), b = hash2(i + 1, seed);
  return lerp(a, b, f * f * (3 - 2 * f)) * 2 - 1;
}

// Rainbow palette (candy-leaning, the "nice" version of the spectrum)
export const RAINBOW = ['#ff4f7b', '#ff9a3d', '#ffd84a', '#5fe08a', '#3fb8ff', '#8a6bff'];
export const RAINBOW_DEEP = ['#e8143f', '#ff6a00', '#ffc400', '#14c25a', '#0a8cff', '#6a2bff'];

export function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(h: string, a: number) {
  const [r, g, b] = hexToRgb(h);
  return `rgba(${r},${g},${b},${a})`;
}
export function mixHex(a: string, b: string, t: number) {
  const A = hexToRgb(a), B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(lerp(v, B[i], clamp(t))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
/** Desaturate a hex colour toward its luminance grey, t in [0,1]. */
export function desat(h: string, t: number) {
  const [r, g, b] = hexToRgb(h);
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  return `rgb(${Math.round(lerp(r, l, t))},${Math.round(lerp(g, l, t))},${Math.round(lerp(b, l, t))})`;
}
