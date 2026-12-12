// Pdoom treatment for segment 2 (44.70 - 87.75 s).
// The original segment is kept in scenes2.ts as a visual reference; this
// module keeps the same beat cuts while changing the surface language.
import { A, beatAt, beatPulse, feat, pulse, stepBeats } from './data';
import { Ctx, FONT_DISPLAY, FONT_MONO, font } from './draw';
import { H, W, RAINBOW, clamp, ease, hash2, invLerp, lerp, smooth } from './util';
import type { Scene } from './scenes';

const INK = '#0a0a0b';
const GRAPHITE = '#5e5b57';
const ASH = '#9c978f';
const BONE = '#eee9df';
const SIGNAL = '#ff4d12';

const S = {
  line: 44.70,
  readout: 50.85,
  night: 57.00,
  fill: 63.15,
  delve: 64.686,
  myth: 67.34,
  city: 69.82,
  decor: 72.986,
  scale: 76.42,
  dash: 79.78,
  ask: 82.617,
  door: 85.677,
  end: 87.7475,
};

type RgbColor = string;

function mono(ctx: Ctx, size: number, color: string, weight = 400) {
  font(ctx, size, weight, FONT_MONO);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.textBaseline = 'alphabetic';
}

function display(ctx: Ctx, size: number, color: string, weight = 850) {
  font(ctx, size, weight, FONT_DISPLAY, 'condensed');
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.textBaseline = 'alphabetic';
}

function line(ctx: Ctx, color: string, width = 2, alpha = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha;
}

function grid(ctx: Ctx, dark = true) {
  ctx.save();
  ctx.strokeStyle = dark ? '#fff' : INK;
  ctx.lineWidth = 1;
  ctx.globalAlpha = dark ? 0.055 : 0.075;
  for (let x = 0; x <= W; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y <= H; y += 48) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.globalAlpha = dark ? 0.13 : 0.12;
  for (let x = 0; x <= W; x += 240) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y <= H; y += 240) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.restore();
}

function crop(ctx: Ctx, color: string, alpha = 0.42) {
  ctx.save();
  line(ctx, color, 2, alpha);
  const m = 54, l = 30;
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * l); ctx.lineTo(x, y); ctx.lineTo(x + sx * l, y); ctx.stroke();
  }
  ctx.restore();
}

function spark(ctx: Ctx, x: number, y: number, r = 5, intensity = 1, color = SIGNAL) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 9);
  g.addColorStop(0, color === SIGNAL ? `rgba(255,77,18,${0.7 * intensity})` : `rgba(255,255,255,${0.65 * intensity})`);
  g.addColorStop(0.3, color === SIGNAL ? `rgba(255,138,61,${0.25 * intensity})` : `rgba(255,255,255,${0.22 * intensity})`);
  g.addColorStop(1, color === SIGNAL ? 'rgba(255,77,18,0)' : 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r * 9, y - r * 9, r * 18, r * 18);
  ctx.fillStyle = color === SIGNAL ? '#fff1de' : color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function header(ctx: Ctx, plate: string, label: string) {
  mono(ctx, 18, ASH);
  ctx.globalAlpha = 0.85;
  ctx.fillText(`TRAINING MANUAL / PLATE ${plate}`, 110, 118);
  ctx.textAlign = 'right'; ctx.fillText(label, W - 110, 118); ctx.textAlign = 'left';
  line(ctx, BONE, 1.5, 0.45);
  ctx.beginPath(); ctx.moveTo(110, 148); ctx.lineTo(W - 110, 148); ctx.stroke();
  ctx.globalAlpha = 1;
}

function page(ctx: Ctx, plate: string, label: string, title: string, t: number, dark = true) {
  ctx.fillStyle = dark ? INK : '#eee9df'; ctx.fillRect(0, 0, W, H);
  grid(ctx, dark); crop(ctx, dark ? BONE : INK, 0.42);
  header(ctx, plate, label);
  mono(ctx, 18, dark ? GRAPHITE : '#77716a');
  ctx.fillText('A SMALL MANUAL FOR MAKING COLOUR DO SOMETHING USEFUL', 110, 190);
  display(ctx, 54, dark ? BONE : INK, 850);
  ctx.fillText(title, 110, 265);
  line(ctx, dark ? BONE : INK, 1, 0.35);
  ctx.beginPath(); ctx.moveTo(110, 294); ctx.lineTo(W - 110, 294); ctx.stroke();
  const pulseAmount = pulse('kick', t, 12, 0.45);
  if (pulseAmount > 0.2) {
    ctx.fillStyle = `rgba(255,77,18,${0.025 * pulseAmount})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function finish(ctx: Ctx, t: number, from: number, to: number, white = false) {
  const fi = 1 - smooth(invLerp(from, from + 0.24, t));
  if (fi > 0) { ctx.fillStyle = `rgba(0,0,0,${fi})`; ctx.fillRect(0, 0, W, H); }
  const fo = smooth(invLerp(to - 0.2, to, t));
  if (fo > 0) { ctx.fillStyle = white ? `rgba(255,255,255,${fo})` : `rgba(0,0,0,${fo})`; ctx.fillRect(0, 0, W, H); }
}

function labeledRule(ctx: Ctx, x: number, y: number, w: number, label: string, color = SIGNAL) {
  mono(ctx, 17, ASH); ctx.fillText(label, x, y - 16);
  line(ctx, color, 4, 0.95); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
  line(ctx, BONE, 1, 0.35); ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x + w, y + 16); ctx.stroke();
}

function drawBlock(ctx: Ctx, x: number, y: number, w: number, h: number, color: RgbColor, selected: boolean) {
  ctx.fillStyle = selected ? color : '#151516';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = selected ? color : '#6f6b66';
  ctx.lineWidth = selected ? 2.5 : 1.2;
  ctx.strokeRect(x, y, w, h);
  if (selected) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 10, y + 9, Math.min(42, w * 0.35), 7);
  }
}

function sLine(ctx: Ctx, t: number) {
  const lt = t - S.line;
  const sb = stepBeats(t, 7);
  const bp = beatPulse(t, 11);
  page(ctx, '07', 'CHROMATIZATION / LINE', 'THE LINE THAT MAKES A RAINBOW', t);

  const top = 370, laneH = 74, gap = 28, gate = 960, slot = 190;
  line(ctx, BONE, 1.5, 0.2);
  for (let lane = 0; lane < 5; lane++) {
    const y = top + lane * (laneH + gap);
    ctx.fillStyle = '#111112'; ctx.fillRect(190, y, 1540, laneH);
    ctx.strokeStyle = '#68635e'; ctx.lineWidth = 1; ctx.strokeRect(190, y, 1540, laneH);
    const dir = lane % 2 === 0 ? 1 : -1;
    for (let j = -2; j < 12; j++) {
      const raw = j + sb * dir;
      const x = 340 + raw * slot + (lane * 47) % slot;
      if (x < 165 || x > 1750) continue;
      const done = dir > 0 ? x > gate : x < gate;
      const color = RAINBOW[((j + lane) % RAINBOW.length + RAINBOW.length) % RAINBOW.length];
      drawBlock(ctx, x - 55, y + 14, 110, 46, done, done ? color : '#111112');
      if (!done) {
        ctx.strokeStyle = '#d3cec6'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y + 38, 17, Math.PI, 0); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 20, y + 38, 17, Math.PI, 0); ctx.stroke();
      }
    }
  }
  ctx.fillStyle = `rgba(255,77,18,${0.12 + 0.18 * bp})`;
  ctx.fillRect(gate - 30, 340, 60, 490);
  line(ctx, SIGNAL, 3 + 4 * bp, 0.9); ctx.beginPath(); ctx.moveTo(gate, 340); ctx.lineTo(gate, 830); ctx.stroke();
  spark(ctx, gate, 585, 5 + 3 * bp, 1 + bp);
  mono(ctx, 19, ASH); ctx.fillText('RAW CLOUD', 190, 884); ctx.textAlign = 'center'; ctx.fillText('SPLIT', gate, 884); ctx.textAlign = 'right'; ctx.fillText('COLOUR UNITS', 1730, 884); ctx.textAlign = 'left';
  labeledRule(ctx, 190, 934, 690, 'ONE INPUT', SIGNAL);
  labeledRule(ctx, 1040, 934, 690, 'SIX OUTPUTS', BONE);
  mono(ctx, 17, ASH); ctx.fillText(`PASS ${String(Math.floor(lt * 12) % 1000).padStart(3, '0')}  /  GATE PHASE ${(sb % 1).toFixed(2)}`, 110, 1000);
  finish(ctx, t, S.line, S.readout);
}

function sReadout(ctx: Ctx, t: number) {
  const lt = t - S.readout;
  const bp = beatPulse(t, 10);
  page(ctx, '08', 'OUTPUT / READOUT', 'SPECTRAL OUTPUT MONITOR', t);
  const scopeY = 445;
  line(ctx, BONE, 1.5, 0.35); ctx.beginPath(); ctx.moveTo(150, scopeY); ctx.lineTo(1770, scopeY); ctx.stroke();
  ctx.beginPath();
  for (let x = 150; x <= 1770; x += 8) {
    const v = feat('rms', t - (1 - (x - 150) / 1620) * 2.4);
    const y = scopeY - v * (135 + 35 * Math.sin(x * 0.03 + lt * 8));
    x === 150 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.strokeStyle = SIGNAL; ctx.lineWidth = 3; ctx.stroke();
  spark(ctx, 1770, scopeY - feat('rms', t) * 150, 5, 1 + bp);

  const names = ['LOW', 'MID', 'HIGH', 'VOCAL', 'DRUMS', 'BASS'];
  const features = ['low', 'mid', 'high', 'vocal', 'drums', 'bass'] as const;
  const barW = 170, gap = 34, x0 = (W - (barW * 6 + gap * 5)) / 2, base = 930, max = 350;
  for (let i = 0; i < 6; i++) {
    const x = x0 + i * (barW + gap), v = clamp(feat(features[i], t) * 1.15), lit = Math.round(v * 12);
    for (let j = 0; j < 12; j++) {
      const y = base - (j + 1) * 26;
      ctx.fillStyle = j < lit ? RAINBOW[i] : 'rgba(255,255,255,0.055)';
      ctx.fillRect(x, y + 4, barW, 18);
    }
    ctx.fillStyle = '#fff'; ctx.fillRect(x, base - Math.round(clamp(v) * 12) * 26, barW, 4);
    mono(ctx, 19, RAINBOW[i]); ctx.textAlign = 'center'; ctx.fillText(names[i], x + barW / 2, base + 42);
  }
  ctx.textAlign = 'left'; mono(ctx, 18, ASH); ctx.fillText('LUMINANCE', 150, 342);
  display(ctx, 72, BONE, 750); ctx.textAlign = 'right'; ctx.fillText(`${Math.floor(1000000 + lt * 187311 + feat('rms', t) * 9999).toLocaleString('en-US')} lm`, 1770, 342); ctx.textAlign = 'left';
  mono(ctx, 17, ASH); ctx.fillText('SIX BANDS / ONE QUOTA / NO WASTE', 110, 1000);
  finish(ctx, t, S.readout, S.night);
}

function sNight(ctx: Ctx, t: number) {
  const lt = t - S.night;
  const bp = beatPulse(t, 9);
  page(ctx, '09', 'SOURCE / NIGHT SHIFT', 'THE FACTORY DOES NOT SLEEP', t);
  const cx = 960, cy = 630;
  line(ctx, BONE, 1, 0.16);
  for (let r = 120; r < 600; r += 80) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); }
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6 + lt * 0.03;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 100, cy + Math.sin(a) * 100); ctx.lineTo(cx + Math.cos(a) * 650, cy + Math.sin(a) * 650); ctx.stroke();
  }
  const route = 520 + 70 * Math.sin(lt * 2.4);
  line(ctx, SIGNAL, 4, 0.95); ctx.beginPath(); ctx.moveTo(260, 792); ctx.bezierCurveTo(500, 600, 660, 705, 880, 600); ctx.bezierCurveTo(1080, 500, 1220, 640, 1660, 380); ctx.stroke();
  const sx = lerp(260, 1660, smooth((lt % 6.2) / 6.2));
  const sy = 792 - (sx - 260) * 0.29 + Math.sin((sx - 260) * 0.012 + lt) * 65;
  spark(ctx, sx, sy, 7 + 4 * bp, 1.1 + bp);
  ctx.fillStyle = '#161617'; ctx.fillRect(1480, 480, 260, 214); ctx.strokeStyle = '#8b857e'; ctx.lineWidth = 2; ctx.strokeRect(1480, 480, 260, 214);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i === 4 ? SIGNAL : '#4f4b47'; ctx.fillRect(1510, 518 + i * 28, 180 - i * 23, 8); }
  mono(ctx, 18, ASH); ctx.fillText('SIGNAL ROUTE / 02:17', 1510, 738); ctx.fillText('SOURCE TRACE', 260, 870);
  display(ctx, 86, BONE, 850); ctx.fillText('NIGHT SHIFT', 260, 950);
  mono(ctx, 17, ASH); ctx.fillText(`BEACON ${String(Math.floor(route)).padStart(4, '0')}  /  LOAD ${(feat('low', t) * 100).toFixed(1)}%`, 260, 1000);
  finish(ctx, t, S.night, S.fill);
}

function sFill(ctx: Ctx, t: number) {
  const lt = t - S.fill;
  const bp = beatPulse(t, 16);
  page(ctx, '10', 'PRESSURE / FILL', 'A SMALL SURGE IN THE LINE', t);
  const stamp = Math.floor(lt * 19);
  for (let i = 0; i < 16; i++) {
    const x = 170 + ((i * 109 + stamp * 37) % 1500), y = 360 + ((i * 71 + stamp * 19) % 430);
    ctx.save(); ctx.translate(x, y); ctx.rotate((hash2(i, stamp) - 0.5) * 0.22);
    ctx.strokeStyle = i % 3 === 0 ? SIGNAL : '#c9c3bb'; ctx.lineWidth = i % 3 === 0 ? 4 : 1.5; ctx.strokeRect(-58, -26, 116, 52);
    mono(ctx, 14, i % 3 === 0 ? SIGNAL : ASH); ctx.textAlign = 'center'; ctx.fillText(i % 3 === 0 ? 'SPIKE' : 'PASS', 0, 5);
    ctx.restore();
  }
  display(ctx, 160 + 20 * bp, SIGNAL, 900); ctx.textAlign = 'center'; ctx.fillText('PRESSURE', W / 2, 710); ctx.textAlign = 'left';
  line(ctx, BONE, 2, 0.5); ctx.beginPath(); ctx.moveTo(220, 790); ctx.lineTo(1700, 790); ctx.stroke();
  mono(ctx, 19, ASH); ctx.fillText('FILL / RESET / CONTINUE', 220, 850); ctx.textAlign = 'right'; ctx.fillText(`T+${lt.toFixed(3)}  //  ${Math.floor(bp * 100)}%`, 1700, 850); ctx.textAlign = 'left';
  finish(ctx, t, S.fill, S.delve);
}

function ringDiagram(ctx: Ctx, cx: number, cy: number, radius: number, rings: number, phase: number, color = BONE) {
  line(ctx, color, 1.5, 0.5);
  for (let i = 0; i < rings; i++) {
    const r = radius * (i + 1) / rings;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const a = phase + i * Math.PI * 2 / 7;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30); ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius); ctx.stroke();
  }
  ctx.fillStyle = SIGNAL; ctx.beginPath(); ctx.arc(cx + Math.cos(phase) * radius, cy + Math.sin(phase) * radius, 7, 0, Math.PI * 2); ctx.fill();
}

function sDelve(ctx: Ctx, t: number) {
  const lt = t - S.delve;
  page(ctx, '11', 'PHILOSOPHY / DEPTH', 'RAINBOW PHILOSOPHY', t);
  ringDiagram(ctx, 550, 615, 270, 6, lt * 0.8);
  display(ctx, 86, BONE, 850); ctx.fillText('DEPTH', 1010, 500); ctx.fillText('BEYOND', 1010, 610); ctx.fillText('THE MYTH', 1010, 720);
  labeledRule(ctx, 1010, 810, 580, 'INPUT  >  BELIEF  >  OUTPUT');
  mono(ctx, 18, ASH); ctx.fillText('THE MACHINE IS SIMPLE. THE STORY IS NOT.', 1010, 900);
  finish(ctx, t, S.delve, S.myth);
}

function sMyth(ctx: Ctx, t: number) {
  const lt = t - S.myth;
  page(ctx, '12', 'CLOUDSDALE / MYTH', 'A MYTH IS A MAP WITH THE LABELS REMOVED', t);
  ringDiagram(ctx, 550, 635, 250, 5, -lt * 0.55, '#bdb6ad');
  const points = Array.from({ length: 9 }, (_, i) => ({ x: 1000 + hash2(i, 41) * 680, y: 390 + hash2(i, 42) * 380 }));
  line(ctx, BONE, 1.5, 0.35);
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    ctx.fillStyle = i % 4 === 0 ? SIGNAL : BONE; ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
  });
  mono(ctx, 18, ASH); ctx.fillText('CLOUDSDALE / ORIGIN POINTS', 1000, 870);
  display(ctx, 70, SIGNAL, 850); ctx.fillText('MYTHOLOGY', 1000, 970);
  finish(ctx, t, S.myth, S.city);
}

function sCity(ctx: Ctx, t: number) {
  const lt = t - S.city;
  page(ctx, '13', 'CITY / MISJUDGEMENT', 'THE FLOATING CITY IS A GRID', t);
  const base = 850, x0 = 250, colW = 155, gap = 42;
  line(ctx, BONE, 1, 0.35);
  for (let i = 0; i < 7; i++) {
    const x = x0 + i * (colW + gap), h = 210 + hash2(i, 11) * 280 + Math.sin(lt * 1.6 + i) * 20;
    ctx.fillStyle = '#141415'; ctx.fillRect(x, base - h, colW, h);
    ctx.strokeStyle = i === 3 ? SIGNAL : '#8e8881'; ctx.lineWidth = i === 3 ? 3 : 1.5; ctx.strokeRect(x, base - h, colW, h);
    for (let y = base - h + 32; y < base - 20; y += 46) { ctx.fillStyle = i % 2 ? '#9c978f' : SIGNAL; ctx.globalAlpha = i === 3 ? 0.9 : 0.38; ctx.fillRect(x + 24, y, colW - 48, 8); }
    ctx.globalAlpha = 1; mono(ctx, 17, i === 3 ? SIGNAL : ASH); ctx.textAlign = 'center'; ctx.fillText(String(i + 1).padStart(2, '0'), x + colW / 2, base + 35);
  }
  ctx.textAlign = 'left'; labeledRule(ctx, 250, 940, 1370, 'ELEVATION / PERCEPTION', SIGNAL);
  mono(ctx, 17, ASH); ctx.fillText('THE HIGHER IT FLOATS, THE EASIER IT IS TO MISREAD', 250, 1010);
  finish(ctx, t, S.city, S.decor);
}

function sDecor(ctx: Ctx, t: number) {
  const lt = t - S.decor;
  page(ctx, '14', 'DECOR / SURFACE', 'BEAUTY IS A REPEATED SIGNAL', t);
  const phase = lt * 0.9;
  for (let y = 365; y < 850; y += 96) {
    for (let x = 210; x < 1740; x += 128) {
      const a = phase + x * 0.006 + y * 0.003;
      ctx.save(); ctx.translate(x + Math.sin(a) * 8, y + Math.cos(a) * 6); ctx.rotate(Math.sin(a) * 0.18);
      ctx.strokeStyle = ((x / 128 + y / 96) | 0) % 7 === 0 ? SIGNAL : '#bcb4aa'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-35, 0); ctx.quadraticCurveTo(0, -28, 35, 0); ctx.quadraticCurveTo(0, 28, -35, 0); ctx.stroke();
      ctx.restore();
    }
  }
  ctx.fillStyle = 'rgba(10,10,11,0.82)'; ctx.fillRect(300, 470, 1320, 240);
  display(ctx, 86, BONE, 850); ctx.textAlign = 'center'; ctx.fillText('DECORATION', W / 2, 575); ctx.fillStyle = SIGNAL; ctx.fillText('IS DATA', W / 2, 675); ctx.textAlign = 'left';
  mono(ctx, 18, ASH); ctx.fillText('PATTERN / RHYTHM / REASSURANCE', 300, 790);
  finish(ctx, t, S.decor, S.scale);
}

function sScale(ctx: Ctx, t: number) {
  const lt = t - S.scale;
  page(ctx, '15', 'STABILITY / SCALE', 'THE SCALE OF WEATHER', t);
  const y = 610, x0 = 220, x1 = 1700;
  line(ctx, BONE, 2, 0.65); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  for (let i = 0; i <= 14; i++) {
    const x = lerp(x0, x1, i / 14), h = i % 2 === 0 ? 56 : 28;
    line(ctx, i === 7 ? SIGNAL : BONE, i === 7 ? 4 : 1.5, i === 7 ? 1 : 0.6); ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x, y + h); ctx.stroke();
    mono(ctx, 16, i === 7 ? SIGNAL : ASH); ctx.textAlign = 'center'; ctx.fillText(String(i * 5).padStart(2, '0'), x, y + 94);
  }
  ctx.textAlign = 'left';
  const marker = x0 + ((lt * 280) % (x1 - x0)); spark(ctx, marker, y, 7, 1.2);
  labeledRule(ctx, 220, 390, 520, 'MINIMUM'); labeledRule(ctx, 1180, 390, 520, 'STABLE', SIGNAL);
  display(ctx, 92, BONE, 850); ctx.fillText('WEATHER', 220, 850); ctx.fillStyle = SIGNAL; ctx.fillText('STABILITY', 220, 960);
  finish(ctx, t, S.scale, S.dash);
}

function sDash(ctx: Ctx, t: number) {
  const lt = t - S.dash;
  page(ctx, '16', 'ROUTE / DASH', 'A LINE CAN CARRY A CITY', t);
  const y = 575;
  line(ctx, BONE, 1, 0.35); ctx.beginPath(); ctx.moveTo(170, y); ctx.lineTo(1750, y); ctx.stroke();
  const dash = 120, offset = (lt * 240) % (dash * 2);
  for (let x = 170 - offset; x < 1750; x += dash * 2) { line(ctx, SIGNAL, 5, 0.95); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dash, y); ctx.stroke(); }
  const px = 170 + ((lt * 370) % 1580);
  spark(ctx, px, y, 8, 1.3);
  for (let i = 0; i < 5; i++) { line(ctx, BONE, 1, 0.22); ctx.beginPath(); ctx.moveTo(px - 180 - i * 55, y - 90 - i * 18); ctx.lineTo(px - 180 - i * 55, y + 90 + i * 18); ctx.stroke(); }
  display(ctx, 100, BONE, 850); ctx.fillText('CLOUDSDALE', 180, 820); ctx.fillStyle = SIGNAL; ctx.fillText('ROUTE', 180, 940);
  mono(ctx, 17, ASH); ctx.fillText('LATENCY 00.04 / STABILITY 99.97 / DESTINATION UNKNOWN', 180, 1000);
  finish(ctx, t, S.dash, S.ask);
}

function sAsk(ctx: Ctx, t: number) {
  const lt = t - S.ask;
  page(ctx, '17', 'QUERY / RESPONSE', 'HOW, YOU ASK?', t);
  const k = pulse('kick', t, 12, 0.4);
  display(ctx, 410 + 18 * k, SIGNAL, 900); ctx.textAlign = 'center'; ctx.fillText('?', 600, 760); ctx.textAlign = 'left';
  line(ctx, BONE, 2, 0.55); ctx.beginPath(); ctx.moveTo(900, 430); ctx.lineTo(900, 850); ctx.stroke();
  display(ctx, 72, BONE, 850); ctx.fillText('THE ANSWER', 1020, 560); ctx.fillText('IS A PLACE', 1020, 660); ctx.fillStyle = SIGNAL; ctx.fillText('WITH A DOOR', 1020, 760);
  mono(ctx, 17, ASH); ctx.fillText(`QUERY ${String(Math.floor(lt * 10)).padStart(4, '0')} / RESPONSE PENDING`, 1020, 860);
  finish(ctx, t, S.ask, S.door);
}

function sDoor(ctx: Ctx, t: number) {
  const lt = t - S.door;
  const open = smooth(invLerp(S.door + 0.72, S.end - 0.22, t));
  const bp = beatPulse(t, 10);
  page(ctx, '18', 'FACILITY / ENTRY', 'A SIMPLE FACILITY', t);
  const dx = 960, top = 370, bottom = 930, width = 560;
  ctx.fillStyle = '#121214'; ctx.fillRect(dx - width / 2, top, width, bottom - top);
  ctx.strokeStyle = BONE; ctx.lineWidth = 3; ctx.strokeRect(dx - width / 2, top, width, bottom - top);
  ctx.fillStyle = `rgba(255,77,18,${0.18 + 0.3 * bp})`; ctx.fillRect(dx - 4, top, 8, bottom - top);
  const half = width / 2 * (1 - open);
  ctx.fillStyle = '#252124'; ctx.fillRect(dx - width / 2, top, half, bottom - top); ctx.fillRect(dx + width / 2 - half, top, half, bottom - top);
  ctx.strokeStyle = SIGNAL; ctx.lineWidth = 4; ctx.strokeRect(dx - width / 2 + 18, top + 18, width - 36, bottom - top - 36);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i === 2 ? SIGNAL : '#726b65'; ctx.fillRect(dx - 95 + i * 42, 465, 22, 22); }
  spark(ctx, dx, top + 90, 5 + 3 * bp, 1 + bp);
  display(ctx, 82, BONE, 850); ctx.textAlign = 'center'; ctx.fillText('ENTRY', dx, 104); ctx.textAlign = 'left';
  mono(ctx, 18, ASH); ctx.fillText('NEXT PLATE / INTERIOR PROCESSING', 180, 1000); ctx.textAlign = 'right'; ctx.fillText(open > 0.5 ? 'OPEN' : 'LOCKED', 1740, 1000); ctx.textAlign = 'left';
  const white = smooth(invLerp(S.end - 0.28, S.end, t));
  if (white > 0) { ctx.fillStyle = `rgba(255,255,255,${white})`; ctx.fillRect(0, 0, W, H); }
  void lt;
}

export const SCENES2_PDOOM: Scene[] = [
  { id: 'line-pdoom', start: S.line, end: S.readout, draw: sLine },
  { id: 'readout-pdoom', start: S.readout, end: S.night, draw: sReadout },
  { id: 'night-pdoom', start: S.night, end: S.fill, draw: sNight },
  { id: 'fill-pdoom', start: S.fill, end: S.delve, draw: sFill },
  { id: 'delve-pdoom', start: S.delve, end: S.myth, draw: sDelve },
  { id: 'myth-pdoom', start: S.myth, end: S.city, draw: sMyth },
  { id: 'city-pdoom', start: S.city, end: S.decor, draw: sCity },
  { id: 'decor-pdoom', start: S.decor, end: S.scale, draw: sDecor },
  { id: 'scale-pdoom', start: S.scale, end: S.dash, draw: sScale },
  { id: 'dash-pdoom', start: S.dash, end: S.ask, draw: sDash },
  { id: 'ask-pdoom', start: S.ask, end: S.door, draw: sAsk },
  { id: 'door-pdoom', start: S.door, end: S.end, draw: sDoor },
];

void A; void H; void ease; void smooth;
