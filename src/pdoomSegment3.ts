// Pdoom treatment for segment 3 (87.7475 - 161.5445 s).
// The old factory scenes remain in scenes3.ts as a reference; this module
// carries the same cut points into the manual / control-room visual system.
import { A, beatAt, beatPulse, feat, pulse, stepBeats } from './data';
import { Ctx, FONT_DISPLAY, FONT_MONO, font } from './draw';
import { H, W, RAINBOW, clamp, ease, hash2, invLerp, lerp, smooth } from './util';
import type { Scene } from './scenes';

const INK = '#0a0a0b';
const GRAPHITE = '#5e5b57';
const ASH = '#9c978f';
const BONE = '#eee9df';
const SIGNAL = '#ff4d12';
const BLUE = '#63b4d8';

const S = {
  hall: 87.7475,
  gate: 93.90,
  posters: 100.05,
  gate2: 106.20,
  tunnel: 112.3465,
  seq: 124.65,
  vortex: 136.95,
  overload: 149.25,
  end: 161.5445,
};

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

function rule(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color = BONE, width = 1, alpha = 1) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.restore();
}

function grid(ctx: Ctx, dark = true) {
  ctx.save();
  ctx.strokeStyle = dark ? '#fff' : INK;
  ctx.lineWidth = 1;
  ctx.globalAlpha = dark ? 0.055 : 0.07;
  for (let x = 0; x <= W; x += 48) { rule(ctx, x, 0, x, H, dark ? '#fff' : INK, 1, ctx.globalAlpha); }
  for (let y = 0; y <= H; y += 48) { rule(ctx, 0, y, W, y, dark ? '#fff' : INK, 1, ctx.globalAlpha); }
  ctx.globalAlpha = dark ? 0.13 : 0.12;
  for (let x = 0; x <= W; x += 240) { rule(ctx, x, 0, x, H, dark ? '#fff' : INK, 1, ctx.globalAlpha); }
  for (let y = 0; y <= H; y += 240) { rule(ctx, 0, y, W, y, dark ? '#fff' : INK, 1, ctx.globalAlpha); }
  ctx.restore();
}

function crop(ctx: Ctx, color: string, alpha = 0.42) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.globalAlpha = alpha;
  const m = 54, l = 30;
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]] as const) {
    ctx.beginPath(); ctx.moveTo(x, y + sy * l); ctx.lineTo(x, y); ctx.lineTo(x + sx * l, y); ctx.stroke();
  }
  ctx.restore();
}

function spark(ctx: Ctx, x: number, y: number, r = 5, intensity = 1, color = SIGNAL) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 9);
  g.addColorStop(0, color === SIGNAL ? `rgba(255,77,18,${0.7 * intensity})` : `rgba(99,180,216,${0.6 * intensity})`);
  g.addColorStop(0.35, color === SIGNAL ? `rgba(255,138,61,${0.25 * intensity})` : `rgba(99,180,216,${0.2 * intensity})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r * 9, y - r * 9, r * 18, r * 18);
  ctx.fillStyle = color === SIGNAL ? '#fff1de' : color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function header(ctx: Ctx, plate: string, label: string, dark = true) {
  mono(ctx, 18, dark ? ASH : '#77716a');
  ctx.globalAlpha = 0.85;
  ctx.fillText(`TRAINING MANUAL / PLATE ${plate}`, 110, 118);
  ctx.textAlign = 'right'; ctx.fillText(label, W - 110, 118); ctx.textAlign = 'left';
  rule(ctx, 110, 148, W - 110, 148, dark ? BONE : INK, 1.5, 0.45);
  ctx.globalAlpha = 1;
}

function page(ctx: Ctx, plate: string, label: string, title: string, t: number, dark = true) {
  ctx.fillStyle = dark ? INK : '#eee9df'; ctx.fillRect(0, 0, W, H);
  grid(ctx, dark); crop(ctx, dark ? BONE : INK);
  header(ctx, plate, label, dark);
  mono(ctx, 18, dark ? GRAPHITE : '#77716a');
  ctx.fillText('A SMALL MANUAL FOR MAKING COLOUR DO SOMETHING USEFUL', 110, 190);
  display(ctx, 54, dark ? BONE : INK); ctx.fillText(title, 110, 265);
  rule(ctx, 110, 294, W - 110, 294, dark ? BONE : INK, 1, 0.35);
  const k = pulse('kick', t, 12, 0.45);
  if (k > 0.2) { ctx.fillStyle = `rgba(255,77,18,${0.025 * k})`; ctx.fillRect(0, 0, W, H); }
}

function finish(ctx: Ctx, t: number, from: number, to: number, white = false) {
  const fi = 1 - smooth(invLerp(from, from + 0.24, t));
  if (fi > 0) { ctx.fillStyle = `rgba(0,0,0,${fi})`; ctx.fillRect(0, 0, W, H); }
  const fo = smooth(invLerp(to - 0.2, to, t));
  if (fo > 0) { ctx.fillStyle = white ? `rgba(255,255,255,${fo})` : `rgba(0,0,0,${fo})`; ctx.fillRect(0, 0, W, H); }
}

function label(ctx: Ctx, text: string, x: number, y: number, color = ASH, align: CanvasTextAlign = 'left') {
  mono(ctx, 16, color); ctx.textAlign = align; ctx.fillText(text, x, y); ctx.textAlign = 'left';
}

// C1a. HALL — the old neon corridor becomes an indexed interior plate.
function sHall(ctx: Ctx, t: number) {
  const lt = t - S.hall;
  page(ctx, '19', 'FACILITY / INTERIOR', 'THE FACTORY IS A SERIES OF CHECKS', t);
  const k = pulse('kick', t, 8, 0.45);
  const vx = 960, vy = 545;
  for (let i = -8; i <= 8; i++) {
    rule(ctx, vx + i * 68, 990, vx + i * 18, vy, i === 0 ? SIGNAL : BONE, i === 0 ? 2.5 : 1, i === 0 ? 0.8 : 0.22);
    rule(ctx, vx + i * 68, 360, vx + i * 18, vy, i === 0 ? SIGNAL : BONE, i === 0 ? 2.5 : 1, i === 0 ? 0.8 : 0.22);
  }
  for (let i = 0; i < 8; i++) {
    const z = (i + ((lt * 0.8) % 1)) / 8;
    const y = lerp(vy + 14, 995, z * z);
    const half = lerp(18, 760, z);
    rule(ctx, vx - half, y, vx + half, y, BONE, 1.5, 0.16 + z * 0.16);
  }
  for (let i = 0; i < 7; i++) {
    const x = 205 + i * 250;
    const h = 155 + (i % 3) * 42;
    ctx.strokeStyle = i === 3 ? SIGNAL : BONE; ctx.lineWidth = i === 3 ? 3 : 1.5; ctx.globalAlpha = 0.65;
    ctx.strokeRect(x, 520 - h / 2, 116, h);
    ctx.globalAlpha = 0.28;
    for (let j = 0; j < 5; j++) rule(ctx, x + 15, 530 - h / 2 + j * 28, x + 101, 530 - h / 2 + j * 28, j === 2 && i === 3 ? SIGNAL : BONE, 2, 0.7);
    label(ctx, `VAT-${String(i + 1).padStart(2, '0')}`, x + 58, 730 + (i % 2) * 28, i === 3 ? SIGNAL : ASH, 'center');
  }
  const scan = 180 + ((lt * 360) % 1560);
  rule(ctx, scan, 330, scan, 870, SIGNAL, 2, 0.6 + 0.25 * k);
  spark(ctx, scan, 545, 6 + 3 * k, 1.1 + k);
  display(ctx, 76, BONE); ctx.fillText('INTERIOR', 190, 900); ctx.fillStyle = SIGNAL; ctx.fillText('INDEX', 190, 980);
  label(ctx, 'ENTRY VERIFIED / ROUTE UNKNOWN / KEEP MOVING', 190, 1020);
  finish(ctx, t, S.hall, S.gate);
}

// C1b. GATE — a mechanical decision tree, rendered like a calibration plate.
function sGate(ctx: Ctx, t: number) {
  const lt = t - S.gate;
  page(ctx, '20', 'CONTROL / GATE', 'NOTHING PASSES UNCOUNTED', t);
  const cols = ['IDENTITY', 'WEIGHT', 'COLOUR', 'MEMORY', 'EXIT'];
  const active = Math.floor(clamp(lt / (S.posters - S.gate), 0, 0.999) * cols.length);
  cols.forEach((name, i) => {
    const x = 190 + i * 330;
    const hot = i === active;
    ctx.fillStyle = hot ? 'rgba(255,77,18,0.08)' : 'rgba(255,255,255,0.025)';
    ctx.fillRect(x, 430, 250, 360);
    ctx.strokeStyle = hot ? SIGNAL : BONE; ctx.lineWidth = hot ? 3 : 1; ctx.globalAlpha = hot ? 1 : 0.5; ctx.strokeRect(x, 430, 250, 360);
    display(ctx, 28, hot ? SIGNAL : BONE, 800); ctx.fillText(name, x + 22, 478);
    for (let j = 0; j < 7; j++) {
      const y = 535 + j * 34;
      rule(ctx, x + 24, y, x + 208, y, hot && j === 3 ? SIGNAL : BONE, hot && j === 3 ? 4 : 2, hot && j === 3 ? 1 : 0.35);
      ctx.strokeStyle = hot && j === 3 ? SIGNAL : ASH; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.55;
      ctx.strokeRect(x + 218, y - 9, 16, 16);
    }
    label(ctx, hot ? 'ACTIVE' : 'STANDBY', x + 22, 846, hot ? SIGNAL : ASH);
  });
  const y = 895;
  rule(ctx, 190, y, 1720, y, BONE, 1, 0.32);
  const px = 190 + ((lt * 500) % 1530);
  rule(ctx, px, y - 35, px, y + 35, SIGNAL, 4, 0.9); spark(ctx, px, y, 5, 1.2);
  label(ctx, 'PASS  /  PASS  /  PASS  /  HOLD  /  PASS', 190, 960, ASH);
  finish(ctx, t, S.gate, S.posters);
}

// C1c. POSTERS — fragments of the original lyrics become evidence tags.
function sPosters(ctx: Ctx, t: number) {
  const lt = t - S.posters;
  page(ctx, '21', 'ARCHIVE / EVIDENCE', 'FEAR IS A REPEATABLE PATTERN', t);
  const words = ['NICE', 'HORROR', 'PEGASUS', 'CLOUD', 'SOUL', 'COLOUR', 'FATE', 'MACHINE', 'TEETH', 'MEMORY', 'SIGNAL', 'EXIT'];
  for (let i = 0; i < words.length; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 190 + col * 385, y = 390 + row * 158;
    const on = (i + Math.floor(lt * 5)) % words.length < 4;
    ctx.fillStyle = on ? 'rgba(255,77,18,0.06)' : 'rgba(255,255,255,0.025)'; ctx.fillRect(x, y, 300, 112);
    ctx.strokeStyle = on ? SIGNAL : BONE; ctx.lineWidth = on ? 2 : 1; ctx.globalAlpha = on ? 0.9 : 0.35; ctx.strokeRect(x, y, 300, 112);
    display(ctx, 38, on ? SIGNAL : BONE, 850); ctx.fillText(words[i], x + 20, y + 62);
    label(ctx, `${String(i + 1).padStart(2, '0')} / ${on ? 'RECURRING' : 'QUIET'}`, x + 20, y + 94, on ? SIGNAL : ASH);
  }
  const sweep = ease.inOutCubic((Math.sin(lt * 1.8) + 1) * 0.5);
  rule(ctx, 160 + sweep * 1600, 342, 160 + sweep * 1600, 930, SIGNAL, 2, 0.45);
  display(ctx, 92, BONE); ctx.fillText('EVIDENCE', 190, 970); ctx.fillStyle = SIGNAL; ctx.fillText('REPEATS', 715, 970);
  finish(ctx, t, S.posters, S.gate2);
}

// C1d. GATE 2 — a single line holds the whole system together.
function sGate2(ctx: Ctx, t: number) {
  const lt = t - S.gate2;
  page(ctx, '22', 'CONTROL / EXCLUSION', 'NO SOUL GETS THROUGH', t);
  const y0 = 570;
  for (let i = 0; i < 9; i++) {
    const y = y0 - 220 + i * 55;
    const open = i === 4;
    rule(ctx, 180, y, 1740, y, open ? SIGNAL : BONE, open ? 5 : 1.5, open ? 0.95 : 0.24);
    for (let x = 230; x < 1730; x += 180) {
      ctx.strokeStyle = open ? SIGNAL : ASH; ctx.lineWidth = open ? 3 : 1; ctx.globalAlpha = open ? 0.55 : 0.24;
      ctx.beginPath(); ctx.moveTo(x, y - 13); ctx.lineTo(x + 38, y + 13); ctx.lineTo(x + 76, y - 13); ctx.stroke();
    }
    label(ctx, open ? 'ACTIVE ROUTE' : `LOCK ${String(i + 1).padStart(2, '0')}`, 180, y - 18, open ? SIGNAL : ASH);
  }
  const px = 180 + ((lt * 420) % 1560);
  spark(ctx, px, y0, 7, 1.3);
  display(ctx, 88, BONE); ctx.fillText('EXCLUSION', 190, 855); ctx.fillStyle = SIGNAL; ctx.fillText('PROTOCOL', 190, 950);
  label(ctx, 'THE LINE IS NOT A WALL / THE LINE IS A DECISION', 190, 1000);
  finish(ctx, t, S.gate2, S.tunnel);
}

// C1e. TUNNEL — the drop is a controlled transfer, not a neon ride.
function sTunnel(ctx: Ctx, t: number) {
  const lt = t - S.tunnel;
  page(ctx, '23', 'TRANSFER / DROP', 'TRANSFER WITHOUT RELEASE', t);
  const k = pulse('kick', t, 8, 0.8);
  const cx = 960, cy = 590;
  ctx.save(); ctx.translate(cx, cy);
  const rot = lt * 0.3 + stepBeats(t, 8) * 0.06;
  for (let i = 0; i < 28; i++) {
    const a = rot + (i / 28) * Math.PI * 2;
    const r0 = 110 + ((i * 49 + lt * 260) % 500);
    const r1 = r0 + 90 + 80 * k;
    rule(ctx, Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, i % 7 === 0 ? SIGNAL : BONE, i % 7 === 0 ? 3 : 1.5, i % 7 === 0 ? 0.8 : 0.24);
  }
  for (let i = 0; i < 7; i++) {
    ctx.strokeStyle = i === 3 ? SIGNAL : BONE; ctx.lineWidth = i === 3 ? 4 : 1.5; ctx.globalAlpha = i === 3 ? 0.9 : 0.27;
    ctx.beginPath(); ctx.arc(0, 0, 130 + i * 70 + 18 * Math.sin(lt + i), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#111113'; ctx.beginPath(); ctx.arc(0, 0, 96 + 20 * k, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = SIGNAL; ctx.lineWidth = 5; ctx.stroke();
  ctx.restore();
  spark(ctx, cx, cy, 8 + 5 * k, 1.5 + k);
  display(ctx, 92, BONE); ctx.fillText('TRANSFER', 190, 900); ctx.fillStyle = SIGNAL; ctx.fillText('LOCKED', 190, 1000);
  label(ctx, 'DROP EVENT / CONTAINMENT MAINTAINED / OUTPUT DELAYED', 190, 1040);
  finish(ctx, t, S.tunnel, S.seq);
}

// C1f. SEQ — replace the old colourful dashboard with a production ledger.
function sSeq(ctx: Ctx, t: number) {
  const lt = t - S.seq;
  page(ctx, '24', 'SEQUENCE / LEDGER', 'THE MACHINE REMEMBERS EVERY COLOUR', t, false);
  const heads = ['PASS', 'INPUT', 'FILTER', 'OUTPUT', 'STATUS'];
  const rows = ['A-0912', 'A-0913', 'A-0914', 'A-0915', 'A-0916', 'A-0917', 'A-0918'];
  heads.forEach((h, i) => { display(ctx, 23, i === 4 ? '#77716a' : INK, 800); ctx.fillText(h, 240 + i * 300, 380); });
  rows.forEach((r, row) => {
    const y = 445 + row * 72;
    const active = row === Math.floor((lt * 1.7) % rows.length);
    ctx.fillStyle = active ? 'rgba(255,77,18,0.1)' : 'rgba(10,10,11,0.025)'; ctx.fillRect(190, y - 38, 1530, 54);
    rule(ctx, 190, y + 16, 1720, y + 16, active ? SIGNAL : INK, 1, active ? 0.8 : 0.18);
    label(ctx, r, 240, y, active ? SIGNAL : INK);
    label(ctx, `${String((row + 2) * 13).padStart(4, '0')}`, 540, y, active ? SIGNAL : INK);
    label(ctx, ['RED', 'BLUE', 'GREEN', 'GOLD'][row % 4], 840, y, active ? SIGNAL : INK);
    label(ctx, `C-${String(7 + row).padStart(2, '0')}`, 1140, y, active ? SIGNAL : INK);
    label(ctx, active ? 'PROCESSING' : (row < 2 ? 'ARCHIVED' : 'QUEUED'), 1440, y, active ? SIGNAL : '#77716a');
  });
  display(ctx, 82, INK); ctx.fillText('LEDGER', 190, 960); ctx.fillStyle = SIGNAL; ctx.fillText('OPEN', 560, 960);
  label(ctx, 'REV. 03 / ALL ENTRIES ARE PERMANENT / DO NOT LOOK AWAY', 190, 1010, '#77716a');
  finish(ctx, t, S.seq, S.vortex, true);
}

// C1g. VORTEX — colour is reduced to a measured output spectrum.
function sVortex(ctx: Ctx, t: number) {
  const lt = t - S.vortex;
  page(ctx, '25', 'OUTPUT / SPECTRUM', 'COLOUR IS A MEASURED EVENT', t);
  const k = beatPulse(t, 8);
  const cx = 960, cy = 585;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(lt * 0.12);
  for (let i = 0; i < 7; i++) {
    const r = 90 + i * 72 + 10 * Math.sin(lt * 2 + i);
    ctx.strokeStyle = RAINBOW[i]; ctx.lineWidth = i === 3 ? 7 : 2; ctx.globalAlpha = i === 3 ? 0.85 : 0.4;
    ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI * 0.8, Math.PI * 0.8); ctx.stroke();
  }
  ctx.rotate(-lt * 0.3);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    rule(ctx, Math.cos(a) * 160, Math.sin(a) * 160, Math.cos(a) * (360 + 80 * k), Math.sin(a) * (360 + 80 * k), i % 3 === 0 ? SIGNAL : BONE, i % 3 === 0 ? 3 : 1, i % 3 === 0 ? 0.8 : 0.28);
  }
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 74 + 16 * k, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = BONE; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  spark(ctx, cx, cy, 7 + 3 * k, 1 + k, BLUE);
  display(ctx, 84, BONE); ctx.fillText('SPECTRUM', 190, 900); ctx.fillStyle = SIGNAL; ctx.fillText('OUTPUT', 190, 990);
  label(ctx, 'WAVELENGTH / AMPLITUDE / CONTAINMENT / ACCEPTED', 190, 1030);
  finish(ctx, t, S.vortex, S.overload);
}

// C1h. OVERLOAD — the first chorus peaks as a diagnostic failure.
function sOverload(ctx: Ctx, t: number) {
  const lt = t - S.overload;
  page(ctx, '26', 'SYSTEM / LIMIT', 'THE SYSTEM CANNOT HOLD THE RAINBOW', t);
  const k = pulse('kick', t, 10, 0.7);
  const bars = 12;
  for (let i = 0; i < bars; i++) {
    const x = 220 + i * 126;
    const max = 190 + (i % 4) * 70;
    const level = clamp(0.34 + 0.08 * i + 0.18 * Math.sin(lt * 2.2 + i), 0.12, 1.15);
    const fill = max * level;
    ctx.strokeStyle = i > 8 ? SIGNAL : BONE; ctx.lineWidth = 2; ctx.globalAlpha = 0.55; ctx.strokeRect(x, 450, 74, max);
    ctx.fillStyle = i > 8 ? `rgba(255,77,18,${0.55 + 0.2 * k})` : `rgba(238,233,223,${0.18 + 0.08 * i})`;
    ctx.fillRect(x + 10, 450 + max - Math.min(fill, max), 54, Math.min(fill, max));
    label(ctx, `${String(Math.round(level * 100)).padStart(3, '0')}%`, x + 37, 690, i > 8 ? SIGNAL : ASH, 'center');
  }
  rule(ctx, 180, 760, 1740, 760, SIGNAL, 3, 0.85 + 0.1 * k);
  const scan = 180 + ((lt * 520) % 1560); rule(ctx, scan, 410, scan, 810, SIGNAL, 2, 0.8); spark(ctx, scan, 760, 6 + 2 * k, 1.2);
  display(ctx, 92, BONE); ctx.fillText('OVERLOAD', 190, 900); ctx.fillStyle = SIGNAL; ctx.fillText('IMMINENT', 190, 1000);
  label(ctx, 'CAPACITY 100% / OUTPUT 117% / SHUTDOWN DEFERRED', 190, 1040);
  finish(ctx, t, S.overload, S.end, true);
}

export const SCENES3_PDOOM: Scene[] = [
  { id: 'hall-pdoom', start: S.hall, end: S.gate, draw: sHall },
  { id: 'gate-pdoom', start: S.gate, end: S.posters, draw: sGate },
  { id: 'posters-pdoom', start: S.posters, end: S.gate2, draw: sPosters },
  { id: 'gate2-pdoom', start: S.gate2, end: S.tunnel, draw: sGate2 },
  { id: 'tunnel-pdoom', start: S.tunnel, end: S.seq, draw: sTunnel },
  { id: 'seq-pdoom', start: S.seq, end: S.vortex, draw: sSeq },
  { id: 'vortex-pdoom', start: S.vortex, end: S.overload, draw: sVortex },
  { id: 'overload-pdoom', start: S.overload, end: S.end, draw: sOverload },
];

void A; void beatAt; void feat; void hash2; void H; void ease; void smooth;
