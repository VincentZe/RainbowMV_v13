// The edit: scene windows anchored to the beat grid and lyric lines.
// Every scene is a pure function of song time t.
import { W, H, RAINBOW, RAINBOW_DEEP, clamp, lerp, invLerp, smooth, ease, hash2, rgba, desat, mixHex, noise1 } from '../util';
import { A, feat, pulse, beatPulse, barPulse, stepBeats, beatAt } from '../data';
import {
  Ctx, FONT_DISPLAY, FONT_MONO, font, fillBg, vGradient, rainbowStripes, cloud, gear, wing,
  splitText, label, typed, sparkle, hazard, glowLine, shake,
} from '../draw';
import { SCENES3, U } from './scenes3';
import { production } from '../sugar/production';
import { transfer } from '../sugar/transfer';
import { overture, throughBearing } from '../overture';
import { impact } from '../starFlight';
import { tale } from './storybook';
import { SCENES2_PDOOM } from './pdoom/pdoomSegment2';
import { firstPick, musicBox } from './strings';
import { bookStart } from './elasticRainbow';

export interface Scene { id: string; start: number; end: number; draw: (ctx: Ctx, t: number) => void }

// ---- cut points (seconds), all from assets/data/audio.json ----
export const T = {
  open: 0,
  sky: 3.205,      // first kick
  blueprint: impact, // starburst
  title: 21.638,   // bar 14 double hit
  verse: 27.787,   // verse1 section start
  v2: 30.093,      // beat 78, line 1
  v3: 33.14,       // kick, line 2
  v4: 36.23,       // kick, line 3
  device: 35.82,
  drop: 38.55,     // drop1, on "pegasus"
  seg1: 44.70,     // bar 29 — end of segment 1
  seg2: 87.7475,   // chorus1 start — end of segment 2
  seg3: 161.5445,  // chorus2 start — end of segment 3
  songEnd: 229.974,
  end: U.end,      // hold the composer through three silent cursor blinks
};

const INK = '#2a1a2e';
const PAPER = '#fbefe3';

// =====================================================================
// 1. OPEN — a single hairline of white light meets a prism.
// =====================================================================
function sOpen(ctx: Ctx, t: number) {
  fillBg(ctx, '#07060c');
  const push = 1 + 0.06 * ease.inOutCubic(t / 3.2);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(push, push); ctx.translate(-W / 2, -H / 2);

  const px = 900, py = 540;
  // incoming beam
  const grow = ease.outCubic(invLerp(0.35, 1.65, t));
  if (grow > 0) glowLine(ctx, -20, py + 40, lerp(-20, px - 30, grow), lerp(py + 40, py + 4, grow), '#ffffff', 2.5, 1);

  // prism
  const pa = smooth(invLerp(0.9, 1.6, t));
  if (pa > 0) {
    ctx.save();
    ctx.globalAlpha = pa;
    ctx.strokeStyle = '#e8e4ff'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py - 110); ctx.lineTo(px + 110, py + 80); ctx.lineTo(px - 110, py + 80); ctx.closePath();
    ctx.fillStyle = 'rgba(200,190,255,0.06)'; ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // spectrum fan out (from bar 1)
  const fan = ease.outCubic(invLerp(1.65, 3.0, t));
  if (fan > 0) {
    RAINBOW.forEach((c, i) => {
      const y1 = py + 10 + (i - 2.5) * 70 * fan + 40;
      glowLine(ctx, px + 40, py + 8 + i * 3, lerp(px + 40, W + 40, fan), lerp(py + 8, y1 + 120, fan), c, 3, 1.1);
    });
  }
  // flare at the prism on bar 1
  const fl = Math.exp(-Math.max(0, t - 1.65) * 3) * (t > 1.65 ? 1 : 0);
  if (fl > 0.01) {
    const g = ctx.createRadialGradient(px + 30, py + 8, 0, px + 30, py + 8, 260);
    g.addColorStop(0, `rgba(255,255,255,${0.5 * fl})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();

  // captions
  ctx.fillStyle = '#b9b2d8';
  font(ctx, 22, 400, FONT_MONO);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(typed('CLOUDSDALE WEATHER AUTHORITY', invLerp(0.4, 1.4, t)), 120, 920);
  ctx.fillStyle = '#6f688f';
  ctx.fillText(typed('TRAINING REEL 01  //  HOW RAINBOWS ARE MADE', invLerp(1.3, 2.6, t)), 120, 956);
  ctx.textAlign = 'right';
  ctx.fillText(typed('REV. 12', invLerp(2.2, 2.6, t)), W - 120, 956);

  // fade in from black
  const fi = 1 - smooth(t / 0.6);
  if (fi > 0) { ctx.fillStyle = `rgba(0,0,0,${fi})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// 2. SKY — candy sky, a rainbow draws itself, the camera tilts down to its source.
// =====================================================================
const SKY_CLOUDS = Array.from({ length: 26 }, (_, i) => ({
  x: hash2(i, 1) * 2600 - 300,
  y: 120 + hash2(i, 2) * 1400,
  w: 220 + hash2(i, 3) * 380,
  d: 0.35 + 0.65 * hash2(i, 4), // depth / parallax
  seed: i * 13 + 5,
}));
const FLOCK = Array.from({ length: 9 }, (_, i) => ({ dx: hash2(i, 31) * 340, dy: hash2(i, 32) * 120, ph: hash2(i, 33) * 6 }));

function sSky(ctx: Ctx, t: number) {
  const lt = t - T.sky;
  const tilt = ease.inOutCubic(invLerp(9.34, 14.4, t));
  const camY = tilt * 700;
  const dusk = smooth(invLerp(11, 15.29, t));

  // sky
  ctx.fillStyle = vGradient(ctx, [
    [0, mixHex('#ffb3d1', '#7d5fb8', dusk)],
    [0.55, mixHex('#d9c4ff', '#ef8fa8', dusk)],
    [1, mixHex('#bff0ff', '#ffc58f', dusk)],
  ]);
  ctx.fillRect(0, 0, W, H);

  // sun glow
  const sg = ctx.createRadialGradient(1450, 260 - camY * 0.3, 0, 1450, 260 - camY * 0.3, 700);
  sg.addColorStop(0, 'rgba(255,255,240,0.75)'); sg.addColorStop(1, 'rgba(255,255,240,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);

  const k = pulse('kick', t, 6, 0.5);
  const zoom = 1 + 0.012 * k + 0.05 * smooth(invLerp(13.9, 15.29, t));
  ctx.save();
  ctx.translate(W / 2, H * 0.6); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H * 0.6);

  // far clouds
  const drawClouds = (minD: number, maxD: number, upperOnly = false) => {
    for (const c of SKY_CLOUDS) {
      if (c.d < minD || c.d >= maxD) continue;
      if (upperOnly && c.y > 820) continue;
      let x = ((c.x - lt * 18 * c.d) % 2700 + 2700) % 2700 - 400;
      const y = c.y - camY * c.d;
      if (y < -100 || y > H + 300) continue;
      const fill = mixHex('#ffffff', '#ffe1ec', (1 - c.d) * 0.6 + dusk * 0.3);
      const shade = mixHex('#e6d6ff', '#c99ac7', dusk);
      cloud(ctx, x, y, c.w * (0.6 + c.d * 0.6), c.seed, fill, shade);
    }
  };
  drawClouds(0, 0.6);
  drawClouds(0.6, 1.01, true);

  // rainbow arc — grows from the factory chimney (right) across the sky
  const cx = 1000, cy = 1250 - camY;
  const prog = ease.outCubic(invLerp(T.sky, 10.5, t));
  const glow = 0.85 + 0.3 * k;
  if (prog > 0) {
    ctx.save();
    ctx.lineCap = 'butt';
    RAINBOW.forEach((c, i) => {
      const r = 820 - i * 22;
      ctx.strokeStyle = rgba(c, 0.92 * glow > 1 ? 1 : 0.92 * glow);
      ctx.lineWidth = 23;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, -Math.PI * prog, true);
      ctx.stroke();
    });
    // soft halo
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,255,255,${0.10 + 0.12 * k})`;
    ctx.lineWidth = 200;
    ctx.beginPath(); ctx.arc(cx, cy, 765, 0, -Math.PI * prog, true); ctx.stroke();
    ctx.restore();
    // tip sparkle
    const a = -Math.PI * prog;
    const tx = cx + Math.cos(a) * 765, ty = cy + Math.sin(a) * 765;
    if (prog < 0.999) sparkle(ctx, tx, ty, 40 + 15 * Math.sin(t * 20), 'rgba(255,255,255,0.95)');
  }
  // hat glints on the arc
  for (const [ht, hs] of A.onsets.hat) {
    if (ht > t || t - ht > 0.5 || ht < T.sky || hs < 0.3) continue;
    const a = -Math.PI * (0.15 + hash2(Math.round(ht * 100), 3) * 0.7);
    const f = 1 - (t - ht) / 0.5;
    sparkle(ctx, cx + Math.cos(a) * 765, cy + Math.sin(a) * 765, 50 * f, `rgba(255,255,255,${f})`);
  }

  // flock of tiny pegasi flying toward the factory (they don't come back)
  const fp = invLerp(7.8, 15.0, t);
  if (fp > 0 && fp < 1) {
    for (const b of FLOCK) {
      const x = lerp(-200, 1445, ease.inOutCubic(fp)) + b.dx * (1 - fp) - 170 * (1 - fp);
      const y = lerp(380, 1600, ease.inQuad(fp)) - camY + b.dy * (1 - fp);
      const flap = Math.sin(t * 14 + b.ph);
      ctx.strokeStyle = mixHex('#5a4a7a', '#3a1f3a', dusk); ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 16, y - 6 * flap); ctx.quadraticCurveTo(x - 6, y - 8, x, y); ctx.quadraticCurveTo(x + 6, y - 8, x + 16, y - 6 * flap);
      ctx.stroke();
    }
  }

  // factory on its cloud island, scaled about the chimney top so the rainbow stays plugged in
  ctx.save();
  ctx.translate(1760, 1235 - camY); ctx.scale(1.5, 1.5); ctx.translate(-1760, -1235);
  drawFactory(ctx, 0, 0, t, dusk);
  ctx.restore();
  // a cloud bank swallowing the rainbow's left foot
  {
    const fill = mixHex('#ffffff', '#f0cfe0', dusk), sh = mixHex('#d8c8f4', '#a77aa4', dusk);
    cloud(ctx, 120, 1330 - camY, 560, 41, fill, sh);
    cloud(ctx, 420, 1360 - camY, 520, 42, fill, sh);
  }

  ctx.restore();

  // red creep at the end
  const red = smooth(invLerp(13.95, 15.29, t)) * 0.25;
  if (red > 0) { ctx.fillStyle = `rgba(120,0,40,${red})`; ctx.fillRect(0, 0, W, H); }

  // caption
  font(ctx, 22, 400, FONT_MONO);
  ctx.textAlign = 'left'; ctx.fillStyle = rgba('#3a2a5a', 0.75 * smooth(invLerp(4.7, 5.4, t)) * (1 - smooth(invLerp(8.6, 9.3, t))));
  ctx.fillText('FIG. 1 — A RAINBOW, AS SEEN FROM BELOW', 120, 980);
  ctx.fillStyle = rgba('#3a1f3a', 0.8 * smooth(invLerp(12.4, 13.0, t)));
  ctx.fillText(typed('FIG. 2 — ITS SOURCE', invLerp(12.4, 13.2, t)), 120, 980);
}

function drawFactory(ctx: Ctx, ox: number, oy: number, t: number, dusk: number) {
  ctx.save();
  ctx.translate(ox, oy);
  const wall = mixHex('#f4eefc', '#cdb8d8', dusk);
  const shade = mixHex('#c9b8e6', '#8a6a92', dusk);
  const line = mixHex('#7a6aa0', '#4a2a4a', dusk);
  // chimney (rainbow source) centred at x=1760
  ctx.fillStyle = shade; ctx.fillRect(1690, 1235, 140, 260);
  ctx.fillStyle = wall; ctx.fillRect(1700, 1235, 120, 260);
  ctx.fillStyle = line; ctx.fillRect(1680, 1228, 160, 18);
  // second stack (dark smoke)
  ctx.fillStyle = shade; ctx.fillRect(1395, 1300, 70, 200);
  ctx.fillStyle = line; ctx.fillRect(1385, 1294, 90, 12);
  for (let i = 0; i < 5; i++) {
    const ph = ((t * 0.35 + i / 5) % 1);
    ctx.fillStyle = `rgba(70,50,80,${0.2 * (1 - ph) * (0.3 + dusk)})`;
    ctx.beginPath(); ctx.arc(1430 - ph * 140, 1280 - ph * 260, 30 + ph * 70, 0, Math.PI * 2); ctx.fill();
  }
  // main hall with columns
  ctx.fillStyle = shade; ctx.fillRect(1200, 1380, 700, 160);
  ctx.fillStyle = wall; ctx.fillRect(1210, 1390, 680, 150);
  // pediment
  ctx.fillStyle = wall; ctx.beginPath(); ctx.moveTo(1180, 1385); ctx.lineTo(1550, 1290); ctx.lineTo(1920, 1385); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = line; ctx.lineWidth = 4; ctx.stroke();
  // columns
  for (let i = 0; i < 8; i++) {
    const x = 1240 + i * 88;
    ctx.fillStyle = shade; ctx.fillRect(x, 1400, 26, 130);
    ctx.fillStyle = wall; ctx.fillRect(x + 4, 1400, 16, 130);
  }
  // door: dark, slightly glowing red
  const dp = barPulse(t, 3);
  ctx.fillStyle = mixHex('#3a2440', '#2a0814', dusk);
  ctx.fillRect(1505, 1440, 90, 100);
  ctx.fillStyle = `rgba(255,40,70,${0.25 + 0.5 * dp * dusk})`;
  ctx.fillRect(1515, 1450, 70, 90);
  // beacon on the chimney
  const bp = barPulse(t, 5);
  const bg = ctx.createRadialGradient(1760, 1222, 0, 1760, 1222, 60);
  bg.addColorStop(0, `rgba(255,50,80,${0.4 + 0.6 * bp})`); bg.addColorStop(1, 'rgba(255,50,80,0)');
  ctx.fillStyle = bg; ctx.fillRect(1700, 1160, 120, 120);
  // island cloud
  const isl = mixHex('#ffffff', '#f0cfe0', dusk);
  const isls = mixHex('#d8c8f4', '#a77aa4', dusk);
  for (let i = 0; i < 7; i++) cloud(ctx, 1020 + i * 160, 1700 + (i % 2) * 24, 330, 300 + i, isl, isls);
  ctx.restore();
}

// =====================================================================
// 3. BLUEPRINT — the machine, as a technical drawing. Beat cuts between framings.
// =====================================================================
const BP = { bg: '#0c1a3a', line: '#cfe3ff', dim: 'rgba(160,195,255,0.35)' };

function drawMachine(ctx: Ctx, t: number, flash: number) {
  const L = mixHex('#cfe3ff', '#ffffff', flash);
  ctx.strokeStyle = L; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const flow = t * 220;

  // pipe main run
  const pipe = (x0: number, x1: number, y: number) => {
    ctx.strokeStyle = L; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x0, y - 26); ctx.lineTo(x1, y - 26); ctx.moveTo(x0, y + 26); ctx.lineTo(x1, y + 26); ctx.stroke();
    ctx.save();
    ctx.setLineDash([46, 30]); ctx.lineDashOffset = -flow;
    RAINBOW.forEach((c, i) => {
      ctx.strokeStyle = c; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x0, y - 16 + i * 6.4); ctx.lineTo(x1, y - 16 + i * 6.4); ctx.stroke();
    });
    ctx.restore();
  };

  // INTAKE funnel at x=300
  ctx.strokeStyle = L; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(80, 180); ctx.lineTo(520, 180); ctx.lineTo(360, 470); ctx.lineTo(240, 470); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(240, 470); ctx.lineTo(240, 540); ctx.moveTo(360, 470); ctx.lineTo(360, 540); ctx.stroke();
  // little wing icons sinking into the funnel
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.45 + i / 5) % 1;
    const x = lerp(140 + i * 70, 300, ph), y = lerp(110, 440, ph);
    const s = lerp(0.42, 0.12, ph);
    ctx.globalAlpha = 1 - ph;
    wing(ctx, x + 4, y, s, 1, 'rgba(0,0,0,0)', L, 2.5);
    ctx.save(); ctx.translate(x - 4, y); ctx.scale(-1, 1); wing(ctx, 0, 0, s, 1, 'rgba(0,0,0,0)', L, 2.5); ctx.restore();
    ctx.globalAlpha = 1;
  }
  pipe(300, 820, 566);
  ctx.beginPath(); ctx.rect(274, 540, 52, 52); ctx.stroke();

  // GEARS cluster ~ x 900-1300
  const step = stepBeats(t, 7) * (Math.PI / 6);
  gear(ctx, 960, 420, 150, 14, step, { stroke: L, lw: 2.5 });
  gear(ctx, 1180, 600, 95, 9, -step * (14 / 9) + 0.2, { stroke: L, lw: 2.5 });
  gear(ctx, 1170, 300, 70, 7, -step * 2 + 0.1, { stroke: L, lw: 2.5 });
  pipe(1270, 1500, 566);

  // GAUGE at 1600
  const gx = 1620, gy = 566;
  ctx.strokeStyle = L; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(gx, gy, 110, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(gx, gy, 92, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i >= 8 ? '#ff4f6a' : L;
    ctx.beginPath(); ctx.moveTo(gx + Math.cos(a) * 80, gy + Math.sin(a) * 80); ctx.lineTo(gx + Math.cos(a) * 92, gy + Math.sin(a) * 92); ctx.stroke();
  }
  const needle = Math.PI * 0.75 + clamp(feat('rms', t) * 1.4 + 0.08 * Math.sin(t * 9)) * Math.PI * 1.5;
  ctx.strokeStyle = '#ff4f6a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(needle) * 78, gy + Math.sin(needle) * 78); ctx.stroke();
  pipe(1730, 1980, 566);

  // SEPARATION VAT at 2250
  const vx = 2250, vy = 540;
  ctx.strokeStyle = L; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(vx, vy - 260, 250, 60, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(vx - 250, vy - 260); ctx.lineTo(vx - 250, vy + 220); ctx.ellipse(vx, vy + 220, 250, 60, 0, Math.PI, 0, true); ctx.lineTo(vx + 250, vy - 260); ctx.stroke();
  // swirling spectral layers inside
  ctx.save();
  ctx.beginPath(); ctx.rect(vx - 248, vy - 250, 496, 520); ctx.clip();
  const sw = t * 1.6 + stepBeats(t, 5) * 0.3;
  RAINBOW.forEach((c, i) => {
    ctx.strokeStyle = rgba(c, 0.85); ctx.lineWidth = 9;
    ctx.beginPath();
    for (let x = -250; x <= 250; x += 10) {
      const y = vy + 180 - i * 62 + Math.sin(x * 0.02 + sw + i * 0.9) * 18 * (1 + flash);
      x === -250 ? ctx.moveTo(vx + x, y) : ctx.lineTo(vx + x, y);
    }
    ctx.stroke();
  });
  ctx.restore();
  pipe(2500, 2820, 566);
  // OUTPUT nozzle
  ctx.strokeStyle = L; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(2820, 520); ctx.lineTo(2960, 470); ctx.lineTo(2960, 660); ctx.lineTo(2820, 612); ctx.stroke();

  // labels
  label(ctx, 300, 180, 380, 120, 'FIG. 3 — INTAKE', BP.line);
  label(ctx, 420, 330, 600, 280, 'INPUT:', BP.line);
  ctx.fillStyle = '#000'; ctx.fillRect(712, 266, 210, 28); // redacted
  label(ctx, 1110, 420, 1300, 160, 'CYCLE DRIVE  156.1 RPM', BP.line);
  label(ctx, 1620, 456, 1700, 330, 'PRESSURE', BP.line);
  label(ctx, 2250, 280, 2560, 200, 'SPECTRA SEPARATION', BP.line);
  label(ctx, 2000, 800, 1820, 880, 'DO NOT OPEN DURING CYCLE', '#ff8a9a');
  label(ctx, 2960, 560, 3060, 420, 'OUTPUT: RAINBOW', BP.line);
}

function sBlueprint(ctx: Ctx, t: number) {
  fillBg(ctx, BP.bg);
  const k = pulse('kick', t, 9, 0.5);
  const flash = Math.max(k * 0.6, smooth(invLerp(21.2, 21.638, t)));

  // framings: [start, cx, cy, zoom, driftX]
  const shots: [number, number, number, number, number][] = [
    [T.blueprint, 1500, 520, 0.56, 60],
    [17.03, 1090, 450, 1.35, -40],
    [18.56, 360, 340, 1.5, 30],
    [20.10, 2250, 520, 1.1, -30],
  ];
  let s = shots[0];
  for (const sh of shots) if (t >= sh[0]) s = sh;
  const lt = t - s[0];
  const z = s[3] * (1 + 0.04 * lt) * (1 + 0.015 * k);
  const [sx, sy] = shake(t, 10 * k);
  const cx = s[1] + s[4] * lt, cy = s[2];

  // grid (screen-locked but offset with camera for parallax)
  const gox = -cx * z * 0.5, goy = -cy * z * 0.5;
  const grid = (step: number, color: string) => {
    ctx.strokeStyle = color; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = ((gox % step) + step) % step; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = ((goy % step) + step) % step; y < H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
  };
  grid(40, 'rgba(140,180,255,0.07)');
  grid(200, 'rgba(140,180,255,0.18)');

  ctx.save();
  ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(z, z); ctx.translate(-cx, -cy);
  drawMachine(ctx, t, flash);
  ctx.restore();

  // frame chrome
  ctx.strokeStyle = BP.dim; ctx.lineWidth = 2;
  ctx.strokeRect(60, 60, W - 120, H - 120);
  font(ctx, 20, 400, FONT_MONO);
  ctx.fillStyle = BP.line; ctx.textAlign = 'left';
  ctx.fillText('RAINBOW FACTORY — PROCESS DIAGRAM', 84, 96);
  ctx.textAlign = 'right';
  const sheet = shots.indexOf(s) + 1;
  ctx.fillText(`SHEET ${sheet}/4   SCALE 1:${Math.round(40 / s[3])}`, W - 84, 96);
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(207,227,255,0.6)';
  ctx.fillText(`T+${t.toFixed(2)}s`, 84, H - 80);

  if (flash > 0.02) { ctx.fillStyle = `rgba(255,255,255,${flash * 0.35})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// 4. TITLE — RAINBOW / FACTORY slams, then the colour drains out.
// =====================================================================
function sTitle(ctx: Ctx, t: number) {
  const drain = smooth(invLerp(23.18, 26.25, t));
  const build = invLerp(26.25, T.verse, t);
  fillBg(ctx, mixHex('#fff1e4', '#170914', drain));

  // background candy stripes, sliding, fading with drain
  ctx.save();
  ctx.globalAlpha = 0.18 * (1 - drain);
  ctx.translate(W / 2, H / 2); ctx.rotate(-0.35);
  const off = (t * 60) % 240;
  RAINBOW.forEach((c, i) => {
    ctx.fillStyle = c;
    for (let x = -1600 + i * 40 + off; x < 1600; x += 240) ctx.fillRect(x, -1200, 40, 2400);
  });
  ctx.restore();

  const s1 = t - T.title, s2 = t - 22.02;
  const slam = Math.max(Math.exp(-s1 * 6), s2 > 0 ? Math.exp(-s2 * 6) : 0);
  const [sx, sy] = shake(t, 26 * slam + 6 * build * build);
  const zoom = 1 + 0.035 * (t - T.title) / 6;

  ctx.save();
  ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(zoom, zoom);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';

  const colors = RAINBOW.map((c) => desat(c, drain * 0.85));
  const drawWord = (text: string, y: number, local: number, size: number) => {
    if (local < 0) return;
    const sc = lerp(1.7, 1, ease.outExpo(local / 0.35));
    ctx.save();
    ctx.translate(0, y); ctx.scale(sc, sc);
    font(ctx, size, 700, FONT_DISPLAY, 'condensed');
    const fill = rainbowStripes(ctx, -size * 0.74, 0, colors);
    // outline / shadow
    ctx.lineJoin = 'round';
    ctx.strokeStyle = mixHex(INK, '#000000', drain); ctx.lineWidth = 16;
    ctx.strokeText(text, 10, 12);
    ctx.fillStyle = mixHex(INK, '#000000', drain); ctx.fillText(text, 10, 12);
    ctx.strokeText(text, 0, 0);
    splitText(ctx, text, 0, 0, 24 * Math.exp(-local * 7), fill);
    ctx.restore();
  };
  drawWord('RAINBOW', -30, s1, 250);
  drawWord('FACTORY', 210, s2, 250);

  // drips (the colour leaking down) after the drain starts
  if (drain > 0) {
    for (let i = 0; i < 22; i++) {
      const x = -640 + hash2(i, 5) * 1280;
      const delay = hash2(i, 6) * 0.6;
      const len = ease.inCubic(invLerp(delay, 1, drain)) * (120 + hash2(i, 7) * 380);
      if (len <= 1) continue;
      const w = 10 + hash2(i, 8) * 16;
      const y0 = 222;
      ctx.fillStyle = mixHex(RAINBOW_DEEP[i % 6], '#8a0a24', drain);
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y0, w, len, w / 2);
      ctx.fill();
      ctx.beginPath(); ctx.arc(x, y0 + len, w * 0.75, 0, Math.PI * 2); ctx.fill();
    }
  }
  // subtitle
  font(ctx, 26, 400, FONT_MONO);
  ctx.fillStyle = mixHex('#5a3f60', '#c9a0b4', drain);
  ctx.globalAlpha = smooth(invLerp(22.4, 23.0, t));
  ctx.fillText('— A CLOUDSDALE WEATHER DIVISION FACILITY —', 0, 300);
  ctx.globalAlpha = 1;
  ctx.restore();

  // flicker during the empty bar (24.71-26.25): lights stutter
  if (t > 24.71 && t < 26.25) {
    const f = Math.floor(t * 24);
    if (hash2(f, 77) > 0.82) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H); }
  }
  // build: siren sweep + hazard bands
  if (build > 0) {
    const a = t * 7;
    const g = ctx.createRadialGradient(W / 2 + Math.cos(a) * 900, H / 2 + Math.sin(a) * 500, 0, W / 2 + Math.cos(a) * 900, H / 2 + Math.sin(a) * 500, 900);
    g.addColorStop(0, `rgba(255,20,60,${0.45 * build})`); g.addColorStop(1, 'rgba(255,20,60,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    const bh = 90 * ease.outCubic(build * 1.4);
    hazard(ctx, 0, 0, W, bh, t * 300);
    hazard(ctx, 0, H - bh, W, bh, -t * 300);
  }
  // impact flash
  if (slam > 0.6) { ctx.fillStyle = `rgba(255,255,255,${(slam - 0.6) * 1.5})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// 5. VERSE — the training manual (flat MG on paper). Lyrics carry the frame.
// =====================================================================
function paper(ctx: Ctx, color = PAPER, dot = 'rgba(42,26,46,0.06)') {
  fillBg(ctx, color);
  ctx.fillStyle = dot;
  for (let y = 0; y < H; y += 28) for (let x = (y / 28) % 2 ? 14 : 0; x < W; x += 28) {
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  }
}

function vial(ctx: Ctx, x: number, y: number, color: string, fill: number, wob: number) {
  const w = 86, h = 230;
  ctx.save();
  ctx.translate(x, y);
  // liquid
  ctx.beginPath(); ctx.roundRect(-w / 2, -h, w, h, [6, 6, w / 2, w / 2]); ctx.save(); ctx.clip();
  const ly = -h * fill;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w, ly + wob); ctx.quadraticCurveTo(0, ly - wob * 2, w, ly - wob); ctx.lineTo(w, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-w / 2 + 12, -h + 20, 12, h - 50);
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h, w, h, [6, 6, w / 2, w / 2]); ctx.stroke();
  ctx.fillStyle = INK; ctx.fillRect(-w / 2 - 10, -h - 14, w + 20, 18);
  ctx.restore();
}

function sVerse(ctx: Ctx, t: number) {
  const b = beatAt(t);
  const bp = beatPulse(t, 9);
  const k = pulse('kick', t, 8, 0.5);

  if (t < T.v2) {
    // 5a — conveyor of vials stepping one slot per beat
    paper(ctx);
    // pale machinery silhouettes behind
    const st = stepBeats(t, 6);
    gear(ctx, 260, 330, 190, 12, st * 0.26, { fill: '#f1dccb' });
    gear(ctx, 1700, 260, 140, 10, -st * 0.35, { fill: '#f1dccb' });
    // belt
    const by = 820;
    ctx.fillStyle = INK; ctx.fillRect(0, by, W, 40);
    ctx.fillStyle = '#efe0d2';
    const shift = (st * 220) % 220;
    for (let x = -220 + shift; x < W + 220; x += 55) ctx.fillRect(x, by + 14, 26, 12);
    for (let i = -1; i < 11; i++) {
      const x = i * 220 + shift - 60;
      const id = i - Math.floor(st);
      const c = RAINBOW[((id % 6) + 6) % 6];
      const wob = Math.sin(t * 11 + i) * 6 * (1 - b.phase);
      vial(ctx, x, by - 4 - bp * 10 * ((i + b.i) % 2), c, 0.62 + 0.08 * Math.sin(id), wob);
    }
    ctx.fillStyle = '#d9c3b0'; ctx.fillRect(0, by + 40, W, H - by - 40);
    font(ctx, 22, 400, FONT_MONO); ctx.fillStyle = rgba(INK, 0.6); ctx.textAlign = 'left';
    ctx.fillText('STEP 01 — BOTTLING', 120, 1000);
  } else if (t < T.v3) {
    // 5b — sugar and spice: a storybook rainbow with candy falling
    paper(ctx, '#ffe3ee', 'rgba(255,80,140,0.08)');
    const lt = t - T.v2;
    // falling sprinkles
    for (let i = 0; i < 70; i++) {
      const x = hash2(i, 1) * W;
      const y = ((hash2(i, 2) * 1300 + lt * (180 + hash2(i, 3) * 160)) % 1300) - 100;
      ctx.save(); ctx.translate(x, y); ctx.rotate(hash2(i, 4) * 6 + lt * (hash2(i, 5) - 0.5) * 4);
      ctx.fillStyle = RAINBOW[i % 6];
      ctx.beginPath(); ctx.roundRect(-14, -5, 28, 10, 5); ctx.fill();
      ctx.restore();
    }
    // open book
    const bob = Math.sin(lt * 2) * 6;
    ctx.save(); ctx.translate(W / 2, 760 + bob);
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.moveTo(-620, -150); ctx.quadraticCurveTo(-300, -200, 0, -150); ctx.quadraticCurveTo(300, -200, 620, -150); ctx.lineTo(640, 150); ctx.quadraticCurveTo(300, 110, 0, 160); ctx.quadraticCurveTo(-300, 110, -640, 150); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fffaf2';
    ctx.beginPath(); ctx.moveTo(-600, -140); ctx.quadraticCurveTo(-300, -180, -8, -136); ctx.lineTo(-8, 140); ctx.quadraticCurveTo(-300, 100, -612, 136); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(600, -140); ctx.quadraticCurveTo(300, -180, 8, -136); ctx.lineTo(8, 140); ctx.quadraticCurveTo(300, 100, 612, 136); ctx.closePath(); ctx.fill();
    // the "nice" rainbow on the left page, a gear-tooth hint on the right page
    const grow = ease.outCubic(invLerp(0, 0.8, lt));
    RAINBOW.forEach((c, i) => {
      ctx.strokeStyle = c; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.arc(-300, 90, 210 - i * 16, Math.PI, Math.PI + Math.PI * grow); ctx.stroke();
    });
    cloud(ctx, -510, 100, 160, 9, '#ffffff', '#f0d8e6');
    cloud(ctx, -90, 100, 160, 10, '#ffffff', '#f0d8e6');
    ctx.globalAlpha = smooth(invLerp(1.2, 2.2, lt));
    gear(ctx, 300, 10, 90, 10, lt * 0.6, { stroke: rgba(INK, 0.35), lw: 3 });
    font(ctx, 20, 400, FONT_MONO); ctx.fillStyle = rgba(INK, 0.4); ctx.textAlign = 'center';
    ctx.fillText('(SEE APPENDIX F)', 300, 130);
    ctx.globalAlpha = 1;
    ctx.restore();
    // sugar / spice pops
    const pop = (w0: number, x: number, y: number, c: string) => {
      const l = t - w0; if (l < 0 || l > 0.9) return;
      const r = ease.outBack(l / 0.25) * 70 * (1 - smooth(invLerp(0.5, 0.9, l)));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        sparkle(ctx, x + Math.cos(a) * r * 2.2, y + Math.sin(a) * r * 2.2, r * 0.35, c);
      }
      sparkle(ctx, x, y, r, c);
    };
    pop(32.094, 1500, 560, '#ff4f7b');
    pop(32.72, 1720, 420, '#8a6bff');
    font(ctx, 22, 400, FONT_MONO); ctx.fillStyle = rgba(INK, 0.6); ctx.textAlign = 'left';
    ctx.fillText('STEP 02 — WHAT YOU WERE TOLD', 120, 1000);
  } else if (t < T.v4) {
    // 5c — prism diagram, the "easy" version
    paper(ctx);
    const lt = t - T.v3;
    const px = 760, py = 700;
    const beam = ease.outCubic(invLerp(0, 0.6, lt));
    ctx.strokeStyle = INK; ctx.lineWidth = 14; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-20, 560); ctx.lineTo(lerp(-20, px - 40, beam), lerp(560, py - 20, beam)); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-20, 560); ctx.lineTo(lerp(-20, px - 40, beam), lerp(560, py - 20, beam)); ctx.stroke();
    // prism
    const pr = Math.sin(stepBeats(t, 5) * 0.0) + 0;
    ctx.save(); ctx.translate(px, py); ctx.rotate(pr);
    ctx.fillStyle = '#cfe9ff'; ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, -200); ctx.lineTo(180, 120); ctx.lineTo(-180, 120); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ctx.moveTo(-10, -150); ctx.lineTo(-40, -80); ctx.lineTo(-110, 90); ctx.lineTo(-80, 90); ctx.closePath(); ctx.fill();
    ctx.restore();
    const fan = ease.outCubic(invLerp(0.5, 1.4, lt)) * (1 + 0.05 * k);
    RAINBOW.forEach((c, i) => {
      const y1 = 380 + i * 115;
      ctx.strokeStyle = c; ctx.lineWidth = 34; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(px + 60, py - 10 + i * 8); ctx.lineTo(lerp(px + 60, W + 60, fan), lerp(py - 10 + i * 8, y1, fan)); ctx.stroke();
    });
    // numbered steps on beats
    const steps = ['1  COLLECT', '2  REFINE', '3  RELEASE'];
    steps.forEach((s, i) => {
      const at = T.v3 + 0.77 + i * 0.77;
      const l = t - at; if (l < 0) return;
      const sc = ease.outBack(l / 0.25);
      ctx.save(); ctx.translate(1180 + i * 0, 300 + i * 110 - 0); ctx.scale(sc, sc);
      ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(-10, -42, 420, 70, 35); ctx.fill();
      font(ctx, 40, 700, FONT_DISPLAY); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(s, 30, -6);
      ctx.restore();
    });
    font(ctx, 22, 400, FONT_MONO); ctx.fillStyle = rgba(INK, 0.6); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('STEP 03 — IT\'S EASY', 120, 1000);
  } else {
    // 5d — the pegasus device: wings on a turbine, the gauge climbs into red
    const lt = t - T.v4;
    const heat = smooth(invLerp(T.v4, T.drop, t));
    paper(ctx, mixHex(PAPER, '#3a0d1c', heat * 0.85), `rgba(42,26,46,${0.06 + heat * 0.1})`);
    const cx = W / 2, cy = 640;
    const spin = lt * lt * 2.2 + stepBeats(t, 6) * 0.2;
    // wings, spread mounted on the device
    const spread = 0.7 + 0.3 * ease.outBack(invLerp(0, 0.5, lt));
    const wf = mixHex('#ffffff', '#ffd8e0', heat);
    wing(ctx, cx + 170, cy - 40, 3.2, spread, wf, INK, 8);
    ctx.save(); ctx.translate(cx - 170, cy - 40); ctx.scale(-1, 1); wing(ctx, 0, 0, 3.2, spread, wf, INK, 8); ctx.restore();
    // turbine housing
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx, cy, 250, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mixHex('#efe0d2', '#5a1a2a', heat); ctx.beginPath(); ctx.arc(cx, cy, 225, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(spin);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = RAINBOW[i % 6];
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(110, -40, 210, -30); ctx.lineTo(205, 20); ctx.quadraticCurveTo(100, 10, 0, 0); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx, cy, 50, 0, Math.PI * 2); ctx.fill();
    // warning lights on beats
    for (let i = 0; i < 2; i++) {
      const x = i ? cx + 330 : cx - 330, y = cy + 220;
      const on = (b.i + i) % 2 === 0 ? bp : 0;
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = mixHex('#7a2a3a', '#ff2a4a', 0.3 + 0.7 * on * (0.4 + heat)); ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.fill();
    }
    // gauge strip at the bottom
    const gx = 460, gy = 960, gw = 1000;
    ctx.fillStyle = INK; ctx.fillRect(gx - 8, gy - 8, gw + 16, 46);
    const g = rainbowStripes(ctx, 0, 0, ['#5fe08a', '#ffd84a', '#ff9a3d', '#ff2a4a'], true, gx, gx + gw);
    ctx.fillStyle = g; ctx.fillRect(gx, gy, gw * clamp(0.15 + 0.9 * ease.inCubic(invLerp(T.v4, T.drop, t)) + 0.03 * bp), 30);
    font(ctx, 22, 400, FONT_MONO); ctx.fillStyle = mixHex(INK, '#ffd0d8', heat); ctx.textAlign = 'left';
    ctx.fillText('STEP 04 — THE PEGASUS DEVICE', 120, 1000 - 60);
    ctx.textAlign = 'right'; ctx.fillText('LOAD', gx - 20, gy + 24);
    // white-out into the drop
    const wo = ease.inExpo(invLerp(38.3, T.drop, t));
    if (wo > 0) { ctx.fillStyle = `rgba(255,255,255,${wo})`; ctx.fillRect(0, 0, W, H); }
  }
}

// =====================================================================
// 6. DROP — the factory switches on.
// =====================================================================
const SPARKS = Array.from({ length: 140 }, (_, i) => ({ a: hash2(i, 1) * Math.PI * 2, v: 500 + hash2(i, 2) * 1300, c: RAINBOW[i % 6], s: 4 + hash2(i, 3) * 10 }));

function sDrop(ctx: Ctx, t: number) {
  const lt = t - T.drop;
  const k = pulse('kick', t, 7, 0.5);
  const sn = pulse('snare', t, 12, 0.5);
  fillBg(ctx, '#0d0614');

  // framing changes each bar
  const framings = [
    { at: T.drop, zoom: 1.0, rot: 0, x: 0 },
    { at: 40.09, zoom: 1.6, rot: 0.25, x: 0 },
    { at: 41.62, zoom: 0.85, rot: -0.12, x: -380 },
    { at: 43.16, zoom: 1.25, rot: 0.0, x: 0 },
  ];
  let fr = framings[0];
  for (const f of framings) if (t >= f.at) fr = f;
  const flt = t - fr.at;
  const zoom = fr.zoom * (1 + 0.1 * k + 0.03 * flt);
  const [sx, sy] = shake(t, 22 * k);
  const cx = W / 2 + fr.x, cy = H / 2;

  ctx.save();
  ctx.translate(cx + sx, cy + sy); ctx.rotate(fr.rot + lt * 0.05); ctx.scale(zoom, zoom);

  // radial beams
  const rot = lt * 0.6 + stepBeats(t, 6) * 0.08;
  for (let i = 0; i < 24; i++) {
    const a0 = rot + (i / 24) * Math.PI * 2, a1 = a0 + Math.PI / 24;
    ctx.fillStyle = rgba(RAINBOW_DEEP[i % 6], 0.22 + 0.25 * k);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 2200, a0, a1); ctx.closePath(); ctx.fill();
  }
  // concentric rings stepping outward on beats
  const sb = stepBeats(t, 5);
  for (let i = 0; i < 8; i++) {
    const r = ((i + sb) % 8) * 160 + 80;
    ctx.strokeStyle = rgba(RAINBOW[(i + Math.floor(sb)) % 6], 0.5 * (1 - r / 1400));
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  }
  // turbine
  const spin = -lt * 6 - stepBeats(t, 8) * 0.4;
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, 300, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.rotate(spin);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.fillStyle = RAINBOW[i % 6];
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(140, -50, 270, -40); ctx.lineTo(262, 26); ctx.quadraticCurveTo(130, 14, 0, 0); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#0d0614'; ctx.beginPath(); ctx.arc(0, 0, 70, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 300, 0, Math.PI * 2); ctx.stroke();
  // centre eye pulses with the kick
  const eg = ctx.createRadialGradient(0, 0, 0, 0, 0, 140 + 80 * k);
  eg.addColorStop(0, `rgba(255,255,255,${0.7 + 0.3 * k})`); eg.addColorStop(0.4, 'rgba(255,80,120,0.5)'); eg.addColorStop(1, 'rgba(255,80,120,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = eg; ctx.fillRect(-300, -300, 600, 600);

  // sparks flung out on every kick
  const lk = A.onsets.kick.filter((o) => o[0] <= t && o[0] >= T.drop && o[1] > 0.5).slice(-3);
  lk.forEach(([kt], j) => {
    const age = t - kt;
    if (age > 1.2) return;
    for (let i = 0; i < SPARKS.length; i += 2) {
      const p = SPARKS[(i + j * 37) % SPARKS.length];
      const d = p.v * age * (1 - age * 0.35);
      ctx.fillStyle = rgba(p.c, 1 - age / 1.2);
      ctx.beginPath(); ctx.arc(Math.cos(p.a + j) * (300 + d), Math.sin(p.a + j) * (300 + d), p.s * (1 - age / 1.4), 0, Math.PI * 2); ctx.fill();
    }
  });
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();

  // ticker bands
  const tick = 'RAINBOW FACTORY  ▲  WEATHER STABILITY 100%  ▲  QUOTA EXCEEDED  ▲  NO SOUL GETS THROUGH  ▲  ';
  font(ctx, 46, 700, FONT_DISPLAY, 'condensed');
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const tw = ctx.measureText(tick).width;
  const band = (y: number, dir: number, bg: string, fg: string) => {
    ctx.fillStyle = bg; ctx.fillRect(0, y, W, 76);
    ctx.fillStyle = fg;
    const off = (((lt * 420 * dir) % tw) + tw) % tw;
    for (let x = -off; x < W; x += tw) ctx.fillText(tick, x, y + 40);
  };
  band(40, 1, '#ffd23a', '#1a1018');
  band(H - 116, -1, '#1a1018', '#ffd23a');

  // snare: a hard 2-frame inversion
  const so = A.onsets.snare.find((o) => o[1] >= 0.5 && t >= o[0] && t - o[0] < 0.067 && o[0] >= T.drop);
  if (so) {
    ctx.globalCompositeOperation = 'difference';
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }
  void sn;
  // opening white flash
  const wf = Math.exp(-lt * 5);
  if (wf > 0.01) { ctx.fillStyle = `rgba(255,255,255,${wf})`; ctx.fillRect(0, 0, W, H); }
}

export const SCENES: Scene[] = [
  { id: 'spectrum', start: T.open, end: T.sky, draw: overture },
  { id: 'star-chase', start: T.sky, end: T.blueprint, draw: overture },
  { id: 'starburst', start: T.blueprint, end: throughBearing, draw: overture },
  { id: 'unwind', start: throughBearing, end: firstPick, draw: musicBox },
  { id: 'pluck', start: firstPick, end: 21.637, draw: musicBox },
  { id: 'release', start: 21.637, end: bookStart, draw: musicBox },
  { id: 'pop-up', start: bookStart, end: T.verse, draw: musicBox },
  { id: 'tale', start: T.verse, end: T.device, draw: tale },
  { id: 'device', start: T.device, end: 39.514, draw: transfer },
  { id: 'gantry', start: 39.514, end: 41.623, draw: production },
  { id: 'stamping', start: 41.623, end: T.seg1, draw: production },
  ...SCENES2_PDOOM,
  ...SCENES3,
];

/** Exported segments (render presets). */
export const SEGMENTS = [
  { id: 'seg1', from: 0, to: T.seg1 },
  { id: 'seg2', from: T.seg1, to: T.seg2 },
  { id: 'seg3', from: T.seg2, to: T.seg3 },
  { id: 'seg4', from: T.seg3, to: T.end },
  { id: 'full', from: 0, to: T.end },
];

export function sceneAt(t: number): Scene {
  for (const s of SCENES) if (t < s.end) return s;
  return SCENES[SCENES.length - 1];
}

export { drawFactory, paper, vial, BP, INK, PAPER, sOpen, sSky, sBlueprint, sTitle, sVerse, sDrop };

// keep a couple of imports referenced for future scenes
void noise1; void lerp;
