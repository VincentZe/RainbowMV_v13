import { LINES, beatAt, feat, pulse } from '../../data';
import { Ctx, FONT_DISPLAY, FONT_MONO, font } from '../../draw';
import { H, W, clamp, invLerp, smooth } from '../../util';

const INK = '#0a0a0b';
const GRAPHITE = '#5e5b57';
const ASH = '#9c978f';
const BONE = '#eee9df';
const SIGNAL = '#ff4d12';

function fill(ctx: Ctx, color: string) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); }
function mono(ctx: Ctx, size: number, color: string, weight = 400) {
  font(ctx, size, weight, FONT_MONO); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.textBaseline = 'alphabetic';
}
function display(ctx: Ctx, size: number, color: string, weight = 850) {
  font(ctx, size, weight, FONT_DISPLAY, 'condensed'); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.textBaseline = 'alphabetic';
}
function line(ctx: Ctx, color: string, width = 2, alpha = 1) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = alpha;
}
function grid(ctx: Ctx, dark = false) {
  ctx.save(); ctx.strokeStyle = dark ? '#fff' : INK; ctx.lineWidth = 1; ctx.globalAlpha = dark ? 0.055 : 0.075;
  for (let x = 0; x <= W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.globalAlpha = dark ? 0.13 : 0.12;
  for (let x = 0; x <= W; x += 240) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 240) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
}
function crop(ctx: Ctx, color: string, alpha = 0.42) {
  ctx.save(); line(ctx, color, 2, alpha); const m = 54, l = 30;
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]] as const) {
    ctx.beginPath(); ctx.moveTo(x, y + sy * l); ctx.lineTo(x, y); ctx.lineTo(x + sx * l, y); ctx.stroke();
  }
  ctx.restore();
}
function spark(ctx: Ctx, x: number, y: number, r = 5, intensity = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 9);
  g.addColorStop(0, `rgba(255,77,18,${0.7 * intensity})`); g.addColorStop(0.3, `rgba(255,138,61,${0.25 * intensity})`); g.addColorStop(1, 'rgba(255,77,18,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r * 9, y - r * 9, r * 18, r * 18);
  ctx.fillStyle = '#fff1de'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function activeLine(t: number) {
  for (const l of LINES) {
    const next = LINES[l.i + 1];
    // A short final word can overlap the next line. Give it a few readable frames.
    const last = l.words.at(-1);
    const hold = last && next ? Math.min(last.start + 0.2, next.start + 0.16) : l.end;
    const out = Math.min(l.end + 0.38, next ? Math.max(hold, next.start - 0.02) : l.end + 0.38);
    if (t >= l.start - 0.14 && t <= out) return l;
  }
  return null;
}
function wordBoxes(ctx: Ctx, t: number, dark: boolean) {
  const l = activeLine(t); if (!l) return;
  const c = dark ? BONE : INK;
  const y = 1001;
  const size = dark ? 60 : 62;
  display(ctx, size, c, 820);
  const gap = size * 0.27;
  const widths = l.words.map((w) => ctx.measureText(w.w.toUpperCase()).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
  const fit = Math.min(1, (W - 240) / total);
  ctx.translate(W / 2, 0); ctx.scale(fit, 1);
  let x = -total / 2;
  if (dark) {
    // Keep type readable over the hall lights, moving press and kaleidoscope.
    const shade = ctx.createLinearGradient(0, 874, 0, 1040);
    shade.addColorStop(0, 'rgba(10,10,11,0)');
    shade.addColorStop(0.6, 'rgba(10,10,11,0.88)');
    ctx.fillStyle = shade; ctx.fillRect(-W / (2 * fit), 874, W / fit, H - 874);
  }
  for (let i = 0; i < l.words.length; i++) {
    const w = l.words[i];
    const appear = smooth(invLerp(w.start - 0.08, w.start + Math.min(0.12, (w.end - w.start) / 2), t));
    if (appear <= 0) { x += widths[i] + gap; continue; }
    const active = t >= w.start && t < Math.min(w.end + 0.08, l.words[i + 1]?.start ?? Infinity);
    const past = t >= w.end;
    ctx.save(); ctx.globalAlpha = appear; ctx.translate(x + widths[i] / 2, y + (active ? -7 : 0)); ctx.scale(1 + (active ? 0.05 : 0), 1 + (active ? 0.04 : 0)); ctx.textAlign = 'center';
    ctx.fillStyle = active ? (dark ? SIGNAL : '#ce2760') : (past ? c : dark ? ASH : GRAPHITE);
    if (!dark) {
      ctx.strokeStyle = '#fffbeb'; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.strokeText(w.w.toUpperCase(), 0, 0);
    }
    ctx.fillText(w.w.toUpperCase(), 0, 0);
    if (active) { const p = clamp((t - w.start) / Math.max(0.04, w.end - w.start)); line(ctx, SIGNAL, 5, 1); ctx.beginPath(); ctx.moveTo(-widths[i] / 2, 18); ctx.lineTo(-widths[i] / 2 + widths[i] * p, 18); ctx.stroke(); spark(ctx, 0, 31, 3.2, 1.1); }
    ctx.restore(); x += widths[i] + gap;
  }
  ctx.textAlign = 'left';
}
function header(ctx: Ctx, label: string, index: number, dark = false) {
  const c = dark ? BONE : INK; mono(ctx, 18, c); ctx.globalAlpha = 0.8; ctx.fillText(`TRAINING MANUAL / PLATE ${String(index + 1).padStart(2, '0')}`, 110, 118); ctx.textAlign = 'right'; ctx.fillText(label, W - 110, 118); ctx.textAlign = 'left'; ctx.globalAlpha = 1; line(ctx, c, 1.5, 0.55); ctx.beginPath(); ctx.moveTo(110, 148); ctx.lineTo(W - 110, 148); ctx.stroke();
}
function drawRoughCurve(ctx: Ctx, x0: number, y0: number, w: number, h: number, t: number) {
  line(ctx, INK, 1.5, 0.72); ctx.beginPath(); for (let i = 0; i <= 70; i++) { const u = i / 70; const x = x0 + u * w; const y = y0 + h * (0.18 + 0.54 * u) + Math.sin(u * 18 + t * 3) * h * 0.08; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
  line(ctx, SIGNAL, 3, 0.95); ctx.beginPath(); for (let i = 0; i <= 70; i++) { const u = i / 70; const x = x0 + u * w; const y = y0 + h * (0.18 + 0.54 * u) + Math.sin(u * 18 + t * 3) * h * 0.08 - Math.max(0, u - 0.58) * h * 0.9; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
}
function drawVials(ctx: Ctx, x: number, y: number, t: number) {
  for (let i = 0; i < 7; i++) { const xx = x + i * 82; const fillP = 0.25 + ((i * 0.11 + t * 0.32) % 0.58); line(ctx, INK, 2, 0.85); ctx.strokeRect(xx, y - 180, 48, 180); ctx.fillStyle = i === 6 ? SIGNAL : '#d4cec4'; ctx.fillRect(xx + 5, y - 180 + 175 * (1 - fillP), 38, 170 * fillP); ctx.fillStyle = INK; ctx.fillRect(xx - 6, y - 198, 60, 16); }
  mono(ctx, 16, GRAPHITE); ctx.fillText('SUGAR / SPICE / UNKNOWN', x, y + 42);
}
function drawPrismDevice(ctx: Ctx, x: number, y: number, t: number) {
  const r = 170 + 20 * Math.sin(t * 2); line(ctx, INK, 2.5, 0.85); ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.84, y + r * 0.55); ctx.lineTo(x - r * 0.84, y + r * 0.55); ctx.closePath(); ctx.stroke();
  for (let i = 0; i < 7; i++) { const yy = y + (i - 3) * 28; line(ctx, SIGNAL, 2.5, 0.9 - i * 0.07); ctx.beginPath(); ctx.moveTo(x + r * 0.15, y); ctx.lineTo(x + 520, yy); ctx.stroke(); }
  spark(ctx, x + 520, y - 84, 4.5, 1 + pulse('vocal', t, 10, 0.1)); mono(ctx, 18, GRAPHITE); ctx.fillText('PRISM / OUTPUT', x - 96, y + 250);
}
function drawPegasusDevice(ctx: Ctx, x: number, y: number, t: number) {
  const load = clamp(0.25 + 0.55 * feat('rms', t) + 0.15 * pulse('kick', t, 12, 0.1)); line(ctx, INK, 2.5, 0.85); ctx.beginPath(); ctx.arc(x, y, 142, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 180, y + 120); ctx.lineTo(x, y - 170); ctx.lineTo(x + 180, y + 120); ctx.closePath(); ctx.stroke();
  for (let i = 0; i < 4; i++) { const yy = y - 30 + i * 42; ctx.beginPath(); ctx.moveTo(x - 78, yy); ctx.quadraticCurveTo(x, yy - 35, x + 78, yy); ctx.stroke(); }
  ctx.fillStyle = SIGNAL; ctx.fillRect(x - 220, y + 180, 440 * load, 16); ctx.fillStyle = '#d5cec5'; ctx.fillRect(x - 220 + 440 * load, y + 180, 440 * (1 - load), 16); mono(ctx, 18, load > 0.8 ? SIGNAL : GRAPHITE); ctx.fillText(`DEVICE LOAD  ${(load * 100).toFixed(0)}%`, x - 220, y + 232); spark(ctx, x + Math.sin(t * 4) * 160, y - 140, 4, 1 + load);
}

export function pdoomVerse(ctx: Ctx, t: number) {
  const l = activeLine(t); const index = clamp(l ? l.i : 0, 0, 3); const local = t - 27.7875; const scale = 1 + pulse('kick', t, 15, 0.25) * 0.025;
  fill(ctx, BONE); grid(ctx, false); crop(ctx, INK, 0.42); ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(scale, scale); ctx.translate(-W / 2, -H / 2);
  header(ctx, `LINE ${String(index + 1).padStart(2, '0')} / VOCAL`, index); mono(ctx, 18, GRAPHITE); ctx.fillText('A SMALL MANUAL FOR MAKING COLOUR DO SOMETHING USEFUL', 110, 190); display(ctx, 56, INK, 850); ctx.fillText(['LOSS', 'RECIPE', 'SEPARATION', 'DEVICE'][index], 110, 265); line(ctx, INK, 1, 0.35); ctx.beginPath(); ctx.moveTo(110, 294); ctx.lineTo(W - 110, 294); ctx.stroke();
  if (index === 0) { drawRoughCurve(ctx, 180, 430, 940, 330, local); display(ctx, 138, INK, 900); ctx.fillText('NICE', 1320, 500); line(ctx, SIGNAL, 5, 1); ctx.beginPath(); ctx.moveTo(1290, 430); ctx.lineTo(1660, 550); ctx.stroke(); mono(ctx, 22, GRAPHITE); ctx.fillText('the first version was easier to sell', 1320, 592); }
  else if (index === 1) { drawVials(ctx, 370, 680, t); display(ctx, 112, INK, 900); ctx.fillText('SUGAR', 1040, 500); ctx.fillText('SPICE', 1040, 640); line(ctx, SIGNAL, 4, 1); ctx.beginPath(); ctx.moveTo(1010, 532); ctx.lineTo(1500, 532); ctx.moveTo(1010, 672); ctx.lineTo(1500, 672); ctx.stroke(); }
  else if (index === 2) { drawPrismDevice(ctx, 540, 560, t); display(ctx, 94, INK, 850); ctx.fillText('EASY', 1210, 520); ctx.fillText('ONCE', 1210, 625); mono(ctx, 20, GRAPHITE); ctx.fillText('INPUT  >  REFRACTION  >  OUTPUT', 1210, 710); }
  else { drawPegasusDevice(ctx, 560, 570, t); display(ctx, 82, INK, 850); ctx.fillText('MAGIC', 1060, 490); ctx.fillText('DEVICE', 1060, 590); mono(ctx, 20, GRAPHITE); ctx.fillText('a machine with a very specific wing span', 1060, 690); }
  mono(ctx, 17, ASH); ctx.fillText(`CHECKSUM  ${String(Math.floor(t * 10)).padStart(5, '0')}  /  CONFIDENCE  ${(0.71 + 0.2 * feat('vocal', t)).toFixed(2)}`, 110, 820); ctx.restore();
}

export function pdoomDrop(ctx: Ctx, t: number) {
  const lt = t - 38.55; const beat = beatAt(t); const k = pulse('kick', t, 18, 0.1); fill(ctx, INK); grid(ctx, true); crop(ctx, BONE, 0.42); const zoom = 1 + k * 0.06; ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2);
  mono(ctx, 18, ASH); ctx.fillText('DROP / 01', 112, 118); ctx.textAlign = 'right'; ctx.fillText(`BEAT ${String(beat.i + 1).padStart(3, '0')}  //  OVERLOAD`, W - 112, 118); ctx.textAlign = 'left'; line(ctx, BONE, 1, 0.35); ctx.beginPath(); ctx.moveTo(112, 148); ctx.lineTo(W - 112, 148); ctx.stroke();
  const cx = W / 2, cy = 522; for (let i = 0; i < 9; i++) { const rr = 80 + i * 72 + k * 30; line(ctx, i % 3 === 0 ? SIGNAL : BONE, i % 3 === 0 ? 5 : 1.5, 0.22 + 0.06 * (8 - i)); ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke(); }
  line(ctx, SIGNAL, 5, 1); ctx.beginPath(); for (let i = 0; i <= 90; i++) { const u = i / 90; const x = 170 + u * 1580; const y = cy + Math.sin(u * 12 + lt * 7) * (28 + 65 * k) * (0.3 + u); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); spark(ctx, cx + Math.sin(lt * 5) * 460, cy, 7, 1 + k * 2);
  display(ctx, 170, BONE, 900); ctx.fillText('PEGASUS', 150, 820); display(ctx, 170, SIGNAL, 900); ctx.fillText('DEVICE', 1010, 820); mono(ctx, 21, ASH); ctx.fillText('the system has reached the part where it explains itself', 154, 900); ctx.restore(); if (k > 0.65) fill(ctx, `rgba(255,255,255,${(k - 0.65) * 0.15})`);
}

export function drawPdoomLyrics(ctx: Ctx, t: number, dark: boolean) {
  if (t >= 27.05) wordBoxes(ctx, t, dark);
}
