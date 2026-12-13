// Pdoom treatment for segment 4 (161.5445 - 229.974 s).
import { beatPulse, pulse, stepBeats } from './data';
import { Ctx, FONT_DISPLAY, FONT_MONO, font } from './draw';
import { H, W, RAINBOW, ease, invLerp, lerp, smooth } from './util';
import type { Scene } from './scenes';

const INK = '#0a0a0b';
const GRAPHITE = '#5e5b57';
const ASH = '#9c978f';
const BONE = '#eee9df';
const SIGNAL = '#ff4d12';

const S = {
  alone: 161.5445, kaleido: 173.84, outsky: 186.1435,
  montage: 198.44, counter: 212.28, bookend: 216.89, end: 229.974,
};

function mono(ctx: Ctx, size: number, color: string, weight = 400) {
  font(ctx, size, weight, FONT_MONO); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.textBaseline = 'alphabetic';
}
function display(ctx: Ctx, size: number, color: string, weight = 850) {
  font(ctx, size, weight, FONT_DISPLAY, 'condensed'); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.textBaseline = 'alphabetic';
}
function rule(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color = BONE, width = 1, alpha = 1) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.globalAlpha = alpha; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
}
function grid(ctx: Ctx, dark = true) {
  const c = dark ? '#fff' : INK;
  for (let x = 0; x <= W; x += 48) rule(ctx, x, 0, x, H, c, 1, dark ? 0.055 : 0.07);
  for (let y = 0; y <= H; y += 48) rule(ctx, 0, y, W, y, c, 1, dark ? 0.055 : 0.07);
  for (let x = 0; x <= W; x += 240) rule(ctx, x, 0, x, H, c, 1, dark ? 0.13 : 0.12);
  for (let y = 0; y <= H; y += 240) rule(ctx, 0, y, W, y, c, 1, dark ? 0.13 : 0.12);
}
function crop(ctx: Ctx, color: string) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.globalAlpha = 0.42;
  const m = 54, l = 30;
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]] as const) {
    ctx.beginPath(); ctx.moveTo(x, y + sy * l); ctx.lineTo(x, y); ctx.lineTo(x + sx * l, y); ctx.stroke();
  }
  ctx.restore();
}
function spark(ctx: Ctx, x: number, y: number, r = 5, intensity = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 9);
  g.addColorStop(0, 'rgba(255,77,18,' + (0.7 * intensity) + ')'); g.addColorStop(1, 'rgba(255,77,18,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r * 9, y - r * 9, r * 18, r * 18);
  ctx.fillStyle = '#fff1de'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function page(ctx: Ctx, plate: string, label: string, title: string, t: number, dark = true) {
  ctx.fillStyle = dark ? INK : '#eee9df'; ctx.fillRect(0, 0, W, H); grid(ctx, dark); crop(ctx, dark ? BONE : INK);
  mono(ctx, 18, dark ? ASH : '#77716a'); ctx.globalAlpha = 0.85; ctx.fillText('TRAINING MANUAL / PLATE ' + plate, 110, 118);
  ctx.textAlign = 'right'; ctx.fillText(label, W - 110, 118); ctx.textAlign = 'left'; rule(ctx, 110, 148, W - 110, 148, dark ? BONE : INK, 1.5, 0.45);
  mono(ctx, 18, dark ? GRAPHITE : '#77716a'); ctx.fillText('A SMALL MANUAL FOR MAKING COLOUR DO SOMETHING USEFUL', 110, 190);
  display(ctx, 54, dark ? BONE : INK); ctx.fillText(title, 110, 265); rule(ctx, 110, 294, W - 110, 294, dark ? BONE : INK, 1, 0.35);
  const k = pulse('kick', t, 12, 0.4); if (k > 0.2) { ctx.fillStyle = 'rgba(255,77,18,' + (0.025 * k) + ')'; ctx.fillRect(0, 0, W, H); }
}
function finish(ctx: Ctx, t: number, from: number, to: number, white = false) {
  const fi = 1 - smooth(invLerp(from, from + 0.24, t)); if (fi > 0) { ctx.fillStyle = 'rgba(0,0,0,' + fi + ')'; ctx.fillRect(0, 0, W, H); }
  const fo = smooth(invLerp(to - 0.2, to, t)); if (fo > 0) { ctx.fillStyle = white ? 'rgba(255,255,255,' + fo + ')' : 'rgba(0,0,0,' + fo + ')'; ctx.fillRect(0, 0, W, H); }
}
function caption(ctx: Ctx, text: string, x: number, y: number, color = ASH, align: CanvasTextAlign = 'left') {
  mono(ctx, 17, color); ctx.textAlign = align; ctx.fillText(text, x, y); ctx.textAlign = 'left';
}

function sAlone(ctx: Ctx, t: number) {
  const lt = t - S.alone; page(ctx, '27', 'SUBJECT / ISOLATION', 'THE LAST SUBJECT REMAINS', t);
  const k = pulse('kick', t, 10, 0.35); const x = lerp(500, 1420, ease.inOutQuad(invLerp(164.2, 172.9, t)));
  for (let i = 0; i < 8; i++) rule(ctx, 240, 390 + i * 58, 1680, 390 + i * 58, i === 4 ? SIGNAL : BONE, i === 4 ? 3 : 1, i === 4 ? 0.7 : 0.18);
  rule(ctx, 180, 520, 1740, 520, SIGNAL, 2, 0.5); ctx.strokeStyle = BONE; ctx.lineWidth = 3; ctx.globalAlpha = 0.7; ctx.strokeRect(x - 80, 600, 160, 160);
  ctx.strokeStyle = SIGNAL; ctx.lineWidth = 4; ctx.globalAlpha = 0.9; ctx.strokeRect(x - 56, 624, 112, 112); spark(ctx, x, 680, 7 + 3 * k, 1.3 + k); caption(ctx, 'SUBJECT-01', x, 805, SIGNAL, 'center');
  display(ctx, 94, BONE); ctx.fillText('ISOLATION', 190, 910); ctx.fillStyle = SIGNAL; ctx.fillText('HOLDS', 190, 1010); caption(ctx, 'SIGNAL ' + String(Math.floor(lt * 10)).padStart(4, '0') + ' / EXIT ACCESS DENIED', 190, 1045);
  finish(ctx, t, S.alone, S.kaleido, true);
}

function sKaleido(ctx: Ctx, t: number) {
  const lt = t - S.kaleido; page(ctx, '28', 'ASSEMBLY / RETURN', 'COLOUR RETURNS IN PIECES', t); const k = pulse('kick', t, 8, 0.55); const cx = 960, cy = 585;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(lt * 0.22);
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; const r0 = 120 + ((i * 83 + lt * 240) % 400); const r1 = r0 + 160 + 45 * Math.sin(lt * 2 + i); rule(ctx, Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, i % 3 === 0 ? SIGNAL : BONE, i % 3 === 0 ? 2.5 : 1, i % 3 === 0 ? 0.8 : 0.22); }
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 88 + 14 * k, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = BONE; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); spark(ctx, cx, cy, 7 + 3 * k, 1.3 + k);
  display(ctx, 88, BONE); ctx.fillText('ASSEMBLY', 190, 900); ctx.fillStyle = SIGNAL; ctx.fillText('IN PROGRESS', 190, 1000); caption(ctx, 'RADIAL RETURN / FRAGMENTS 07 / COHERENCE RISING', 190, 1040); finish(ctx, t, S.kaleido, S.outsky);
}

function sOutSky(ctx: Ctx, t: number) {
  const lt = t - S.outsky; page(ctx, '29', 'WASH / OUTSIDE', 'REMOVE THE NOISE, KEEP THE SIGNAL', t, false); const wash = ease.inOutCubic(invLerp(S.outsky, S.outsky + 6.2, t));
  for (let i = 0; i < 7; i++) { const y = 390 + i * 55; rule(ctx, lerp(160 - i * 80, 300, wash), y, lerp(1760 + i * 80, 1620, wash), y + Math.sin(lt * 1.5 + i) * (1 - wash) * 18, RAINBOW[i % RAINBOW.length], 8 - i * 0.55, 0.68); }
  const scan = 260 + ((lt * 260) % 1400); rule(ctx, scan, 350, scan, 820, SIGNAL, 2, 0.7); spark(ctx, scan, 585, 6, 1.1); display(ctx, 86, INK); ctx.fillText('WASH', 190, 900); ctx.fillStyle = SIGNAL; ctx.fillText('CYCLE', 190, 1000); caption(ctx, 'NOISE 08% / SIGNAL 92% / WEATHER STABILITY RESTORED', 190, 1040, '#77716a'); finish(ctx, t, S.outsky, S.montage, true);
}

function sMontage(ctx: Ctx, t: number) {
  const lt = t - S.montage; page(ctx, '30', 'ARCHIVE / REVIEW', 'EVERY VERSION LEAVES A TRACE', t, false); const names = ['PRISM', 'LOSS', 'RECIPE', 'GATE', 'TRANSFER', 'OUTPUT', 'WASH', 'RETURN'];
  for (let i = 0; i < names.length; i++) { const col = i % 4, row = Math.floor(i / 4), x = 190 + col * 390, y = 400 + row * 200, active = i === Math.floor((lt * 0.9) % names.length); ctx.fillStyle = active ? 'rgba(255,77,18,0.1)' : 'rgba(10,10,11,0.035)'; ctx.fillRect(x, y, 300, 130); ctx.strokeStyle = active ? SIGNAL : INK; ctx.lineWidth = active ? 3 : 1; ctx.globalAlpha = active ? 1 : 0.42; ctx.strokeRect(x, y, 300, 130); display(ctx, 32, active ? SIGNAL : INK); ctx.fillText(names[i], x + 20, y + 58); caption(ctx, 'PLATE ' + String(i + 1).padStart(2, '0') + ' / ' + (active ? 'REVIEWING' : 'FILED'), x + 20, y + 102, active ? SIGNAL : '#77716a'); }
  rule(ctx, 190, 875, 1720, 875, INK, 2, 0.25); const px = 190 + ((lt * 320) % 1530); rule(ctx, px, 846, px, 904, SIGNAL, 4, 0.9); spark(ctx, px, 875, 5, 1.1); display(ctx, 84, INK); ctx.fillText('ARCHIVE', 190, 980); ctx.fillStyle = SIGNAL; ctx.fillText('COMPLETE', 650, 980); finish(ctx, t, S.montage, S.counter, true);
}

function sCounter(ctx: Ctx, t: number) {
  const lt = t - S.counter; page(ctx, '31', 'COUNT / RETURN', 'COUNT THE RETURNS', t); const hit = Math.floor(stepBeats(t, 3)) % 4; const value = String(Math.max(0, 3 - hit)).padStart(3, '0');
  display(ctx, 260, SIGNAL, 900); ctx.textAlign = 'center'; ctx.fillText(value, W / 2, 690); ctx.textAlign = 'left'; rule(ctx, 250, 760, 1670, 760, BONE, 2, 0.32);
  for (let i = 0; i < 7; i++) rule(ctx, 300 + i * 220, 810, 300 + i * 220, 910, i === hit ? SIGNAL : BONE, i === hit ? 6 : 2, i === hit ? 1 : 0.35);
  caption(ctx, 'RETURN INDEX ' + String(Math.floor(lt * 12)).padStart(4, '0') + ' / FINAL THREE HITS / HOLD', 250, 980); finish(ctx, t, S.counter, S.bookend);
}

function sBookend(ctx: Ctx, t: number) {
  const lt = t - S.bookend; ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H); grid(ctx, true); crop(ctx, BONE); const px = 900, py = 540; const settle = ease.inOutCubic(invLerp(S.bookend, 224.4, t)); const fade = 1 - smooth(invLerp(228.6, S.end, t));
  mono(ctx, 18, ASH); ctx.fillText('TRAINING MANUAL / PLATE 32', 110, 118); ctx.textAlign = 'right'; ctx.fillText('BOOKEND / FINAL SIGNAL', W - 110, 118); ctx.textAlign = 'left'; rule(ctx, 110, 148, W - 110, 148, BONE, 1.5, 0.45);
  for (let i = 0; i < 7; i++) { const y = py + (i - 3) * 52; rule(ctx, px + 55, py + (i - 3) * 4, lerp(W + 40, px + 140, settle), y, RAINBOW[i % RAINBOW.length], 2.5, 0.75 * fade); }
  const red = ease.outCubic(invLerp(S.bookend, 224.8, t)); rule(ctx, px - 45, py, lerp(px - 45, -40, red), py + 36 * red, SIGNAL, 3 + 2 * pulse('kick', t, 4, 0.3), 1.1 * fade);
  ctx.save(); ctx.translate(px, py); ctx.globalAlpha = fade; ctx.fillStyle = 'rgba(238,233,223,0.08)'; ctx.strokeStyle = BONE; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -112); ctx.lineTo(120, 76); ctx.lineTo(-120, 76); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  display(ctx, 68, BONE); ctx.textAlign = 'center'; ctx.globalAlpha = fade; ctx.fillText('RAINBOW FACTORY', W / 2, 820); ctx.textAlign = 'left'; caption(ctx, 'CLOUDSDALE WEATHER AUTHORITY / TRAINING REEL 01 / END OF REEL', 120, 958, ASH); caption(ctx, 'ONE SIGNAL REMAINS', 120, 1000, SIGNAL); if (fade < 1) { ctx.fillStyle = 'rgba(0,0,0,' + (1 - fade) + ')'; ctx.fillRect(0, 0, W, H); }
  void lt; void beatPulse; void H;
}

export const SCENES4_PDOOM: Scene[] = [
  { id: 'alone-pdoom', start: S.alone, end: S.kaleido, draw: sAlone },
  { id: 'kaleido-pdoom', start: S.kaleido, end: S.outsky, draw: sKaleido },
  { id: 'outsky-pdoom', start: S.outsky, end: S.montage, draw: sOutSky },
  { id: 'montage-pdoom', start: S.montage, end: S.counter, draw: sMontage },
  { id: 'counter-pdoom', start: S.counter, end: S.bookend, draw: sCounter },
  { id: 'bookend-pdoom', start: S.bookend, end: S.end, draw: sBookend },
];

void beatPulse;
