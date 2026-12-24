// Segment 2 (44.70 – 87.75 s): the rest of drop 1, verse 2 and pre-chorus 1.
// NB: scenes.ts imports this module; anything imported back from scenes.ts may only be used inside functions.
import { W, H, RAINBOW, RAINBOW_DEEP, clamp, lerp, invLerp, smooth, ease, hash2, rgba, mixHex } from '../util';
import { A, feat, pulse, beatPulse, barPulse, stepBeats, beatAt } from '../data';
import {
  Ctx, FONT_DISPLAY, FONT_MONO, font, fillBg, vGradient, rainbowStripes, cloud, gear, wing,
  label, typed, sparkle, glowLine, shake, pony, meander, icon,
} from '../draw';
import { drawFactory, paper, BP, INK } from './scenes';
import type { Scene } from './scenes';

// ---- cut points (seconds), from assets/data/audio.json + assets/data/lyrics.json ----
export const S = {
  line: 44.70,      // bar 29 — drop continues: chromatization line
  readout: 50.85,   // bar 33
  night: 57.00,     // bar 37
  fill: 63.15,      // bar 41 — drum fill (kick 5 / snare 4)
  delve: 64.686,    // verse2 section start ("Let's delve" began at 64.30)
  myth: 67.34,      // line 5 "Far beyond..."
  city: 69.82,      // line 6 "It's easy to misjudge..."
  decor: 72.986,    // line 7 "With its alluring decor..."
  scale: 76.42,     // kick on line 8 "But with all great things..."
  dash: 79.78,      // line 9 "That of Cloudsdale's being weather stability"
  ask: 82.617,      // line 10 "How, you ask..."
  door: 85.677,     // line 11 "To which the answer is in a simple facility"
  end: 87.7475,     // chorus1
};

const NIGHT = '#0d0614';

// =====================================================================
// D2. LINE — top-down chromatization line: raw cloud in, rainbow bricks out.
// =====================================================================
function sLine(ctx: Ctx, t: number) {
  fillBg(ctx, '#140b22');
  const k = pulse('kick', t, 8, 0.5);
  const bp = beatPulse(t, 10);
  const sb = stepBeats(t, 7);
  const lt = t - S.line;

  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(-0.07 + 0.01 * Math.sin(lt * 0.7)); ctx.scale(1.12 + 0.035 * k + 0.01 * lt, 1.12 + 0.035 * k + 0.01 * lt); ctx.translate(-W / 2, -H / 2);
  const [sx, sy] = shake(t, 6 * k); ctx.translate(sx, sy);

  // floor grid
  ctx.strokeStyle = 'rgba(160,120,255,0.08)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = -200; x < W + 200; x += 80) { ctx.moveTo(x, -200); ctx.lineTo(x, H + 200); }
  for (let y = -200; y < H + 200; y += 80) { ctx.moveTo(-200, y); ctx.lineTo(W + 200, y); }
  ctx.stroke();

  const lanes = 5, laneH = 120, gap = 64;
  const top = (H - (lanes * laneH + (lanes - 1) * gap)) / 2;
  const gate = 960, slot = 210;
  for (let l = 0; l < lanes; l++) {
    const y = top + l * (laneH + gap);
    const dir = l % 2 ? -1 : 1;
    ctx.fillStyle = '#21163a'; ctx.fillRect(-300, y, W + 600, laneH);
    ctx.fillStyle = '#2e2050';
    const roll = ((sb * slot * dir) % 40 + 40) % 40;
    for (let x = -300 + roll; x < W + 300; x += 40) ctx.fillRect(x, y + 4, 4, laneH - 8);
    ctx.strokeStyle = '#4a3a78'; ctx.lineWidth = 3; ctx.strokeRect(-300, y, W + 600, laneH);
    for (let j = -3; j < 14; j++) {
      const id = dir > 0 ? j - Math.floor(sb) : j + Math.ceil(sb);
      const x = (id + sb * dir) * slot - 200 + (l * 57) % slot;
      if (x < -250 || x > W + 250) continue;
      const done = dir > 0 ? x > gate : x < gate;
      const cy = y + laneH / 2;
      if (done) {
        const c = RAINBOW[(((id + l) % 6) + 6) % 6];
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(x - 62, cy - 34, 130, 80, 14); ctx.fill();
        ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x - 66, cy - 40, 130, 80, 14); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x - 52, cy - 30, 40, 10);
      } else {
        cloud(ctx, x, cy + 30, 130, 7 + ((id * 3 + l) & 7), '#e9e4f5', '#a99cc8');
      }
    }
  }
  // the gate: a vertical rainbow curtain that flares on every beat
  const gw = 70;
  ctx.fillStyle = rainbowStripes(ctx, 0, 0, RAINBOW, true, gate - gw / 2, gate + gw / 2);
  ctx.globalAlpha = 0.65 + 0.35 * bp;
  ctx.fillRect(gate - gw / 2, -200, gw, H + 400);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  const gg = ctx.createLinearGradient(gate - 260, 0, gate + 260, 0);
  gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, `rgba(255,220,255,${0.15 + 0.35 * bp})`); gg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gg; ctx.fillRect(gate - 260, -200, 520, H + 400);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#0a0612';
  for (let l = 0; l <= lanes; l++) ctx.fillRect(gate - gw / 2 - 16, top + l * (laneH + gap) - gap + 8, gw + 32, gap - 16);
  ctx.restore();

  // HUD
  font(ctx, 24, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.fillStyle = '#cbb8ff';
  ctx.fillText('LINE 07 — CHROMATIZATION', 80, 80);
  ctx.textAlign = 'right';
  const units = 4800 + Math.max(0, beatAt(t).i - beatAt(S.line).i) * 5;
  ctx.fillText(`UNITS ${units.toLocaleString('en-US')}`, W - 80, 80);
  ctx.fillStyle = 'rgba(203,184,255,0.55)';
  ctx.fillText('RAW CLOUD  →  SPECTRUM', W - 80, H - 60);
}

// =====================================================================
// D3. READOUT — the machine reads the music: a six-band meter + scope.
// =====================================================================
const BANDS: [keyof typeof A.features, string][] = [['low', 'LOW'], ['bass', 'BASS'], ['drums', 'DRUM'], ['mid', 'MID'], ['other', 'MELODY'], ['high', 'HIGH']];

function sReadout(ctx: Ctx, t: number) {
  fillBg(ctx, '#07070f');
  const k = pulse('kick', t, 9, 0.5);
  const close = t >= 53.92;
  ctx.save();
  if (close) {
    const z = 1.45 + 0.02 * (t - 53.92) + 0.03 * k;
    ctx.translate(W / 2, H / 2); ctx.rotate(0.05); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2 - 40);
  } else {
    const z = 1 + 0.02 * k;
    ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  }
  // grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < W; x += 60) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = 0; y < H; y += 60) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();

  // scope: last 2.4 s of the loudness envelope, mirrored
  const sy = 250, span = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 6) {
    const v = feat('rms', t - (1 - x / W) * span);
    const y = sy - v * 130 * (0.6 + 0.4 * Math.sin(x * 0.09 + t * 30));
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  for (let x = W; x >= 0; x -= 6) {
    const v = feat('rms', t - (1 - x / W) * span);
    ctx.lineTo(x, sy + v * 130 * (0.6 + 0.4 * Math.sin(x * 0.09 + t * 30)));
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,79,123,0.9)'; ctx.beginPath(); ctx.moveTo(W - 3, sy - 150); ctx.lineTo(W - 3, sy + 150); ctx.stroke();

  // six-band meter
  const colW = 170, gapC = 44, baseY = 940, maxH = 520, seg = 26;
  const x0 = (W - (6 * colW + 5 * gapC)) / 2;
  BANDS.forEach(([f, name], i) => {
    const x = x0 + i * (colW + gapC);
    const v = clamp(feat(f, t) * 1.1);
    let peak = 0;
    for (let d = 0; d < 0.5; d += 0.05) peak = Math.max(peak, feat(f, t - d));
    const nSeg = Math.floor(maxH / seg);
    const lit = Math.round(v * nSeg);
    for (let s = 0; s < nSeg; s++) {
      const y = baseY - (s + 1) * seg;
      ctx.fillStyle = s < lit ? RAINBOW[i] : 'rgba(255,255,255,0.05)';
      ctx.fillRect(x, y + 4, colW, seg - 8);
    }
    const py = baseY - Math.round(clamp(peak * 1.1) * nSeg) * seg;
    ctx.fillStyle = '#fff'; ctx.fillRect(x, py, colW, 6);
    font(ctx, 24, 400, FONT_MONO); ctx.textAlign = 'center'; ctx.fillStyle = rgba(RAINBOW[i], 0.9);
    ctx.fillText(name, x + colW / 2, baseY + 40);
  });
  ctx.restore();

  // HUD
  const lum = Math.floor(1_000_000 + (t - S.readout) * 187_311 + feat('rms', t) * 9999);
  font(ctx, 26, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.fillStyle = '#9a93c0';
  ctx.fillText('SPECTRAL OUTPUT MONITOR', 80, 80);
  font(ctx, 64, 700, FONT_MONO); ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff';
  ctx.fillText(`${lum.toLocaleString('en-US')} lm`, W - 80, 96);
  if (barPulse(t, 4) > 0.5) {
    font(ctx, 24, 400, FONT_MONO); ctx.fillStyle = '#ff4f7b'; ctx.textAlign = 'left';
    ctx.fillText('● QUOTA', 80, 118);
  }
}

// =====================================================================
// D4. NIGHT — the factory at night firing a rainbow into the sky.
// =====================================================================
const STARS = Array.from({ length: 170 }, (_, i) => ({ x: hash2(i, 1) * W, y: hash2(i, 2) * H * 0.75, r: 0.8 + hash2(i, 3) * 2.2, p: hash2(i, 4) * 6 }));

function sNight(ctx: Ctx, t: number) {
  const lt = t - S.night;
  const k = pulse('kick', t, 7, 0.5);
  const low = feat('low', t);
  fillBg(ctx, vGradient(ctx, [[0, '#2a1c60'], [0.6, '#6a38a0'], [1, '#b84a86']]));
  // (stars are drawn after the night tint below)
  // camera: wide pull-back for two bars, then a low close angle on the chimney (bar 39)
  const close = t >= 60.07;
  const z = (close ? lerp(2.3, 1.9, ease.outCubic((t - 60.07) / 3.08)) : lerp(1.45, 1.0, ease.outCubic(lt / 3.07))) * (1 + 0.015 * k);
  const ax = 1150, ay = 560; // chimney top on screen
  ctx.save();
  if (close) { ctx.translate(W / 2, H * 0.72); ctx.rotate(-0.1); ctx.scale(z, z); ctx.translate(-ax, -ay); }
  else { ctx.translate(ax, ay); ctx.scale(z, z); ctx.translate(-ax, -ay); }

  // factory, scaled so its chimney top lands on (ax, ay)
  ctx.save();
  ctx.translate(ax, ay); ctx.scale(1.2, 1.2); ctx.translate(-1760, -1235);
  drawFactory(ctx, 0, 0, t, 1);
  ctx.restore();
  ctx.restore();
  // night tint over everything drawn so far, then stars and light on top
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = '#6a5a9a'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  for (const s of STARS) {
    if (s.y > 520) continue;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * Math.abs(Math.sin(t * 1.5 + s.p))})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  if (close) { ctx.translate(W / 2, H * 0.72); ctx.rotate(-0.1); ctx.scale(z, z); ctx.translate(-ax, -ay); }
  else { ctx.translate(ax, ay); ctx.scale(z, z); ctx.translate(-ax, -ay); }

  // the beam
  const amp = 0.35 + 0.65 * clamp(low * 1.3);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bw0 = 120, bw1 = 520 + 120 * k;
  RAINBOW.forEach((c, i) => {
    const u0 = -bw0 / 2 + (i / 6) * bw0, u1 = -bw0 / 2 + ((i + 1) / 6) * bw0;
    const v0 = -bw1 / 2 + (i / 6) * bw1, v1 = -bw1 / 2 + ((i + 1) / 6) * bw1;
    ctx.fillStyle = rgba(c, 0.55 * amp);
    ctx.beginPath(); ctx.moveTo(ax + u0, ay); ctx.lineTo(ax + u1, ay); ctx.lineTo(ax + v1 - 260, -400); ctx.lineTo(ax + v0 - 260, -400); ctx.closePath(); ctx.fill();
  });
  const halo = ctx.createRadialGradient(ax, ay, 0, ax, ay, 420);
  halo.addColorStop(0, `rgba(255,220,255,${0.45 * amp})`); halo.addColorStop(1, 'rgba(255,220,255,0)');
  ctx.fillStyle = halo; ctx.fillRect(ax - 420, ay - 420, 840, 840);
  // searchlights
  for (let i = 0; i < 2; i++) {
    const a = -Math.PI / 2 + Math.sin(t * 0.9 + i * 2.2) * 0.7;
    const ox = i ? 640 : 1500, oy = 720;
    const g = ctx.createLinearGradient(ox, oy, ox + Math.cos(a) * 1400, oy + Math.sin(a) * 1400);
    g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(a - 0.06) * 1600, oy + Math.sin(a - 0.06) * 1600);
    ctx.lineTo(ox + Math.cos(a + 0.06) * 1600, oy + Math.sin(a + 0.06) * 1600);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // lit door after the tint
  const dp = barPulse(t, 3);
  ctx.fillStyle = `rgba(255,50,80,${0.55 + 0.45 * dp})`;
  ctx.fillRect(ax + (1515 - 1760) * 1.2, ay + (1450 - 1235) * 1.2, 70 * 1.2, 90 * 1.2);
  ctx.restore();

  // vocal-chop sparkles in the beam
  for (const [vt, vs] of A.onsets.vocal) {
    if (vt > t || t - vt > 0.6 || vt < S.night || vs < 0.3) continue;
    const f = 1 - (t - vt) / 0.6;
    const n = Math.round(vt * 100);
    for (let i = 0; i < 6; i++) sparkle(ctx, 700 + hash2(n, i) * 700, 80 + hash2(n, i + 9) * 360, 34 * f, `rgba(255,255,255,${f})`);
  }
  font(ctx, 24, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(220,200,255,0.75)';
  ctx.fillText('FIG. 4 — NIGHT SHIFT', 80, H - 60);
}

// =====================================================================
// D5. FILL — one bar of drum fill: beat-stutter through the drop, then a hole opens.
// =====================================================================
function sFill(ctx: Ctx, t: number) {
  const beat = A.period;
  const i = Math.floor((t - S.fill) / beat);
  if (i < 3) {
    const src = [sLine, sReadout, sNight][i];
    ctx.save();
    const z = 1.25 + i * 0.18 + 0.1 * ((t - S.fill - i * beat) / beat);
    ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.rotate((i - 1) * 0.06); ctx.translate(-W / 2, -H / 2);
    src(ctx, t);
    ctx.restore();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = rgba(RAINBOW_DEEP[i * 2], 0.55); ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    const sn = A.onsets.snare.find((o) => o[1] >= 0.5 && t >= o[0] && t - o[0] < 0.05);
    if (sn) { ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
  } else {
    // "Let's delve": a dark well opening, rings rushing inward
    fillBg(ctx, NIGHT);
    const lt = t - (S.fill + 3 * beat);
    for (let r = 0; r < 9; r++) {
      const p = ((r / 9 + lt * 1.6) % 1);
      const rad = lerp(1300, 10, ease.inQuad(p));
      ctx.strokeStyle = rgba(RAINBOW[r % 6], 0.8 * (1 - p));
      ctx.lineWidth = 18 * (1 - p) + 2;
      ctx.beginPath(); ctx.arc(W / 2, H / 2 + 80, rad, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

// =====================================================================
// V2a. DELVE — a cross-section of the sky, diving one stratum per beat or so.
// =====================================================================
const STRATA = [
  { name: 'STRATUM I — OPEN SKY', y0: 0, y1: 760 },
  { name: 'STRATUM II — CLOUD COVER', y0: 760, y1: 1400 },
  { name: 'STRATUM III — CLOUDSDALE', y0: 1400, y1: 2050 },
  { name: 'STRATUM IV — SPECTRUM RESERVE', y0: 2050, y1: 2700 },
  { name: 'STRATUM V — ██████████', y0: 2700, y1: 3900 },
];

function sDelve(ctx: Ctx, t: number) {
  const b0 = beatAt(S.delve + 0.01).i;
  const p = clamp((stepBeats(t, 5) - b0) / 6.6);
  const camY = ease.inOutQuad(p) * 2780;
  const k = pulse('kick', t, 8, 0.5);
  ctx.save();
  ctx.translate(0, -camY);
  // I: sky
  ctx.fillStyle = vGradient(ctx, [[0, '#9fd8ff'], [1, '#ffd6ea']], 0, 760); ctx.fillRect(0, 0, W, 760);
  icon(ctx, 'sun', 1500, 420, 120, '#fff2a8', t);
  // II: clouds
  ctx.fillStyle = '#fff6fb'; ctx.fillRect(0, 760, W, 640);
  for (let i = 0; i < 12; i++) cloud(ctx, (i * 190 + 40) % (W + 200) - 60, 820 + (i % 3) * 170, 360, 50 + i, '#ffffff', '#e2d4f2');
  // III: cloudsdale — row of temple fronts
  ctx.fillStyle = '#efe4ff'; ctx.fillRect(0, 1400, W, 650);
  for (let i = 0; i < 6; i++) {
    const x = 80 + i * 310, y = 1960;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y - 300, 240, 300);
    ctx.fillStyle = '#d7c6f2';
    for (let c = 0; c < 5; c++) ctx.fillRect(x + 18 + c * 46, y - 280, 18, 280);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x - 20, y - 300); ctx.lineTo(x + 120, y - 380); ctx.lineTo(x + 260, y - 300); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  }
  // IV: spectrum reserve — wavy rainbow strata
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = RAINBOW[i];
    ctx.beginPath(); ctx.moveTo(0, 2050 + i * 108);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 2050 + i * 108 + Math.sin(x * 0.006 + t * 2 + i) * 18);
    ctx.lineTo(W, 2700); ctx.lineTo(0, 2700); ctx.closePath(); ctx.fill();
  }
  // V: machinery
  ctx.fillStyle = '#1d1222'; ctx.fillRect(0, 2700, W, 1200);
  const st = stepBeats(t, 6);
  gear(ctx, 420, 3200, 260, 16, st * 0.25, { stroke: '#ff4f6a', lw: 5 });
  gear(ctx, 840, 3080, 150, 10, -st * 0.42, { stroke: '#ff4f6a', lw: 5 });
  gear(ctx, 1450, 3260, 300, 18, st * 0.2, { stroke: '#ff4f6a', lw: 5 });
  ctx.strokeStyle = '#ff4f6a'; ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(200 + i * 460, 2700); ctx.lineTo(200 + i * 460, 2900); ctx.lineTo(320 + i * 460, 2980); ctx.stroke(); }
  // stratum boundaries + labels
  font(ctx, 26, 400, FONT_MONO); ctx.textAlign = 'left';
  for (const s of STRATA) {
    ctx.strokeStyle = 'rgba(42,26,46,0.6)'; ctx.setLineDash([16, 12]); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, s.y0); ctx.lineTo(W, s.y0); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = s.y0 >= 2700 ? '#ff8a9a' : INK;
    ctx.fillText(s.name, 120, s.y0 + 60);
  }
  ctx.restore();

  // the probe: a crosshair that stays centred while the world scrolls up past it
  const py = 640;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
  ctx.setLineDash([14, 14]); ctx.lineDashOffset = camY;
  ctx.beginPath(); ctx.moveTo(W / 2, 330); ctx.lineTo(W / 2, py - 60); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(W / 2, py, 46 + 8 * k, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(W / 2, py, 30 + 8 * k, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2 - 70, py); ctx.lineTo(W / 2 + 70, py); ctx.moveTo(W / 2, py - 70); ctx.lineTo(W / 2, py + 70); ctx.stroke();
  // depth ruler on the right
  ctx.fillStyle = 'rgba(42,26,46,0.85)'; ctx.fillRect(W - 170, 0, 170, H);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; font(ctx, 20, 400, FONT_MONO); ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
  for (let m = Math.floor(camY / 100) * 100 - 200; m < camY + H + 200; m += 50) {
    const y = m - camY;
    const big = m % 200 === 0;
    ctx.beginPath(); ctx.moveTo(W - 170, y); ctx.lineTo(W - 170 + (big ? 50 : 24), y); ctx.stroke();
    if (big) ctx.fillText(`${m / 4}m`, W - 20, y + 7);
  }
  font(ctx, 30, 700, FONT_MONO); ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd84a'; ctx.fillText(`-${Math.round((camY + py) / 4)}m`, W - 20, py + 10);
}

// =====================================================================
// V2b. MYTH — a black-figure frieze of the old stories, stamped MYTH.
// =====================================================================
function sMyth(ctx: Ctx, t: number) {
  const lt = t - S.myth;
  fillBg(ctx, '#cf6b3c');
  const glow = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 1100);
  glow.addColorStop(0, 'rgba(255,190,120,0.35)'); glow.addColorStop(1, 'rgba(80,20,0,0.35)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  const pan = lt * 70;
  const FIG = '#1c0d06';
  ctx.fillStyle = FIG; ctx.fillRect(0, 300, W, 14); ctx.fillRect(0, 960, W, 14);
  meander(ctx, 0, W, 330, 70, FIG, -pan);
  meander(ctx, 0, W, 870, 70, FIG, pan);
  // sun disc
  ctx.fillStyle = FIG;
  ctx.beginPath(); ctx.arc(W / 2 - pan * 0.3, 540, 90, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + lt * 0.3;
    ctx.beginPath(); ctx.moveTo(W / 2 - pan * 0.3 + Math.cos(a) * 110, 540 + Math.sin(a) * 110);
    ctx.lineTo(W / 2 - pan * 0.3 + Math.cos(a + 0.08) * 150, 540 + Math.sin(a + 0.08) * 150);
    ctx.lineTo(W / 2 - pan * 0.3 + Math.cos(a - 0.08) * 150, 540 + Math.sin(a - 0.08) * 150);
    ctx.fill();
  }
  // galloping winged ponies
  const ph = stepBeats(t, 4) * Math.PI * 0.9 + lt * 2;
  pony(ctx, 380 + pan * 0.6, 690, 1.2, ph, FIG, true);
  pony(ctx, 1520 + pan * 0.6, 700, 1.05, ph + 1.3, FIG, true);
  pony(ctx, 980 + pan * 0.6, 780, 0.7, ph + 2.6, FIG, false);
  // ochre incised details
  ctx.strokeStyle = 'rgba(207,107,60,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(380 + pan * 0.6, 690, 60, 20, 0, 0, Math.PI); ctx.stroke();

  font(ctx, 24, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.fillStyle = '#3a1608';
  ctx.fillText('PLATE VII — CLOUDSDALE, AS THE STORIES TELL IT', 120, 1040);

  // MYTH stamp on "mythology"
  const sl = t - 69.6;
  if (sl > 0) {
    const sc = lerp(2.4, 1, ease.outExpo(sl / 0.18));
    const [sx, sy] = shake(t, 18 * Math.exp(-sl * 10));
    ctx.save(); ctx.translate(W / 2 + 280 + sx, 600 + sy); ctx.rotate(-0.18); ctx.scale(sc, sc);
    ctx.globalAlpha = clamp(sl / 0.06);
    ctx.strokeStyle = '#d4102e'; ctx.lineWidth = 14;
    ctx.strokeRect(-260, -110, 520, 220);
    font(ctx, 170, 700, FONT_DISPLAY, 'condensed'); ctx.fillStyle = '#d4102e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('MYTH', 0, 8);
    ctx.restore();
  }
}

// =====================================================================
// V2c. CITY — the pretty floating city; a lens shows what is underneath.
// =====================================================================
function drawCity(ctx: Ctx, mode: 'pretty' | 'bp', t: number) {
  const pretty = mode === 'pretty';
  const L = BP.line;
  const fill = (c: string) => { if (pretty) { ctx.fillStyle = c; ctx.fill(); } };
  const stroke = (c = '#7a6aa0', w = 4) => { ctx.strokeStyle = pretty ? c : L; ctx.lineWidth = pretty ? w : 2.5; ctx.stroke(); };
  const bob = Math.sin(t * 1.3) * 8;
  ctx.save(); ctx.translate(0, bob);
  // rainbow waterfall off the right edge
  if (pretty) {
    RAINBOW.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(1440 + i * 18, 690, 18, 600); });
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 6; i++) ctx.fillRect(1440, 690 + ((t * 400 + i * 100) % 600), 108, 10);
  } else {
    ctx.strokeStyle = L; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.rect(1440, 690, 108, 40); ctx.moveTo(1494, 730); ctx.lineTo(1494, 1100); ctx.stroke();
    label(ctx, 1494, 760, 1640, 860, 'OUTFLOW', L);
  }
  // buildings
  const temple = () => {
    ctx.beginPath(); ctx.rect(690, 470, 300, 180); fill('#ffffff'); stroke();
    for (let c = 0; c < 6; c++) { ctx.beginPath(); ctx.rect(708 + c * 48, 490, 20, 160); fill('#e6dcf8'); stroke('#7a6aa0', 2); }
    ctx.beginPath(); ctx.moveTo(670, 470); ctx.lineTo(840, 390); ctx.lineTo(1010, 470); ctx.closePath(); fill('#ffffff'); stroke();
  };
  temple();
  ctx.beginPath(); ctx.rect(1030, 500, 220, 150); fill('#f6edff'); stroke();
  ctx.beginPath(); ctx.arc(1140, 500, 110, Math.PI, 0); ctx.closePath(); fill('#ffd6ea'); stroke();
  ctx.beginPath(); ctx.rect(560, 380, 90, 270); fill('#ffffff'); stroke();
  ctx.beginPath(); ctx.moveTo(550, 380); ctx.lineTo(605, 290); ctx.lineTo(660, 380); ctx.closePath(); fill('#bfe8ff'); stroke();
  ctx.beginPath(); ctx.rect(1290, 430, 90, 220); fill('#ffffff'); stroke();
  ctx.beginPath(); ctx.moveTo(1280, 430); ctx.lineTo(1335, 350); ctx.lineTo(1390, 430); ctx.closePath(); fill('#fff1a8'); stroke();
  if (pretty) {
    // flags
    for (const [fx, fy] of [[605, 290], [1335, 350]]) {
      ctx.strokeStyle = '#7a6aa0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 60); ctx.stroke();
      ctx.fillStyle = '#ff4f9a'; ctx.beginPath(); ctx.moveTo(fx, fy - 60); ctx.lineTo(fx + 44, fy - 50 + Math.sin(t * 6 + fx) * 6); ctx.lineTo(fx, fy - 38); ctx.fill();
    }
  }
  // island
  if (pretty) {
    for (let i = 0; i < 7; i++) cloud(ctx, 470 + i * 165, 760 + (i % 2) * 20, 330, 80 + i, '#ffffff', '#dccff2');
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(620 + i * 170, 780, 70 - (i % 2) * 18, 0, Math.PI); ctx.fill(); }
  } else {
    ctx.strokeStyle = L; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(420, 650); ctx.lineTo(1500, 650); ctx.lineTo(1400, 860); ctx.lineTo(520, 860); ctx.closePath(); ctx.stroke();
    const st = stepBeats(t, 7);
    gear(ctx, 700, 760, 70, 9, st * 0.35, { stroke: L, lw: 2.5 });
    gear(ctx, 830, 760, 55, 7, -st * 0.45, { stroke: L, lw: 2.5 });
    gear(ctx, 1180, 760, 80, 10, st * 0.3, { stroke: L, lw: 2.5 });
    ctx.beginPath(); ctx.moveTo(960, 860); ctx.lineTo(960, 1100); ctx.moveTo(1000, 860); ctx.lineTo(1000, 1100); ctx.stroke();
    label(ctx, 980, 980, 760, 1020, 'INTAKE ↓ (SEE FIG. 3)', '#ff8a9a');
    // wings in a cage
    ctx.strokeStyle = L; ctx.beginPath(); ctx.rect(960, 700, 120, 110); for (let i = 1; i < 6; i++) { ctx.moveTo(960 + i * 20, 700); ctx.lineTo(960 + i * 20, 810); } ctx.stroke();
    wing(ctx, 1020, 770, 0.35, 1, 'rgba(0,0,0,0)', L, 2.5);
  }
  ctx.restore();
}

function sCity(ctx: Ctx, t: number) {
  fillBg(ctx, vGradient(ctx, [[0, '#ffc6e0'], [0.6, '#dcd0ff'], [1, '#bfefff']]) as unknown as string);
  for (let i = 0; i < 7; i++) cloud(ctx, ((i * 330 - (t - S.city) * 30) % 2300 + 2300) % 2300 - 200, 260 + (i % 3) * 300, 260, 120 + i, 'rgba(255,255,255,0.8)');
  const z = 1 + 0.03 * (t - S.city);
  ctx.save(); ctx.translate(W / 2, H / 2 + 60); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2 + 40);
  drawCity(ctx, 'pretty', t);
  ctx.restore();

  // lens path: arrives on "misjudge", drifts on "floating city"
  const keys: [number, number, number][] = [[S.city, -300, 700], [71.2, 900, 620], [72.43, 1180, 640], [S.decor, 1500, 600]];
  let lx = keys[0][1], ly = keys[0][2];
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, xa, ya] = keys[i], [tb, xb, yb] = keys[i + 1];
    if (t >= ta) { const e = ease.inOutCubic(invLerp(ta, tb, t)); lx = lerp(xa, xb, e); ly = lerp(ya, yb, e); }
  }
  const R = 270;
  ctx.save();
  ctx.beginPath(); ctx.arc(lx, ly, R, 0, Math.PI * 2); ctx.clip();
  fillBg(ctx, BP.bg);
  ctx.strokeStyle = 'rgba(140,180,255,0.15)'; ctx.lineWidth = 1;
  ctx.beginPath(); for (let x = 0; x < W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = 0; y < H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
  ctx.translate(W / 2, H / 2 + 60); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2 + 40);
  drawCity(ctx, 'bp', t);
  ctx.restore();
  // lens body
  ctx.save();
  ctx.translate(lx, ly);
  ctx.strokeStyle = INK; ctx.lineWidth = 30; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(R * 0.72, R * 0.72); ctx.lineTo(R * 1.35, R * 1.35); ctx.stroke();
  ctx.lineWidth = 26; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(0, 0, R - 30, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
  ctx.restore();
}

// =====================================================================
// V2d. DECOR — a wall of cheerful posters flipping in on the beat; then the spiral.
// =====================================================================
const POSTERS = [
  { title: 'WEATHER IS FUN!', bg: '#3fb8ff', icon: 'sun' },
  { title: 'SMILE :)', bg: '#ffd84a', icon: 'smile' },
  { title: 'FLY HIGHER', bg: '#5fe08a', icon: 'wing' },
  { title: 'STABILITY', bg: '#8a6bff', icon: 'rainbow' },
  { title: 'TRUST THE FACTORY', bg: '#ff9a3d', icon: 'cloud' },
  { title: "DON'T LOOK DOWN", bg: '#ff4f7b', icon: 'eye' },
];

function sDecor(ctx: Ctx, t: number) {
  fillBg(ctx, '#f7c6d9');
  // damask-ish lattice wallpaper
  ctx.strokeStyle = '#eaa5c2'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = -H; x < W + H; x += 90) { ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); }
  ctx.stroke();
  ctx.fillStyle = '#eaa5c2';
  for (let y = 0; y < H; y += 90) for (let x = (y / 90) % 2 ? 45 : 0; x < W; x += 90) sparkle(ctx, x, y, 10, '#eaa5c2');

  const b0 = beatAt(S.decor + 0.01).i;
  const k = pulse('kick', t, 9, 0.5);
  const pw = 470, ph = 300, gx = 50, gy = 36;
  const x0 = (W - (3 * pw + 2 * gx)) / 2, y0 = 340;
  POSTERS.forEach((p, i) => {
    const at = A.beats[b0 + 1 + i];
    const l = t - at;
    if (l < 0) return;
    const sx = ease.outBack(l / 0.22);
    const cx = x0 + (i % 3) * (pw + gx) + pw / 2, cy = y0 + Math.floor(i / 3) * (ph + gy) + ph / 2;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate((hash2(i, 9) - 0.5) * 0.08); ctx.scale(sx * (1 + 0.02 * k), 1 + 0.02 * k);
    ctx.fillStyle = 'rgba(80,20,50,0.25)'; ctx.fillRect(-pw / 2 + 12, -ph / 2 + 14, pw, ph);
    ctx.fillStyle = '#fffaf2'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    ctx.fillStyle = p.bg; ctx.fillRect(-pw / 2 + 16, -ph / 2 + 16, pw - 32, ph - 32);
    icon(ctx, p.icon, 0, -30, 80, '#ffffff', t);
    font(ctx, 48, 700, FONT_DISPLAY, 'condensed'); ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p.title, 0, ph / 2 - 56);
    ctx.restore();
  });

  // "psychology": the hypnotic spiral takes over
  const sp = smooth(invLerp(75.45, 76.05, t));
  if (sp > 0) {
    ctx.save();
    ctx.globalAlpha = sp;
    ctx.translate(W / 2, H / 2 + 60);
    const rot = t * 5;
    RAINBOW.forEach((c, i) => {
      ctx.strokeStyle = c; ctx.lineWidth = 60;
      ctx.beginPath();
      for (let r = 0; r < 1500; r += 12) {
        const a = r * 0.009 + i * (Math.PI / 3) + rot;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        r === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// =====================================================================
// P1. SCALE — "great responsibility": weights land on a balance, the last one breaks it.
// =====================================================================
const WEIGHTS = [
  { at: 77.08, label: '1 T', w: 130, h: 92 },
  { at: 78.37, label: '10 T', w: 190, h: 120 },
  { at: 78.53, label: '∞', w: 380, h: 260 },
];

function sScale(ctx: Ctx, t: number) {
  fillBg(ctx, '#1c1626');
  const spot = ctx.createRadialGradient(W / 2, 200, 50, W / 2, 500, 900);
  spot.addColorStop(0, 'rgba(255,240,220,0.22)'); spot.addColorStop(1, 'rgba(255,240,220,0)');
  ctx.fillStyle = spot; ctx.fillRect(0, 0, W, H);

  let ang = 0.03 * Math.sin((t - S.scale) * 2.2);
  const tilt = [0.06, 0.1, 0.32];
  let impact = 0;
  WEIGHTS.forEach((w, i) => {
    const l = t - w.at;
    if (l > 0) { ang += tilt[i] * ease.outElastic(clamp(l / 0.9)); impact = Math.max(impact, Math.exp(-l * 8) * (i === 2 ? 1 : 0.35)); }
  });
  const [sx, sy] = shake(t, 34 * impact);
  ctx.save(); ctx.translate(sx, sy);

  const px = W / 2, py = 470, arm = 560;
  // post
  ctx.fillStyle = '#e8dccb';
  ctx.beginPath(); ctx.moveTo(px - 26, py); ctx.lineTo(px + 26, py); ctx.lineTo(px + 60, 950); ctx.lineTo(px - 60, 950); ctx.closePath(); ctx.fill();
  ctx.fillRect(px - 200, 950, 400, 40);
  const ends = [-1, 1].map((s) => [px + Math.cos(ang) * arm * s, py + Math.sin(ang) * arm * s]);
  // beam
  ctx.strokeStyle = '#e8dccb'; ctx.lineWidth = 22; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ends[0][0], ends[0][1]); ctx.lineTo(ends[1][0], ends[1][1]); ctx.stroke();
  ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(px, py, 26, 0, Math.PI * 2); ctx.fill();
  // pans
  const panY = 230;
  const pans = ends.map(([ex, ey]) => {
    const cy = ey + panY;
    ctx.strokeStyle = '#a99c8c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - 140, cy); ctx.moveTo(ex, ey); ctx.lineTo(ex + 140, cy); ctx.stroke();
    ctx.fillStyle = '#e8dccb';
    ctx.beginPath(); ctx.moveTo(ex - 170, cy); ctx.lineTo(ex + 170, cy); ctx.quadraticCurveTo(ex, cy + 70, ex - 170, cy); ctx.fill();
    return [ex, cy] as const;
  });
  // left pan: a little cloud city with its rainbow
  {
    const [x, y] = pans[0];
    RAINBOW.forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(x, y - 30, 110 - i * 10, Math.PI, 0); ctx.stroke(); });
    cloud(ctx, x, y, 240, 61, '#ffffff', '#cbbbe8');
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 40, y - 110, 80, 60);
    ctx.beginPath(); ctx.moveTo(x - 52, y - 110); ctx.lineTo(x, y - 140); ctx.lineTo(x + 52, y - 110); ctx.fill();
  }
  // right pan: weights stack, falling in on their words
  {
    const [x, y] = pans[1];
    let stack = y;
    WEIGHTS.forEach((w) => {
      const l = t - w.at;
      if (l < -0.28) return;
      const fall = l < 0 ? ease.inQuad(1 + l / 0.28) : 1;
      const yb = lerp(-300, stack, fall);
      ctx.fillStyle = '#3a3346';
      ctx.beginPath(); ctx.moveTo(x - w.w / 2, yb); ctx.lineTo(x + w.w / 2, yb); ctx.lineTo(x + w.w / 2 - 18, yb - w.h); ctx.lineTo(x - w.w / 2 + 18, yb - w.h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6a6080'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#3a3346'; ctx.beginPath(); ctx.arc(x, yb - w.h - 10, 18, Math.PI, 0); ctx.lineWidth = 8; ctx.strokeStyle = '#3a3346'; ctx.stroke();
      font(ctx, w.h * 0.55, 700, FONT_DISPLAY, 'condensed'); ctx.fillStyle = '#ffd84a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(w.label, x, yb - w.h / 2);
      if (l >= 0) stack -= w.h;
    });
  }
  ctx.restore();
  if (impact > 0.5) { ctx.fillStyle = `rgba(255,255,255,${(impact - 0.5) * 0.8})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// P2. DASH — weather control: everything green, stability flat at 100% (supply is not).
// =====================================================================
const TILES = ['sun', 'cloud', 'rain', 'snow', 'wind', 'rainbow', 'sun', 'cloud', 'rain', 'wind', 'rainbow', 'snow'];
const TILE_NAMES = ['SUN', 'CLOUD', 'RAIN', 'SNOW', 'WIND', 'RAINBOW', 'DAWN', 'FOG', 'STORM', 'BREEZE', 'SUPPLY', 'FROST'];

function sDash(ctx: Ctx, t: number) {
  const MINT = '#7fffd4';
  fillBg(ctx, '#0b1f23');
  ctx.strokeStyle = 'rgba(127,255,212,0.25)'; ctx.lineWidth = 3; ctx.strokeRect(60, 330, W - 120, 700);
  font(ctx, 24, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.fillStyle = MINT;
  ctx.fillText('WEATHER CONTROL — CLOUDSDALE CENTRAL', 90, 370);
  const b0 = beatAt(S.dash + 0.01).i;
  const bi = beatAt(t).i - b0;
  const bp = beatPulse(t, 8);
  // tile grid
  const tw = 190, th = 160, gx = 22;
  TILES.forEach((kind, i) => {
    if (i > bi * 2 + 1) return;
    const cx = 110 + (i % 4) * (tw + gx), cy = 410 + Math.floor(i / 4) * (th + gx);
    const bad = TILE_NAMES[i] === 'SUPPLY';
    ctx.fillStyle = 'rgba(127,255,212,0.06)'; ctx.fillRect(cx, cy, tw, th);
    ctx.strokeStyle = bad ? '#ff4f6a' : 'rgba(127,255,212,0.6)'; ctx.lineWidth = 2; ctx.strokeRect(cx, cy, tw, th);
    icon(ctx, kind, cx + tw / 2, cy + th / 2 - 10, 42, bad ? '#ff8a9a' : MINT, t);
    font(ctx, 18, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.fillStyle = bad ? '#ff8a9a' : MINT;
    ctx.fillText(TILE_NAMES[i], cx + 12, cy + th - 14);
    const on = bad ? (bi % 2 === 0 ? bp : 0) : 1;
    ctx.fillStyle = bad ? `rgba(255,60,90,${0.3 + 0.7 * on})` : '#38f59a';
    ctx.beginPath(); ctx.arc(cx + tw - 20, cy + 20, 8, 0, Math.PI * 2); ctx.fill();
  });
  // chart
  const cx0 = 1000, cx1 = 1800, cy0 = 420, cy1 = 960;
  ctx.strokeStyle = 'rgba(127,255,212,0.15)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = cx0; x <= cx1; x += 80) { ctx.moveTo(x, cy0); ctx.lineTo(x, cy1); }
  for (let y = cy0; y <= cy1; y += 60) { ctx.moveTo(cx0, y); ctx.lineTo(cx1, y); }
  ctx.stroke();
  const scroll = (t - S.dash) * 120;
  const plot = (fn: (u: number) => number, color: string, w: number) => {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath();
    for (let x = cx0; x <= cx1; x += 8) {
      const v = fn((x + scroll) / 80);
      const y = lerp(cy1, cy0, v);
      x === cx0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  plot((u) => 0.88 + 0.006 * Math.sin(u * 3.1), MINT, 5);
  plot((u) => clamp(0.62 - 0.004 * u * u + 0.03 * Math.sin(u * 2.3)), '#ff4f6a', 3);
  font(ctx, 20, 400, FONT_MONO); ctx.textAlign = 'right';
  ctx.fillStyle = MINT; ctx.fillText('STABILITY', cx1, cy0 + 40);
  ctx.fillStyle = '#ff8a9a'; ctx.fillText('RAINBOW SUPPLY', cx1, cy1 - 20);
  // 100% stamp on "stability"
  const sl = t - 81.68;
  if (sl > 0) {
    const sc = ease.outBack(sl / 0.22);
    ctx.save(); ctx.translate((cx0 + cx1) / 2, (cy0 + cy1) / 2 - 20); ctx.scale(sc, sc);
    font(ctx, 200, 700, FONT_DISPLAY, 'condensed'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 16; ctx.strokeStyle = '#0b1f23'; ctx.strokeText('100%', 0, 0);
    ctx.fillStyle = MINT; ctx.fillText('100%', 0, 0);
    ctx.restore();
  }
}

// =====================================================================
// P3. ASK — "How, you ask, are they up to the task": a rainbow question mark and a checklist.
// =====================================================================
function check(ctx: Ctx, x: number, y: number, p: number, color: string) {
  if (p <= 0) return;
  ctx.strokeStyle = color; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  const a = clamp(p * 2), b = clamp(p * 2 - 1);
  ctx.moveTo(x, y);
  ctx.lineTo(x + 22 * a, y + 22 * a);
  if (b > 0) ctx.lineTo(x + 22 + 46 * b, y + 22 - 56 * b);
  ctx.stroke();
}

function sAsk(ctx: Ctx, t: number) {
  paper(ctx);
  const k = pulse('kick', t, 8, 0.5);
  // clipboard
  ctx.save(); ctx.translate(0, Math.sin(t * 1.5) * 4);
  ctx.fillStyle = '#c89b6a'; ctx.beginPath(); ctx.roundRect(200, 330, 640, 700, 26); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = '#fffdf7'; ctx.fillRect(240, 390, 560, 610);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(420, 310, 200, 70, 12); ctx.fill();
  font(ctx, 46, 700, FONT_DISPLAY, 'condensed'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK;
  ctx.fillText('TASK LIST', 280, 450);
  const items: [string, number, string][] = [['CLOUDS', 83.92, '#14c25a'], ['SUNSHINE', 84.38, '#14c25a'], ['RAINBOWS', 85.04, '#e8143f']];
  items.forEach(([name, at, c], i) => {
    const y = 560 + i * 120;
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeRect(280, y - 30, 60, 60);
    font(ctx, 50, 700, FONT_DISPLAY, 'condensed'); ctx.fillStyle = INK; ctx.fillText(name, 370, y + 2);
    check(ctx, 290, y - 4, (t - at) / 0.18, c);
  });
  font(ctx, 24, 400, FONT_MONO); ctx.fillStyle = rgba(INK, 0.7); ctx.fillText('SOURCE:', 280, 930);
  ctx.fillStyle = INK; ctx.fillRect(400, 915, 300, 30);
  ctx.restore();

  // the question mark
  const q = (at: number, x: number, y: number, size: number, rot: number) => {
    const l = t - at; if (l < 0) return;
    const sc = ease.outBack(l / 0.3) * (1 + 0.04 * k);
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot + Math.sin(t * 2 + x) * 0.05); ctx.scale(sc, sc);
    font(ctx, size, 700, FONT_DISPLAY);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.04; ctx.strokeStyle = INK;
    ctx.fillStyle = INK; ctx.fillText('?', size * 0.03, size * 0.03);
    ctx.fillStyle = rainbowStripes(ctx, -size * 0.72, 0, RAINBOW);
    ctx.fillText('?', 0, 0); ctx.strokeText('?', 0, 0);
    ctx.restore();
  };
  q(S.ask, 1380, 960, 640, 0.08);
  q(83.56, 1720, 560, 260, -0.2);
}

// =====================================================================
// P4. DOOR — "a simple facility": push in on the factory door; it opens on the chorus.
// =====================================================================
function sDoor(ctx: Ctx, t: number) {
  const p = invLerp(S.door, S.end, t);
  const k = pulse('kick', t, 10, 0.4);
  fillBg(ctx, vGradient(ctx, [[0, '#0a0620'], [1, '#3a1430']]) as unknown as string);
  for (const s of STARS) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(s.x, s.y * 0.5, s.r, 0, Math.PI * 2); ctx.fill(); }
  const z = Math.exp(Math.log(7.5) * ease.inCubic(p)) * (1 + 0.03 * k);
  const dx = 960, dy = 820;
  const [sx, sy] = shake(t, 8 * k * (0.3 + p));
  ctx.save();
  ctx.translate(W / 2 + sx, H / 2 + 80 + sy); ctx.scale(z, z); ctx.translate(-dx, -dy);
  // facade
  const wall = '#d8c8e6', sh = '#9a84b0', line = '#4a2a4a';
  ctx.fillStyle = sh; ctx.fillRect(330, 470, 1260, 560);
  ctx.fillStyle = wall; ctx.fillRect(345, 480, 1230, 550);
  ctx.fillStyle = wall; ctx.beginPath(); ctx.moveTo(300, 480); ctx.lineTo(960, 250); ctx.lineTo(1620, 480); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = line; ctx.lineWidth = 8; ctx.stroke();
  for (let i = 0; i < 10; i++) {
    if (i === 4 || i === 5) continue;
    const x = 380 + i * 122;
    ctx.fillStyle = sh; ctx.fillRect(x, 500, 46, 530); ctx.fillStyle = wall; ctx.fillRect(x + 8, 500, 30, 530);
  }
  // sign with flickering letters
  const sign = 'RAINBOW FACTORY';
  font(ctx, 60, 700, FONT_DISPLAY, 'condensed'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const sw = ctx.measureText(sign).width;
  let x = 960 - sw / 2;
  for (let i = 0; i < sign.length; i++) {
    const ch = sign[i];
    const on = hash2(Math.floor(t * 18), i) > 0.12 ? 1 : 0.25;
    ctx.fillStyle = on > 0.5 ? RAINBOW[i % 6] : '#4a3a5a';
    ctx.fillText(ch, x, 420);
    x += ctx.measureText(ch).width;
  }
  // door: red light leaking, halves sliding open at the end
  const open = ease.inOutCubic(invLerp(S.end - 0.32, S.end, t));
  const glow = 0.35 + 0.65 * p;
  const lg = ctx.createRadialGradient(dx, dy + 60, 10, dx, dy + 60, 420);
  lg.addColorStop(0, `rgba(255,60,90,${0.6 * glow})`); lg.addColorStop(1, 'rgba(255,60,90,0)');
  ctx.fillStyle = lg; ctx.fillRect(dx - 420, dy - 360, 840, 780);
  ctx.fillStyle = '#ffe9ee'; ctx.fillRect(dx - 110, 640, 220, 390); // light behind the door
  const half = 110 * (1 - open);
  ctx.fillStyle = '#3a1424';
  ctx.fillRect(dx - 110, 640, half, 390);
  ctx.fillRect(dx + 110 - half, 640, half, 390);
  ctx.strokeStyle = line; ctx.lineWidth = 6; ctx.strokeRect(dx - 116, 634, 232, 400);
  // gap glow
  if (open < 1) { ctx.fillStyle = `rgba(255,90,120,${glow})`; ctx.fillRect(dx - 3, 640, 6, 390); }
  ctx.restore();
  const wo = ease.inExpo(invLerp(S.end - 0.18, S.end, t));
  if (wo > 0) { ctx.fillStyle = `rgba(255,240,244,${wo})`; ctx.fillRect(0, 0, W, H); }
}

export const SCENES2: Scene[] = [
  { id: 'line', start: S.line, end: S.readout, draw: sLine },
  { id: 'readout', start: S.readout, end: S.night, draw: sReadout },
  { id: 'night', start: S.night, end: S.fill, draw: sNight },
  { id: 'fill', start: S.fill, end: S.delve, draw: sFill },
  { id: 'delve', start: S.delve, end: S.myth, draw: sDelve },
  { id: 'myth', start: S.myth, end: S.city, draw: sMyth },
  { id: 'city', start: S.city, end: S.decor, draw: sCity },
  { id: 'decor', start: S.decor, end: S.scale, draw: sDecor },
  { id: 'scale', start: S.scale, end: S.dash, draw: sScale },
  { id: 'dash', start: S.dash, end: S.ask, draw: sDash },
  { id: 'ask', start: S.ask, end: S.door, draw: sAsk },
  { id: 'door', start: S.door, end: S.end, draw: sDoor },
];

void typed; void glowLine; void smooth; void NIGHT;

export { sLine, sReadout, sNight, sDelve, sMyth, sCity, sDecor, sScale, sDash, sAsk, sDoor, POSTERS, STARS };
