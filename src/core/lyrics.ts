// Word-synced karaoke typography, drawn over every scene.
import { W, RAINBOW, clamp, ease, invLerp, smooth, rgba } from '../util';
import { LINES, Line } from '../data';
import { Ctx, FONT_DISPLAY, font, rainbowStripes } from '../draw';
import { T } from '../scenes/scenes';

const KEY: Record<string, string | 'rainbow'> = {
  "rainbow's": 'rainbow', nice: '#ff4f9a', sugar: '#ff4f7b', spice: '#ff9a3d',
  magic: '#8a6bff', pegasus: '#e8143f', device: '#e8143f', story: '#3fb8ff', easy: '#14c25a',
  // segment 2
  delve: '#3fb8ff', rainbow: 'rainbow', philosophy: '#8a6bff', "cloudsdale's": '#3fb8ff', mythology: '#ff9a3d',
  misjudge: '#ff4f7b', floating: '#5fe08a', alluring: '#ff4f9a', psychology: 'rainbow',
  responsibility: '#e8143f', stability: '#14c25a', how: '#ffd84a', task: '#ffd84a', facility: '#e8143f',
  // choruses
  factory: '#ff9a3d', fears: '#8a6bff', horrors: '#e8143f', true: '#e8143f', soul: '#3fb8ff', through: '#ffd84a',
};
const keyOf = (w: string) => w.toLowerCase().replace(/[^a-z']/g, '');

interface Style { ink: string; past: string; shadow: string | null; size: number; y: number }

function styleAt(t: number): Style {
  if (t < T.verse) return { ink: '#ffffff', past: '#ffffff', shadow: 'rgba(0,0,0,0.6)', size: 84, y: 860 };
  if (t >= 161.5 && t < 173.84) return { ink: '#ffffff', past: '#ffffff', shadow: 'rgba(0,0,0,0.6)', size: 78, y: 900 };
  if (t >= T.seg1) return { ink: '#ffffff', past: '#ffffff', shadow: 'rgba(20,10,30,0.55)', size: 88, y: 200 };
  if (t >= T.v4) return { ink: '#ffffff', past: '#ffffff', shadow: '#2a1a2e', size: 92, y: 210 };
  return { ink: '#2a1a2e', past: '#2a1a2e', shadow: null, size: 92, y: 210 };
}

export function drawLyrics(ctx: Ctx, t: number) {
  for (let li = 0; li < LINES.length; li++) {
    const L = LINES[li];
    const next = LINES[li + 1];
    const out = Math.min(L.end + 0.35, next ? next.start - 0.02 : L.end + 0.35);
    if (t < L.start - 0.15 || t > out) continue;
    if (t >= T.drop + 0.8 && t < 64.0) continue;
    drawLine(ctx, L, t, out);
  }
}

function drawLine(ctx: Ctx, L: Line, t: number, out: number) {
  const st = styleAt(t);
  // heat: the last line turns white on the darkening background
  const heat = smooth(invLerp(T.v4, T.drop, t));
  const ink = st.ink;
  font(ctx, st.size, 700, FONT_DISPLAY, 'condensed');
  const space = st.size * 0.34;
  const widths = L.words.map((w) => ctx.measureText(w.w.toUpperCase()).width);
  // wrap into at most two rows
  const maxW = 1640;
  const rows: number[][] = [[]];
  let rw = 0;
  widths.forEach((w, i) => {
    if (rw + w > maxW && rows[rows.length - 1].length) { rows.push([]); rw = 0; }
    rows[rows.length - 1].push(i); rw += w + space;
  });
  const exitP = invLerp(out - 0.25, out, t);
  const exitY = -40 * ease.inCubic(exitP);
  const alphaLine = 1 - exitP;

  rows.forEach((row, r) => {
    const total = row.reduce((s, i) => s + widths[i], 0) + space * (row.length - 1);
    let x = W / 2 - total / 2;
    const y = st.y + r * st.size * 1.05 + exitY;
    for (const i of row) {
      const w = L.words[i];
      const text = w.w.toUpperCase();
      const appear = t - (w.start - 0.06);
      if (appear < 0) { x += widths[i] + space; continue; }
      const active = t >= w.start && t < w.end + 0.08;
      const sc = ease.outBack(clamp(appear / 0.2)) * (active ? 1.08 : 1);
      const lift = active ? -8 : 0;
      const key = KEY[keyOf(w.w)];
      ctx.save();
      ctx.globalAlpha = clamp(appear / 0.08) * alphaLine;
      ctx.translate(x + widths[i] / 2, y + lift);
      ctx.scale(sc, sc);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      if (st.shadow) { ctx.fillStyle = st.shadow; ctx.fillText(text, 5, 6); }
      let fill: string | CanvasGradient = ink;
      if (key === 'rainbow') fill = rainbowStripes(ctx, -st.size * 0.74, 0, RAINBOW);
      else if (key) fill = key;
      if (key || t >= T.v4) {
        // outlined sticker look for key words
        ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = t < T.verse || heat > 0.5 ? '#000000' : '#2a1a2e';
        ctx.strokeText(text, 0, 0);
      }
      ctx.fillStyle = fill;
      ctx.fillText(text, 0, 0);
      if (active) {
        const p = clamp((t - w.start) / Math.max(0.05, w.end - w.start));
        ctx.fillStyle = key && key !== 'rainbow' ? key : rgba('#ff4f7b', 1);
        ctx.fillRect(-widths[i] / 2, 14, widths[i] * p, 8);
      }
      ctx.restore();
      x += widths[i] + space;
    }
  });
}

function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
