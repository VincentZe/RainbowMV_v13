// Segments 3 & 4 (87.75 – 229.97 s): chorus 1, drop 2, chorus 2 and the outro.
// Story: the door opened. Inside is the factory; the souls go in, only colour comes out.
// The outro closes the training reel: the cheerful sky again, a rewind through the manual, the counter, the prism.
// NB: scenes.ts imports this module; anything imported from scenes.ts / scenes2.ts is only used inside functions.
import { W, H, RAINBOW, RAINBOW_DEEP, clamp, lerp, invLerp, smooth, ease, hash2, rgba, mixHex, desat } from './util';
import { A, feat, pulse, beatPulse, barPulse, stepBeats, beatAt } from './data';
import {
  Ctx, FONT_DISPLAY, FONT_MONO, font, fillBg, vGradient, rainbowStripes, cloud, gear, wing,
  typed, sparkle, glowLine, shake, pony, icon, hazard,
} from './draw';
import { drawFactory, paper, vial, INK, sOpen, sSky, sBlueprint, sTitle, sVerse, sDrop } from './scenes';
import { sLine, sReadout, sNight, sDelve, sMyth, sCity, sDecor, sScale, sDash, sAsk, sDoor, POSTERS } from './scenes2';
import type { Scene } from './scenes';
import { alloy, casing, dial, foundryWall, lightPool, radialTicks, tank } from './factoryArt';

// ---- cut points (seconds), from data/audio.json + data/lyrics.json ----
export const U = {
  hall: 87.7475,     // chorus1 — through the door
  gate: 93.90,       // bar 61, line 13 "...not a single soul gets through"
  posters: 100.05,   // bar 65, line 14 "...fears and horrors come true"
  gate2: 106.20,     // bar 69, line 15
  tunnel: 112.3465,  // drop2
  seq: 124.65,       // bar 81
  vortex: 136.95,    // bar 89 (after the kick roll 135–138.5)
  overload: 149.25,  // bar 97
  alone: 161.5445,   // chorus2 — the breakdown (bass/drums drop out 163–173.8)
  kaleido: 173.84,   // bar 113 — everything comes back
  outsky: 186.1435,  // outro
  montage: 198.44,   // bar 129
  counter: 212.28,   // bar 138 — the three hits 212.30 / 214.45 / 214.92 / 215.45
  bookend: 216.89,   // bar 141 — sub-bass hits
  end: 229.974,
};

const RED = '#ff2a4a';

/** White pony with an ink drop-shadow outline. */
function soul(ctx: Ctx, x: number, y: number, s: number, phase: number, color = '#ffffff', wings = true) {
  ctx.save();
  ctx.shadowColor = INK; ctx.shadowOffsetX = 5 * s; ctx.shadowOffsetY = 5 * s; ctx.shadowBlur = 0;
  pony(ctx, x, y, s, phase, color, wings);
  ctx.restore();
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  // A folded flight feather fan and a swept forelock pick up the rim light.
  ctx.fillStyle = '#bab2cb';
  ctx.beginPath(); ctx.moveTo(79,-96); ctx.quadraticCurveTo(54,-108,41,-62);
  ctx.quadraticCurveTo(59,-76,69,-68); ctx.quadraticCurveTo(66,-81,85,-91); ctx.fill();
  ctx.fillStyle = '#3b3041'; ctx.beginPath(); ctx.ellipse(104,-81,3.8,5,-0.2,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(104,-84,2,2);
  ctx.translate(22,-15); ctx.rotate(Math.sin(phase) * 0.08);
  const featherColors = ['#a79bb9', '#c4b9d4', '#dbd4e2', '#f1e8ec'];
  for (let i = 0; i < 4; i++) {
    const tipX = -92 + i * 12, tipY = -58 - i * 6;
    ctx.beginPath(); ctx.moveTo(3,4); ctx.quadraticCurveTo(-43,15-i*5,tipX,tipY);
    ctx.quadraticCurveTo(-45,-32-i*7,0,-10); ctx.quadraticCurveTo(11,-2,3,4);
    ctx.fillStyle = featherColors[i]; ctx.fill(); ctx.strokeStyle = '#897f9d'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.restore();
}

// =====================================================================
// C1a. HALL — dolly down the corridor of vats.
// =====================================================================
function sHall(ctx: Ctx, t: number) {
  const lt = t - U.hall;
  const k = pulse('kick', t, 8, 0.5);
  fillBg(ctx, vGradient(ctx, [[0, '#0c0208'], [0.45, '#3a0a1c'], [1, '#0c0208']]));
  const vx = 960, vy = 470, f = 520, camH = 3;
  const camZ = lt * 7 + stepBeats(t, 6) * 0.6;
  const P = (X: number, Y: number, Z: number) => { const d = Z - camZ; return [vx + (X * f) / d, vy + (Y * f) / d, f / d] as const; };
  // horizon glow
  const hg = ctx.createRadialGradient(vx, vy, 0, vx, vy, 700);
  hg.addColorStop(0, `rgba(255,60,90,${0.35 + 0.25 * k})`); hg.addColorStop(1, 'rgba(255,60,90,0)');
  ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);
  // floor lines
  ctx.strokeStyle = 'rgba(255,80,110,0.25)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let X = -12; X <= 12; X += 3) { const a = P(X, camH, camZ + 0.6), b = P(X, camH, camZ + 200); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  for (let z = Math.ceil(camZ / 4) * 4; z < camZ + 120; z += 4) { const a = P(-30, camH, z), b = P(30, camH, z); if (z - camZ < 0.6) continue; ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  ctx.stroke();
  // vats both sides, back to front
  const n0 = Math.floor(camZ / 5) + 1;
  for (let n = n0 + 22; n >= n0; n--) {
    const z = n * 5;
    if (z - camZ < 0.8) continue;
    if (n % 2 === 0) {
      // Riveted roof bents recede at the same rate as the tanks below them.
      const profile = [[-8.5, 3], [-8.5, -3.5], [-6, -5.9], [6, -5.9], [8.5, -3.5], [8.5, 3]];
      ctx.beginPath();
      for (const [worldX, worldY] of profile) {
        const [x, y] = P(worldX, worldY, z);
        ctx.lineTo(x, y);
      }
      const beamScale = f / (z - camZ);
      ctx.strokeStyle = '#422a3b'; ctx.lineWidth = beamScale * 0.36; ctx.stroke();
      ctx.strokeStyle = '#9b636b'; ctx.lineWidth = Math.max(1, beamScale * 0.045); ctx.stroke();
      const [lampX, lampY] = P(0, -5.83, z);
      ctx.fillStyle = '#ffe3be'; ctx.fillRect(lampX - beamScale, lampY, beamScale * 2, beamScale * 0.09);
    }
    for (const side of [-1, 1]) {
      const [x, yb, sc] = P(side * 6.5, camH, z);
      const [, yt] = P(side * 6.5, camH - 5.5, z);
      const r = 1.6 * sc, h = yb - yt;
      const fog = clamp((z - camZ) / 110);
      const c = RAINBOW[((n % 6) + 6) % 6];
      const lvl = 0.55 + 0.2 * Math.sin(n * 1.7 + t * 1.3);
      ctx.globalAlpha = 1 - fog * 0.85;
      // glow
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, yb - h * lvl * 0.5, 0, x, yb - h * lvl * 0.5, r * 3);
      g.addColorStop(0, rgba(c, 0.35)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g; ctx.fillRect(x - r * 3, yb - h - r * 3, r * 6, h + r * 6);
      ctx.globalCompositeOperation = 'source-over';
      tank(ctx, x, yt, r, h, lvl, c, t + n);
      lightPool(ctx, x, yb + r * 0.24, r * 1.48, r * 0.26, c, 0.38);
      ctx.globalAlpha = 1;
    }
  }
  // overhead rail with cages moving toward the camera, one step per beat
  const railY = -4.2;
  ctx.strokeStyle = 'rgba(255,120,140,0.35)'; ctx.lineWidth = 3;
  { const a = P(0, railY, camZ + 0.7), b = P(0, railY, camZ + 200); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  const sb = stepBeats(t, 5);
  for (let i = 0; i < 14; i++) {
    const z = camZ + 60 - ((i * 4.5 + sb * 4.5) % 63);
    if (z - camZ < 1) continue;
    const [x, y, sc] = P(0, railY + 1.2, z);
    const s = sc * 1.1;
    ctx.globalAlpha = 1 - clamp((z - camZ) / 70) * 0.8;
    ctx.strokeStyle = '#d9b8c8'; ctx.lineWidth = Math.max(1, s * 0.08);
    ctx.beginPath(); ctx.moveTo(x, y - s * 1.2); ctx.lineTo(x, y - s * 0.6); ctx.stroke();
    ctx.strokeRect(x - s * 0.6, y - s * 0.6, s * 1.2, s * 1.2);
    ctx.beginPath(); for (let j = 1; j < 4; j++) { ctx.moveTo(x - s * 0.6 + j * s * 0.3, y - s * 0.6); ctx.lineTo(x - s * 0.6 + j * s * 0.3, y + s * 0.6); } ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // siren sweep
  const a = t * 5;
  const sg = ctx.createRadialGradient(vx + Math.cos(a) * 800, vy - 200, 0, vx + Math.cos(a) * 800, vy - 200, 900);
  sg.addColorStop(0, 'rgba(255,0,40,0.22)'); sg.addColorStop(1, 'rgba(255,0,40,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  // continuity: the door light fading
  const fl = 1 - smooth(lt / 0.6);
  if (fl > 0) { ctx.fillStyle = `rgba(255,240,244,${fl})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// C1b/C1d. GATE — the souls walk in, one per beat. SOULS THROUGH stays at 000.
// =====================================================================
function counterBox(ctx: Ctx, x: number, y: number, label: string, value: string, color: string, size = 90, flash = 0) {
  font(ctx, size * 0.32, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
  ctx.fillText(label, x, y - size * 0.75);
  const cw = size * 0.78;
  for (let i = 0; i < value.length; i++) {
    const cx = x + i * (cw + 10);
    ctx.fillStyle = '#0a0408'; ctx.fillRect(cx, y - size * 0.62, cw, size * 1.02);
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.strokeRect(cx, y - size * 0.62, cw, size * 1.02);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(cx, y - size * 0.12, cw, 3);
    font(ctx, size, 700, FONT_MONO); ctx.textAlign = 'center'; ctx.fillStyle = flash > 0 ? mixHex(color, '#ffffff', flash) : color;
    ctx.fillText(value[i], cx + cw / 2, y + size * 0.3);
  }
}

function sGate(ctx: Ctx, t: number) {
  const second = t >= U.gate2;
  const t0 = second ? U.gate2 : U.gate;
  const lt = t - t0;
  const k = pulse('kick', t, 8, 0.5);
  const sb = stepBeats(t, 6);
  const bp = beatPulse(t, 9);
  const through = second ? 111.98 : 99.69;
  const tf = t >= through ? Math.exp(-(t - through) * 3) : 0;

  fillBg(ctx, '#1a0c18');
  ctx.save();
  const z = second ? lerp(1.35, 1.6, ease.inOutCubic(lt / 6.15)) : lerp(1.0, 1.08, lt / 6.15);
  const [sx, sy] = shake(t, 6 * k + 16 * tf);
  ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(z * (1 + 0.012 * k), z * (1 + 0.012 * k));
  ctx.translate(second ? -1010 : -W / 2, second ? -420 : -H / 2);

  // back wall grid + floor
  ctx.strokeStyle = 'rgba(255,90,120,0.08)'; ctx.lineWidth = 2;
  ctx.beginPath(); for (let x = -400; x < W + 400; x += 90) { ctx.moveTo(x, -400); ctx.lineTo(x, 820); } ctx.stroke();
  foundryWall(ctx);
  ctx.fillStyle = '#100610'; ctx.fillRect(-400, 820, W + 800, 600);
  // conveyor
  const gx = 1080; // gate mouth
  ctx.fillStyle = '#2a1a2e'; ctx.fillRect(-400, 800, gx + 400, 34);
  ctx.fillStyle = '#4a2a40';
  const roll = ((sb * 260) % 52 + 52) % 52;
  for (let x = -400 + roll; x < gx; x += 52) ctx.fillRect(x, 808, 26, 10);
  // souls stepping in, one slot per beat
  for (let j = -2; j < 10; j++) {
    const id = j - Math.floor(sb);
    const x = (id + sb) * 260 - 120;
    if (x > gx - 30 || x < -300) continue;
    soul(ctx, x, 738, 0.62, t * 9 + id, '#ffffff', true);
  }
  // the machine
  casing(ctx, gx - 60, 260, 640, 580, 34);
  casing(ctx, gx - 42, 282, 603, 240, 20);
  casing(ctx, gx + 215, 541, 345, 272, 16);
  dial(ctx, gx + 297, 639, 53, 0.38 + 0.32 * bp);
  for (let j = 0; j < 8; j++) {
    ctx.fillStyle = '#151825'; ctx.fillRect(gx + 380, 590 + j * 12, 145, 6);
    ctx.fillStyle = '#776972'; ctx.fillRect(gx + 380, 596 + j * 12, 145, 2);
  }
  for (let j = 0; j < 3; j++) {
    ctx.fillStyle = alloy(ctx, gx, 713 + j * 20, 0, 13);
    ctx.fillRect(gx + 252, 713 + j * 20, 265, 13);
  }
  ctx.fillStyle = '#5a3a5a';
  for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(gx - 20 + (i % 6) * 112, i < 6 ? 300 : 800, 7, 0, Math.PI * 2); ctx.fill(); }
  // mouth with chomping teeth (close on every beat)
  const mouthTop = 560, mouthBot = 834;
  ctx.fillStyle = '#000'; ctx.fillRect(gx - 40, mouthTop, 220, mouthBot - mouthTop);
  const glow = ctx.createLinearGradient(gx + 180, 0, gx - 40, 0);
  glow.addColorStop(0, `rgba(255,30,60,${0.7 + 0.3 * bp})`); glow.addColorStop(1, 'rgba(255,30,60,0)');
  ctx.fillStyle = glow; ctx.fillRect(gx - 40, mouthTop, 220, mouthBot - mouthTop);
  const bite = (mouthBot - mouthTop) * 0.5 * Math.exp(-beatAt(t).phase * 5);
  ctx.fillStyle = '#cfc6dd';
  for (let i = 0; i < 5; i++) {
    const tx = gx - 40 + i * 44;
    ctx.beginPath(); ctx.moveTo(tx, mouthTop); ctx.lineTo(tx + 44, mouthTop); ctx.lineTo(tx + 22, mouthTop + 30 + bite); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(tx, mouthBot); ctx.lineTo(tx + 44, mouthBot); ctx.lineTo(tx + 22, mouthBot - 30 - bite * 0.4); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#2a1a2e'; ctx.fillRect(gx - 60, mouthTop - 20, 260, 20);
  // output pipe pouring colour into a vial
  ctx.fillStyle = alloy(ctx, gx, 600, 0, 50); ctx.fillRect(gx + 580, 600, 180, 50);
  ctx.fillStyle = alloy(ctx, gx + 720, 600, 50, 0); ctx.fillRect(gx + 720, 600, 50, 90);
  const pourC = RAINBOW[((beatAt(t).i % 6) + 6) % 6];
  ctx.fillStyle = pourC; ctx.fillRect(gx + 733, 690, 24, 110);
  ctx.save(); ctx.translate(-0, 0);
  vial(ctx, gx + 745, 1040, pourC, 0.35 + 0.5 * ((lt / 6.15) % 1), Math.sin(t * 12) * 4);
  ctx.restore();
  // counters on the machine
  const inN = 47 + Math.max(0, beatAt(t).i - beatAt(U.gate).i);
  counterBox(ctx, gx - 10, 380, 'IN', String(inN).padStart(4, '0'), '#7fffd4', 70);
  counterBox(ctx, gx + 330, 380, 'SOULS THROUGH', '000', RED, 70, tf);
  // warning lamp
  ctx.fillStyle = `rgba(255,40,70,${0.3 + 0.7 * bp})`; ctx.beginPath(); ctx.arc(gx + 520, 470, 22, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (second) {
    const a = t * 6;
    const sg = ctx.createRadialGradient(W / 2 + Math.cos(a) * 900, 0, 0, W / 2 + Math.cos(a) * 900, 0, 1000);
    sg.addColorStop(0, 'rgba(255,0,40,0.3)'); sg.addColorStop(1, 'rgba(255,0,40,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  }
  if (tf > 0.3) { ctx.fillStyle = `rgba(255,30,60,${(tf - 0.3) * 0.5})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// C1c. POSTERS — the cheerful posters flip to their backs, one every two beats.
// =====================================================================
const DARK = [
  { title: 'NO ONE LEAVES', icon: 'eye' }, { title: 'SMILE.', icon: 'smile' }, { title: 'FLY IN', icon: 'wing' },
  { title: 'QUOTA: MET', icon: 'rainbow' }, { title: 'FEED THE FACTORY', icon: 'cloud' }, { title: 'TOO LATE', icon: 'eye' },
];

function sPosters(ctx: Ctx, t: number) {
  const rage = smooth(invLerp(U.posters, U.gate2, t));
  fillBg(ctx, mixHex('#f7c6d9', '#3a0614', 0.3 + 0.7 * rage));
  ctx.strokeStyle = mixHex('#eaa5c2', '#5a1024', rage); ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = -H; x < W + H; x += 90) { ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); }
  ctx.stroke();
  const b0 = beatAt(U.posters + 0.01).i;
  const k = pulse('kick', t, 9, 0.5);
  const hor = t >= 105.12 ? Math.exp(-(t - 105.12) * 5) : 0;
  const [sx, sy] = shake(t, 4 * k + 22 * hor);
  const pw = 470, ph = 300, gx = 50, gy = 36;
  const x0 = (W - (3 * pw + 2 * gx)) / 2, y0 = 340;
  const order = [4, 0, 2, 5, 1, 3];
  POSTERS.forEach((p, i) => {
    const at = A.beats[b0 + 1 + order.indexOf(i) * 2];
    const fp = clamp((t - at) / 0.3);
    const back = fp >= 0.5;
    const sxs = Math.abs(Math.cos(Math.PI * fp));
    const cx = x0 + (i % 3) * (pw + gx) + pw / 2 + sx, cy = y0 + Math.floor(i / 3) * (ph + gy) + ph / 2 + sy;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate((hash2(i, 9) - 0.5) * (back ? 0.2 : 0.08)); ctx.scale(Math.max(0.02, sxs) * (1 + 0.02 * k), 1 + 0.02 * k);
    ctx.fillStyle = 'rgba(20,0,10,0.35)'; ctx.fillRect(-pw / 2 + 12, -ph / 2 + 14, pw, ph);
    ctx.fillStyle = back ? '#1a0a12' : '#fffaf2'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    ctx.fillStyle = back ? '#2a0a18' : p.bg; ctx.fillRect(-pw / 2 + 16, -ph / 2 + 16, pw - 32, ph - 32);
    const d = DARK[i];
    ctx.strokeStyle = back ? '#813b49' : 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    ctx.strokeRect(-pw / 2 + 25, -ph / 2 + 25, pw - 50, ph - 50);
    ctx.save(); ctx.translate(0,-29);
    radialTicks(ctx, 98, 60, back ? '#833345' : 'rgba(255,255,255,0.56)'); ctx.restore();
    icon(ctx, back ? d.icon : p.icon, 0, -30, 80, back ? RED : '#ffffff', t);
    font(ctx, 48, 700, FONT_DISPLAY, 'condensed'); ctx.fillStyle = back ? RED : '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(back ? d.title : p.title, 0, ph / 2 - 56);
    if (back) { // torn corner
      ctx.fillStyle = mixHex('#f7c6d9', '#3a0614', 0.3 + 0.7 * rage);
      ctx.beginPath(); ctx.moveTo(pw / 2, -ph / 2); ctx.lineTo(pw / 2 - 70, -ph / 2); ctx.lineTo(pw / 2 - 30, -ph / 2 + 25); ctx.lineTo(pw / 2, -ph / 2 + 80); ctx.fill();
    }
    ctx.restore();
  });
  if (hor > 0.2) { ctx.fillStyle = `rgba(255,20,50,${(hor - 0.2) * 0.6})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// D2a. TUNNEL / PISTONS — drop 2 opens: rush down a spectral tunnel, cut to pistons every 2 bars.
// =====================================================================
const FEATHERS = Array.from({ length: 40 }, (_, i) => ({ a: hash2(i, 1) * Math.PI * 2, r: 0.3 + hash2(i, 2) * 0.7, z: hash2(i, 3), sp: hash2(i, 4) }));

function tunnel(ctx: Ctx, t: number, palette = RAINBOW) {
  fillBg(ctx, '#05030a');
  const k = pulse('kick', t, 7, 0.5);
  const cx = W / 2 + Math.sin(t * 0.7) * 120, cy = H / 2 + Math.cos(t * 0.53) * 70;
  const travel = t * 9 + stepBeats(t, 6) * 2;
  const N = 34;
  for (let i = N - 1; i >= 0; i--) {
    const zi = i + 1 - (travel % 1);
    const id = i + Math.floor(travel);
    const r = 2600 / zi;
    if (r < 8) continue;
    const sides = 8;
    const rot = id * 0.12 + t * 0.4;
    ctx.strokeStyle = rgba(palette[((id % 6) + 6) % 6], clamp(1.2 - zi / N) * (0.7 + 0.3 * k));
    ctx.lineWidth = Math.max(1.5, 46 / zi);
    ctx.beginPath();
    for (let s = 0; s <= sides; s++) {
      const a = rot + (s / sides) * Math.PI * 2;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      s === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    // The octagons are recessed into a machined barrel. Connect each ring
    // to the matching corners of its neighbour in perspective.
    const farR = 2600 / (zi + 1);
    ctx.strokeStyle = rgba(palette[((id % 6) + 6) % 6], 0.32 * clamp(1.2 - zi / N));
    ctx.lineWidth = Math.max(1, 10 / zi);
    ctx.beginPath();
    for (let s = 0; s < sides; s++) {
      const a = rot + s * Math.PI / 4;
      ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.lineTo(cx + Math.cos(a + 0.12) * farR, cy + Math.sin(a + 0.12) * farR);
    }
    ctx.stroke();
  }
  // feathers rushing past
  for (const f of FEATHERS) {
    const z = 1 - ((f.z + t * (0.35 + 0.3 * f.sp)) % 1);
    const r = (f.r * 400) / Math.max(0.05, z);
    const x = cx + Math.cos(f.a + t * 0.3) * r, y = cy + Math.sin(f.a + t * 0.3) * r;
    if (x < -100 || x > W + 100 || y < -100 || y > H + 100) continue;
    ctx.globalAlpha = clamp((1 - z) * 1.5);
    wing(ctx, x, y, 0.12 / Math.max(0.15, z), 1, '#ffffff');
    ctx.globalAlpha = 1;
  }
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 260);
  g.addColorStop(0, `rgba(255,255,255,${0.5 + 0.4 * k})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(cx - 260, cy - 260, 520, 520); ctx.globalCompositeOperation = 'source-over';
}

function pistons(ctx: Ctx, t: number) {
  fillBg(ctx, '#120a1a');
  const b = beatAt(t);
  const k = pulse('kick', t, 9, 0.5);
  const [sx, sy] = shake(t, 10 * k);
  ctx.save(); ctx.translate(sx, sy);
  ctx.save(); ctx.globalAlpha = 0.46; foundryWall(ctx); ctx.restore();
  casing(ctx, 60, 25, W - 120, 96, 18);
  casing(ctx, 60, 895, W - 120, 116, 18);
  hazard(ctx, 0, 930, W, 60, t * 120);
  const n = 5, pw = 230, gap = 90, x0 = (W - (n * pw + (n - 1) * gap)) / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (pw + gap);
    const fire = (b.i % n) === i || (b.i % n) === (n - 1 - i);
    const ext = fire ? Math.exp(-b.phase * 5) : 0.08;
    casing(ctx, x, 60, pw, 300, 21);
    dial(ctx, x + pw / 2, 170, 65, 0.21 + ext * 0.65);
    for (let fin = 0; fin < 4; fin++) {
      ctx.fillStyle = '#191823'; ctx.fillRect(x + 28, 254 + fin * 11, pw - 56, 6);
    }
    ctx.fillStyle = '#ffd23a'; ctx.fillRect(x + 20, 310, pw - 40, 16);
    const rodLen = 140 + ext * 420;
    ctx.fillStyle = alloy(ctx, x + pw / 2 - 28, 360, 56, 0); ctx.fillRect(x + pw / 2 - 28, 360, 56, rodLen);
    casing(ctx, x + pw / 2 - 42, 348, 84, 37, 6);
    ctx.fillStyle = RAINBOW[i + 1 > 5 ? 0 : i + 1];
    ctx.fillRect(x - 10, 360 + rodLen, pw + 20, 60);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 10, 360 + rodLen + 44, pw + 20, 16);
    if (fire && b.phase < 0.25) {
      ctx.fillStyle = `rgba(255,255,255,${(0.25 - b.phase) * 3})`;
      for (let s = 0; s < 6; s++) { const a = Math.PI * (0.1 + s * 0.16); ctx.fillRect(x + pw / 2 + Math.cos(a) * 180 - 6, 900 - Math.sin(a) * 60, 12, 12); }
    }
  }
  ctx.restore();
  font(ctx, 24, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.fillStyle = '#cbb8ff';
  ctx.fillText('PRESS LINE — COMPRESSION', 80, H - 30);
}

function sTunnel(ctx: Ctx, t: number) {
  const i = Math.floor((t - U.tunnel) / (A.period * 8));
  if (i % 2 === 0) tunnel(ctx, t); else pistons(ctx, t);
  const wf = Math.exp(-(t - U.tunnel) * 4);
  if (wf > 0.02) { ctx.fillStyle = `rgba(255,255,255,${wf})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// D2b. SEQ — an 8-step sequencer of little machines; the playhead fires one per beat.
// =====================================================================
function cell(ctx: Ctx, kind: number, x: number, y: number, w: number, h: number, t: number, hit: number) {
  const cx = x + w / 2, cy = y + h / 2;
  const c = RAINBOW[kind % 6];
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = mixHex('#140c20', c, 0.12 + 0.35 * hit); ctx.fillRect(x, y, w, h);
  lightPool(ctx, cx, cy - h * 0.27, w * 0.7, h * 0.75, c, 0.16 + hit * 0.15);
  ctx.strokeStyle = 'rgba(238,220,206,0.32)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 11, y + 11, w - 22, h - 22);
  ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  switch (kind) {
    case 0: gear(ctx, cx, cy, 110, 12, t * 0.6 + hit * 0.5, { stroke: '#fff', lw: 5 }); break;
    case 1: { const e = hit; ctx.fillRect(cx - 18, y + 20, 36, 60 + e * 120); ctx.fillStyle = c; ctx.fillRect(cx - 80, y + 80 + e * 120, 160, 40); break; }
    case 2: vial(ctx, cx, cy + 110, c, 0.2 + 0.7 * ((t * 0.5) % 1), Math.sin(t * 9) * 5 * (1 + hit * 3)); break;
    case 3: { ctx.beginPath(); ctx.arc(cx, cy + 40, 110, Math.PI, 0); ctx.stroke(); const a = Math.PI + (0.2 + 0.7 * hit + 0.05 * Math.sin(t * 7)) * Math.PI; ctx.strokeStyle = RED; ctx.beginPath(); ctx.moveTo(cx, cy + 40); ctx.lineTo(cx + Math.cos(a) * 100, cy + 40 + Math.sin(a) * 100); ctx.stroke(); break; }
    case 4: RAINBOW.forEach((cc, i) => { ctx.fillStyle = cc; ctx.fillRect(cx - 90 + i * 30, y - 20 + ((t * 300 + i * 40) % 80), 30, h * (0.6 + 0.4 * hit)); }); break;
    case 5: { const s = 1 + 0.4 * hit; ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.2); ctx.scale(s, s); ctx.strokeStyle = c; ctx.lineWidth = 8; ctx.strokeRect(-100, -50, 200, 100); font(ctx, 70, 700, FONT_DISPLAY, 'condensed'); ctx.fillStyle = c; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('PASS', 0, 4); ctx.restore(); break; }
    case 6: { const n = Math.floor(t * 7.3) % 10000; font(ctx, 80, 700, FONT_MONO); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = hit > 0.3 ? c : '#fff'; ctx.fillText(String(n).padStart(4, '0'), cx, cy); break; }
    case 7: { wing(ctx, cx + 10, cy + 10, 1.0 - 0.5 * hit, 1 - 0.6 * hit, '#ffffff'); ctx.fillStyle = '#3a3346'; ctx.fillRect(x, y, w, 40 + hit * (h * 0.45)); ctx.fillRect(x, y + h - 40 - hit * (h * 0.45), w, 40 + hit * (h * 0.45)); break; }
  }
  ctx.restore();
  ctx.strokeStyle = hit > 0.05 ? `rgba(255,255,255,${0.4 + 0.6 * hit})` : 'rgba(255,255,255,0.2)'; ctx.lineWidth = 4 + 6 * hit;
  ctx.strokeRect(x, y, w, h);
}

function sSeq(ctx: Ctx, t: number) {
  fillBg(ctx, '#07050c');
  const roll = t > 135.3;
  const b = beatAt(t);
  let step: number, phase: number;
  if (roll) { const hb = (t - 135.3) / (A.period / 2); step = Math.floor(hb); phase = hb - step; }
  else { step = b.i; phase = b.phase; }
  const cols = 4, rows = 2, cw = 400, ch = 360, g = 30;
  const x0 = (W - (cols * cw + (cols - 1) * g)) / 2, y0 = 220;
  for (let i = 0; i < 8; i++) {
    const active = ((step % 8) + 8) % 8 === i;
    const hit = active ? Math.exp(-phase * 3) : 0;
    cell(ctx, i, x0 + (i % cols) * (cw + g), y0 + Math.floor(i / cols) * (ch + g), cw, ch, t, hit);
  }
  // step lights
  for (let i = 0; i < 16; i++) {
    const on = ((step % 16) + 16) % 16 === i;
    ctx.fillStyle = on ? RAINBOW[i % 6] : 'rgba(255,255,255,0.12)';
    ctx.fillRect(x0 + i * ((cols * cw + (cols - 1) * g) / 16), 120, (cols * cw + (cols - 1) * g) / 16 - 10, 30);
  }
  font(ctx, 24, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.fillStyle = '#9a93c0';
  ctx.fillText(`CYCLE ${String(Math.floor(step / 8) + 1).padStart(3, '0')}  ·  156.1 BPM`, x0, 90);
}

// =====================================================================
// D2c. VORTEX — the vat from above: colour swirls down the drain, feathers with it.
// =====================================================================
function sVortex(ctx: Ctx, t: number) {
  const lt = t - U.vortex;
  const flip = t >= 143.10 ? -1 : 1;
  const k = pulse('kick', t, 7, 0.5);
  fillBg(ctx, '#0a0610');
  const z = lerp(0.9, 1.35, ease.inOutCubic(lt / 12.3)) * (1 + 0.03 * k);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(lt * 0.08 * flip); ctx.scale(z, z);
  const R = 480;
  // rim
  ctx.fillStyle = alloy(ctx, -R, -R, R * 2, R * 2); ctx.beginPath(); ctx.arc(0, 0, R + 50, 0, Math.PI * 2); ctx.fill();
  radialTicks(ctx, R + 16, 150, '#dfc7a8');
  ctx.strokeStyle = `rgba(255,80,120,${0.4 + 0.6 * k})`; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, R + 50, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; ctx.fillStyle = '#5a5268'; ctx.beginPath(); ctx.arc(Math.cos(a) * (R + 26), Math.sin(a) * (R + 26), 7, 0, Math.PI * 2); ctx.fill(); }
  // liquid
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
  const pal = flip > 0 ? RAINBOW : RAINBOW_DEEP;
  const rot = t * (2.2 + lt * 0.12) * flip;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = pal[i % 6];
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let r = 0; r <= R + 20; r += 15) { const a = rot + (i / 12) * Math.PI * 2 + r * 0.007 * flip; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    for (let r = R + 20; r >= 0; r -= 15) { const a = rot + ((i + 1) / 12) * Math.PI * 2 + r * 0.007 * flip; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    for (const offset of [0.08, 0.15, 0.82]) {
      ctx.strokeStyle = offset < 0.2 ? 'rgba(255,247,224,0.36)' : 'rgba(41,22,57,0.23)';
      ctx.lineWidth = offset === 0.08 ? 3 : 1.5;
      ctx.beginPath();
      for (let r = 15; r <= R + 15; r += 9) {
        const a = rot + (i + offset) * Math.PI / 6 + r * 0.007 * flip;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.stroke();
    }
  }
  const dg = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  dg.addColorStop(0, 'rgba(0,0,0,1)'); dg.addColorStop(0.18, 'rgba(0,0,0,0.85)'); dg.addColorStop(0.5, 'rgba(0,0,0,0)'); dg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = dg; ctx.fillRect(-R, -R, R * 2, R * 2);
  // feathers spiralling in
  for (let i = 0; i < 30; i++) {
    const p = ((hash2(i, 1) + t * (0.12 + 0.08 * hash2(i, 2))) % 1);
    const r = R * (1 - p);
    const a = hash2(i, 3) * 6.28 + p * 9 * flip + rot * 0.3;
    ctx.globalAlpha = clamp(1 - p * 1.1);
    ctx.save(); ctx.translate(Math.cos(a) * r, Math.sin(a) * r); ctx.rotate(a + 1.6);
    wing(ctx, 0, 0, 0.35 * (1 - p * 0.7), 1, '#ffffff');
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.restore();
  font(ctx, 24, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,200,220,0.7)';
  ctx.fillText('VAT 01 — FINAL BLEND  (VIEW FROM CATWALK)', 80, H - 60);
}

// =====================================================================
// D2d. OVERLOAD — four feeds at once, then strobing full-frame cuts on the kick roll.
// =====================================================================
function sOverload(ctx: Ctx, t: number) {
  const feeds = [sLine, tunnel, sVortex, sReadout] as ((c: Ctx, t: number) => void)[];
  const roll = t >= 155.39;
  if (!roll) {
    const lk = A.onsets.kick.filter((o) => o[0] <= t && o[1] > 0.5).length;
    for (let q = 0; q < 4; q++) {
      const x = (q % 2) * W / 2, y = Math.floor(q / 2) * H / 2;
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, W / 2, H / 2); ctx.clip();
      ctx.translate(x, y); ctx.scale(0.5, 0.5);
      feeds[q](ctx, t);
      ctx.restore();
      if (lk % 4 === q && pulse('kick', t, 10, 0.5) > 0.3) {
        ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#fff'; ctx.fillRect(x, y, W / 2, H / 2); ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.fillStyle = '#000'; ctx.fillRect(W / 2 - 4, 0, 8, H); ctx.fillRect(0, H / 2 - 4, W, 8);
  } else {
    const ks = A.onsets.kick.filter((o) => o[0] <= t && o[0] >= 155.39 && o[1] > 0.4).length;
    ctx.save();
    const z = 1.1 + 0.1 * (ks % 3);
    ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.rotate(((ks % 5) - 2) * 0.04); ctx.translate(-W / 2, -H / 2);
    feeds[ks % 4](ctx, t);
    ctx.restore();
    ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = rgba(RAINBOW_DEEP[ks % 6], 0.5); ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  }
  // warning HUD
  const blink = Math.floor(t * 4) % 2 === 0;
  hazard(ctx, 0, 0, W, 56, t * 400); hazard(ctx, 0, H - 56, W, 56, -t * 400);
  if (blink) {
    font(ctx, 140, 700, FONT_DISPLAY, 'condensed'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 14; ctx.strokeStyle = '#000'; ctx.strokeText('OVERLOAD', W / 2, H / 2);
    ctx.fillStyle = RED; ctx.fillText('OVERLOAD', W / 2, H / 2);
  }
  const wo = ease.inExpo(invLerp(160.9, U.alone, t));
  if (wo > 0) { ctx.fillStyle = `rgba(255,255,255,${wo})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// C2a. ALONE — the breakdown: one soul in a spotlight, then it walks to the gate.
// =====================================================================
const DUST = Array.from({ length: 60 }, (_, i) => ({ x: hash2(i, 1), y: hash2(i, 2), s: hash2(i, 3) }));

function sAlone(ctx: Ctx, t: number) {
  const lt = t - U.alone;
  fillBg(ctx, '#06040c');
  const z = lerp(1.0, 1.25, ease.inOutCubic(lt / 12.3));
  ctx.save();
  ctx.translate(W / 2, 640); ctx.scale(z, z); ctx.translate(-W / 2, -640);
  ctx.save(); ctx.globalAlpha = 0.23; foundryWall(ctx); ctx.restore();
  // floor
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 760); ctx.lineTo(W, 760); ctx.stroke();
  // the gate fades in with line 17
  const ga = smooth(invLerp(167.2, 169.5, t));
  const slam = t >= 173.51 ? Math.exp(-(t - 173.51) * 6) : 0;
  if (ga > 0) {
    ctx.globalAlpha = ga;
    ctx.fillStyle = '#140a14'; ctx.fillRect(1240, 120, 520, 640);
    casing(ctx, 1240, 120, 520, 640, 28);
    ctx.fillStyle = '#181322'; ctx.fillRect(1270, 156, 460, 604);
    for (const offset of [0, 12, 26]) {
      ctx.strokeStyle = '#6d535d'; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(1300 + offset, 755); ctx.lineTo(1300 + offset, 286 + offset);
      ctx.lineTo(1380 + offset, 206 + offset); ctx.lineTo(1620 - offset, 206 + offset);
      ctx.lineTo(1700 - offset, 286 + offset); ctx.lineTo(1700 - offset, 755); ctx.stroke();
    }
    ctx.strokeStyle = '#2a1a2e'; ctx.lineWidth = 6; ctx.strokeRect(1240, 120, 520, 640);
    const open = 1 - ease.inExpo(invLerp(173.3, 173.51, t));
    ctx.fillStyle = `rgba(255,40,70,${0.5 + 0.5 * slam})`;
    ctx.fillRect(1500 - 6 - 60 * open, 300, 12 + 120 * open, 460);
    ctx.globalAlpha = 1;
  }
  // spotlight follows the soul
  const walk = ease.inOutQuad(invLerp(167.74, 173.3, t));
  const px = lerp(620, 1380, walk);
  const sp = ctx.createLinearGradient(px, 0, px, 780);
  sp.addColorStop(0, 'rgba(255,255,255,0.0)'); sp.addColorStop(1, 'rgba(230,220,255,0.22)');
  ctx.fillStyle = sp;
  ctx.beginPath(); ctx.moveTo(px - 60, -100); ctx.lineTo(px + 60, -100); ctx.lineTo(px + 260, 780); ctx.lineTo(px - 260, 780); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip();
  lightPool(ctx, px - 24, 515, 220, 440, '#e3ccdf', 0.18); ctx.restore();
  lightPool(ctx, px, 766, 346, 48, '#dacdec', 0.52);
  lightPool(ctx, px + 22, 757, 120, 15, '#141021', 0.85);
  for (const d of DUST) {
    const y = ((d.y + lt * 0.02 * (0.5 + d.s)) % 1) * 860 - 80;
    const x = px + (d.x - 0.5) * (120 + (y + 100) * 0.45);
    ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.35 * d.s})`; ctx.beginPath(); ctx.arc(x, y, 1 + 2 * d.s, 0, Math.PI * 2); ctx.fill();
  }
  // faint rainbow on the soul's wings: the last colour it has
  const phase = walk > 0 && walk < 1 ? t * 5 : 0.6;
  const hide = t >= 173.4 ? 0 : 1;
  if (hide) soul(ctx, px, 690, 0.75, phase, '#ffffff', true);
  ctx.restore();
  if (slam > 0.4) { ctx.fillStyle = `rgba(255,30,60,${(slam - 0.4) * 0.6})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// C2b. KALEIDO — everything comes back: a kaleidoscope of the factory's parts.
// =====================================================================
let wedgeCanvas: HTMLCanvasElement | null = null;

function sKaleido(ctx: Ctx, t: number) {
  const lt = t - U.kaleido;
  const k = pulse('kick', t, 7, 0.5);
  const S = 1100;
  if (!wedgeCanvas) { wedgeCanvas = document.createElement('canvas'); wedgeCanvas.width = S; wedgeCanvas.height = S; }
  const g = wedgeCanvas.getContext('2d')!;
  // source image
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#0d0614'; g.fillRect(0, 0, S, S);
  const shift = Math.floor(stepBeats(t, 6));
  g.save(); g.translate(S / 2, S / 2); g.rotate(t * 0.3);
  for (let i = 0; i < 10; i++) {
    const y = -S + i * 220 + ((t * 160) % 220);
    const c = RAINBOW[(i + shift) % 6];
    const facet = g.createLinearGradient(0, y, 0, y + 90);
    facet.addColorStop(0, mixHex(c, '#fff3dc', 0.52)); facet.addColorStop(0.09, c);
    facet.addColorStop(0.66, c); facet.addColorStop(1, mixHex(c, '#251331', 0.55));
    g.fillStyle = facet; g.fillRect(-S, y, S * 2, 90);
    g.fillStyle = '#b5a59e'; g.fillRect(-S, y + 100, S * 2, 3);
  }
  g.restore();
  gear(g as Ctx, S * 0.3 + Math.sin(t) * 80, S * 0.35, 120, 12, t * 1.5, { fill: '#ffffff' });
  gear(g as Ctx, S * 0.7, S * 0.62 + Math.cos(t * 0.8) * 60, 90, 9, -t * 2, { fill: '#2a1a2e' });
  wing(g as Ctx, S * 0.55 + Math.sin(t * 1.3) * 120, S * 0.2, 1.4, 1, '#ffffff');
  for (let i = 0; i < 8; i++) sparkle(g as Ctx, hash2(i, 1) * S, ((hash2(i, 2) * S + t * 200) % S), 30, '#ffffff');

  fillBg(ctx, '#0d0614');
  const n = 12, ang = (Math.PI * 2) / n;
  const z = 1 + 0.08 * k;
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.rotate(-lt * 0.15);
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.rotate(i * ang);
    if (i % 2) ctx.scale(1, -1);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 1300, -ang / 2 - 0.004, ang / 2 + 0.004); ctx.closePath(); ctx.clip();
    ctx.drawImage(wedgeCanvas, -60, -S / 2, S * 1.2, S);
    ctx.restore();
  }
  // turbine at the centre
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, 170, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.rotate(-t * 5);
  for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.fillStyle = RAINBOW[i % 6]; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(80, -30, 150, -24); ctx.lineTo(146, 14); ctx.quadraticCurveTo(70, 8, 0, 0); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 170, 0, Math.PI * 2); ctx.stroke();
  radialTicks(ctx, 167, 90, '#e1c9a8');
  ctx.fillStyle = alloy(ctx, -26, -26, 52, 52); ctx.beginPath(); ctx.arc(0, 0, 27, 0, 2 * Math.PI); ctx.fill();
  ctx.restore();
  const wf = Math.exp(-lt * 5);
  if (wf > 0.02) { ctx.fillStyle = `rgba(255,255,255,${wf})`; ctx.fillRect(0, 0, W, H); }
  // "through" at 185.83: the frame snaps to red
  if (t >= 185.83) { ctx.fillStyle = `rgba(255,20,50,${0.5 * Math.exp(-(t - 185.83) * 4)})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// O1. OUTSKY — the sky as everyone sees it; tilt up from the factory to the rainbow.
// =====================================================================
const OCLOUDS = Array.from({ length: 18 }, (_, i) => ({ x: hash2(i, 41) * 2400 - 250, y: hash2(i, 42) * 1500 - 100, w: 240 + hash2(i, 43) * 360, d: 0.4 + 0.6 * hash2(i, 44), seed: 200 + i }));

function sOutSky(ctx: Ctx, t: number) {
  const lt = t - U.outsky;
  const k = pulse('kick', t, 7, 0.5);
  const camY = (1 - ease.inOutCubic(invLerp(U.outsky + 1.5, U.montage - 1.5, t))) * 700;
  const ds = 0.35; // the colour is a little thinner now
  ctx.fillStyle = vGradient(ctx, [[0, desat('#ffb3d1', ds)], [0.55, desat('#d9c4ff', ds)], [1, desat('#bff0ff', ds)]]);
  ctx.fillRect(0, 0, W, H);
  lightPool(ctx, 460, 325 - camY * 0.12, 800, 590, '#fff0cc', 0.68);
  // Engraved sun and far cloudbanks sit on a slower parallax plane.
  ctx.save(); ctx.translate(460, 325 - camY * 0.12);
  ctx.fillStyle = '#fff1d5'; ctx.beginPath(); ctx.arc(0, 0, 84, 0, 2 * Math.PI); ctx.fill();
  radialTicks(ctx, 103, 75, 'rgba(255,249,226,0.85)'); ctx.restore();
  for (let i = 0; i < 12; i++) {
    const x = i * 210 - 70 - lt * 2.3;
    const y = 905 - camY * 0.22 + 65 * Math.sin(i * 0.8);
    cloud(ctx, x, y, 345 + 60 * hash2(i, 3), 302 + i, '#eee3ec', '#dbd2e1');
  }
  for (const c of OCLOUDS) {
    const x = ((c.x - lt * 20 * c.d) % 2600 + 2600) % 2600 - 300;
    cloud(ctx, x, c.y - camY * c.d, c.w * (0.6 + c.d * 0.5), c.seed, '#ffffff', '#ddd2ee');
  }
  const cx = 1000, cy = 1250 - camY;
  RAINBOW.forEach((c, i) => {
    ctx.strokeStyle = desat(c, ds * 0.6);
    ctx.globalAlpha = 0.85 + 0.15 * k;
    ctx.lineWidth = 23;
    ctx.beginPath(); ctx.arc(cx, cy, 820 - i * 22, 0, -Math.PI, true); ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(1760, 1235 - camY); ctx.scale(1.5, 1.5); ctx.translate(-1760, -1235);
  drawFactory(ctx, 0, 0, t, 0.25);
  ctx.restore();
  for (const [ht, hs] of A.onsets.hat) {
    if (ht > t || t - ht > 0.5 || hs < 0.4) continue;
    const a = -Math.PI * (0.15 + hash2(Math.round(ht * 100), 3) * 0.7);
    const f = 1 - (t - ht) / 0.5;
    sparkle(ctx, cx + Math.cos(a) * 765, cy + Math.sin(a) * 765, 46 * f, `rgba(255,255,255,${f})`);
  }
  font(ctx, 22, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.fillStyle = rgba('#3a2a5a', 0.8 * smooth(invLerp(194, 195, t)));
  ctx.fillText(typed('FIG. 1 — A RAINBOW, AS SEEN FROM BELOW', invLerp(194, 196, t)), 120, 980);
  const wf = Math.exp(-lt * 4);
  if (wf > 0.02) { ctx.fillStyle = `rgba(255,255,255,${wf})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// O2. MONTAGE — the manual rewinds: one page (plate) per beat, slowing as the drums leave.
// =====================================================================
const PLATES: [string, (c: Ctx, t: number) => void, number][] = [
  ['THE PRISM', sOpen, 2.4], ['A RAINBOW', sSky, 8.4], ['ITS SOURCE', sSky, 14.6], ['PROCESS DIAGRAM', sBlueprint, 18.0],
  ['THE FACILITY', sTitle, 23.0], ['BOTTLING', sVerse, 29.0], ['WHAT YOU WERE TOLD', sVerse, 31.6], ["IT'S EASY", sVerse, 35.2],
  ['THE PEGASUS DEVICE', sVerse, 37.6], ['SWITCH ON', sDrop, 40.0], ['CHROMATIZATION', sLine, 46.0], ['OUTPUT', sReadout, 52.0],
  ['NIGHT SHIFT', sNight, 58.4], ['STRATA', sDelve, 66.4], ['MYTH', sMyth, 69.7], ['THE CITY', sCity, 71.5],
  ['DECOR', sDecor, 75.0], ['RESPONSIBILITY', sScale, 78.9], ['STABILITY', sDash, 82.2], ['TASK LIST', sAsk, 85.3],
  ['THE DOOR', sDoor, 86.6], ['THE HALL', sHall, 90.5], ['INTAKE', sGate, 97.5], ['NOTICES', sPosters, 104.0],
  ['PRESS LINE', sTunnel, 117.0], ['SEQUENCE', sSeq, 128.0], ['FINAL BLEND', sVortex, 141.0], ['ONE SOUL', sAlone, 170.0],
];

function sMontage(ctx: Ctx, t: number) {
  const fade = t >= 209.21;
  // one page per beat until the drums fade, then one per bar
  let idx: number, local: number, dur: number;
  if (!fade) { const b = (t - U.montage) / A.period; idx = Math.floor(b); local = (b - idx) * A.period; dur = A.period; }
  else { const b0 = Math.floor((209.21 - U.montage) / A.period); const bb = (t - 209.21) / (A.period * 4); idx = b0 + Math.floor(bb); local = (bb % 1) * A.period * 4; dur = A.period * 4; }
  const [name, draw, ft] = PLATES[((idx % PLATES.length) + PLATES.length) % PLATES.length];
  paper(ctx, '#e9dccd', 'rgba(42,26,46,0.07)');
  const pw = 1360, ph = 765, px = (W - pw) / 2, py = 120;
  const slide = (1 - ease.outCubic(local / Math.min(0.12, dur * 0.4))) * 80;
  ctx.save();
  ctx.translate(slide, 0); ctx.rotate((hash2(idx, 5) - 0.5) * 0.03);
  ctx.fillStyle = 'rgba(42,26,46,0.25)'; ctx.fillRect(px + 14, py + 16, pw + 40, ph + 120);
  ctx.fillStyle = '#fffaf2'; ctx.fillRect(px - 20, py - 20, pw + 40, ph + 120);
  ctx.save();
  ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
  ctx.translate(px, py); ctx.scale(pw / W, ph / H);
  draw(ctx, ft);
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(px, py, pw, ph);
  font(ctx, 34, 700, FONT_DISPLAY, 'condensed'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK;
  ctx.fillText(`FIG. ${((idx % PLATES.length) + PLATES.length) % PLATES.length + 1} — ${name}`, px, py + ph + 52);
  font(ctx, 22, 400, FONT_MONO); ctx.textAlign = 'right'; ctx.fillStyle = rgba(INK, 0.6);
  ctx.fillText(`T+${ft.toFixed(1)}s`, px + pw, py + ph + 52);
  ctx.restore();
  // drums leaving: the pages go grey
  const grey = smooth(invLerp(209.21, U.counter, t));
  if (grey > 0) { ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = `rgba(128,128,128,${grey})`; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
  const dim = smooth(invLerp(211.6, U.counter, t));
  if (dim > 0) { ctx.fillStyle = `rgba(0,0,0,${dim})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// O3. COUNTER — three hits, three zeros.
// =====================================================================
function sCounter(ctx: Ctx, t: number) {
  fillBg(ctx, '#050306');
  const hits = [212.30, 214.45, 214.92, 215.45];
  const last = hits.filter((h) => h <= t);
  const h0 = last.length ? last[last.length - 1] : hits[0];
  const imp = Math.exp(-(t - h0) * 6);
  const [sx, sy] = shake(t, 22 * imp);
  ctx.save(); ctx.translate(sx, sy);
  font(ctx, 46, 400, FONT_MONO); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = `rgba(255,60,90,${clamp((t - 212.30) / 0.05)})`;
  ctx.fillText('SOULS THROUGH', W / 2, 330);
  const size = 300, cw = size * 0.78, gap = 30;
  const x0 = W / 2 - (3 * cw + 2 * gap) / 2;
  casing(ctx, x0 - 54, 363, W - 2 * x0 + 108, 418, 22);
  for (let i = 0; i < 3; i++) {
    const at = hits[i + 1];
    const x = x0 + i * (cw + gap);
    ctx.fillStyle = '#130e18'; ctx.fillRect(x, 420, cw, size * 1.05);
    ctx.strokeStyle = 'rgba(255,60,90,0.35)'; ctx.lineWidth = 4; ctx.strokeRect(x, 420, cw, size * 1.05);
    if (t < at) continue;
    const l = t - at;
    const sc = lerp(1.6, 1, ease.outExpo(l / 0.15));
    ctx.save(); ctx.translate(x + cw / 2, 420 + size * 0.55); ctx.scale(sc, sc);
    font(ctx, size, 700, FONT_MONO); ctx.fillStyle = RED; ctx.fillText('0', 0, 10);
    ctx.restore();
  }
  ctx.restore();
  if (imp > 0.5) { ctx.fillStyle = `rgba(255,255,255,${(imp - 0.5) * 0.5})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// O4. BOOKEND — the opening, reversed: the spectrum goes back into the prism; what comes out is red.
// =====================================================================
function sBookend(ctx: Ctx, t: number) {
  fillBg(ctx, '#07060c');
  const lt = t - U.bookend;
  const k = pulse('kick', t, 4, 0.3);
  const px = 900, py = 540;
  const out = 1 - smooth(invLerp(224.0, 226.6, t));
  const all = 1 - smooth(invLerp(228.6, 229.6, t));
  ctx.save();
  ctx.globalAlpha = all;
  // the spectrum retracts toward the prism
  const ret = ease.inOutCubic(invLerp(U.bookend, 222.5, t));
  RAINBOW.forEach((c, i) => {
    const y1 = py + 10 + (i - 2.5) * 70 + 40 + 120;
    const x1 = lerp(W + 40, px + 40, ret), yy = lerp(y1, py + 8, ret);
    if (ret < 0.995) glowLine(ctx, px + 40, py + 8 + i * 3, x1, yy, c, 3, out);
  });
  // a red line comes out the other side
  const red = ease.outCubic(invLerp(218.1, 223.5, t));
  if (red > 0) glowLine(ctx, px - 30, py + 4, lerp(px - 30, -20, red), lerp(py + 4, py + 40, red), RED, 2.5 + 2 * k, 1.2);
  // prism
  ctx.save(); ctx.translate(px, py); ctx.globalAlpha *= out;
  lightPool(ctx, 0, 95, 245, 23, '#8c80ba', 0.24);
  const face = ctx.createLinearGradient(-110, -30, 110, 70);
  face.addColorStop(0, 'rgba(151,199,235,0.32)');
  face.addColorStop(0.49, 'rgba(70,87,126,0.19)');
  face.addColorStop(0.52, 'rgba(224,205,235,0.42)');
  face.addColorStop(1, 'rgba(237,142,146,0.20)');
  ctx.fillStyle = face; ctx.strokeStyle = '#a1a9c6'; ctx.lineWidth = 1.6;
  const bevel = new Path2D();
  bevel.moveTo(0,-110); bevel.lineTo(39,-133); bevel.lineTo(148,56);
  bevel.lineTo(110,80); bevel.lineTo(-110,80); bevel.closePath();
  ctx.fill(bevel); ctx.stroke(bevel);
  ctx.beginPath(); ctx.moveTo(36,-116); ctx.lineTo(132,53); ctx.lineTo(111,66); ctx.stroke();
  ctx.strokeStyle = 'rgba(217,218,239,0.50)';
  ctx.beginPath(); ctx.moveTo(-90,69); ctx.lineTo(0,-88); ctx.lineTo(92,69); ctx.closePath(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = `rgba(232,228,255,${out})`; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(px, py - 110); ctx.lineTo(px + 110, py + 80); ctx.lineTo(px - 110, py + 80); ctx.closePath();
  ctx.fillStyle = `rgba(200,190,255,${0.06 * out})`; ctx.fill(); ctx.stroke();
  if (k > 0.05) {
    const g = ctx.createRadialGradient(px, py + 8, 0, px, py + 8, 300);
    g.addColorStop(0, `rgba(255,60,90,${0.45 * k})`); g.addColorStop(1, 'rgba(255,60,90,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  }
  // captions
  ctx.fillStyle = `rgba(185,178,216,${out})`;
  font(ctx, 22, 400, FONT_MONO); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(typed('CLOUDSDALE WEATHER AUTHORITY', invLerp(218.0, 219.2, t)), 120, 920);
  ctx.fillStyle = `rgba(111,104,143,${out})`;
  ctx.fillText(typed('TRAINING REEL 01  //  END OF REEL', invLerp(219.2, 220.6, t)), 120, 956);
  ctx.textAlign = 'right'; ctx.fillText(typed('REV. 12', invLerp(220.4, 220.8, t)), W - 120, 956);
  // final title
  const ta = smooth(invLerp(226.2, 227.2, t)) * (1 - smooth(invLerp(228.8, 229.6, t)));
  if (ta > 0) {
    font(ctx, 64, 700, FONT_DISPLAY, 'condensed'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = ta;
    ctx.fillStyle = rainbowStripes(ctx, py - 32, py + 24, RAINBOW.map((c) => desat(c, 0.2)));
    ctx.fillText('RAINBOW FACTORY', W / 2, py);
  }
  ctx.restore();
  const fi = 1 - smooth(lt / 0.3);
  if (fi > 0) { ctx.fillStyle = `rgba(0,0,0,${fi})`; ctx.fillRect(0, 0, W, H); }
}

export const SCENES3: Scene[] = [
  { id: 'hall', start: U.hall, end: U.gate, draw: sHall },
  { id: 'gate', start: U.gate, end: U.posters, draw: sGate },
  { id: 'posters', start: U.posters, end: U.gate2, draw: sPosters },
  { id: 'gate2', start: U.gate2, end: U.tunnel, draw: sGate },
  { id: 'tunnel', start: U.tunnel, end: U.seq, draw: sTunnel },
  { id: 'seq', start: U.seq, end: U.vortex, draw: sSeq },
  { id: 'vortex', start: U.vortex, end: U.overload, draw: sVortex },
  { id: 'overload', start: U.overload, end: U.alone, draw: sOverload },
  { id: 'alone', start: U.alone, end: U.kaleido, draw: sAlone },
  { id: 'kaleido', start: U.kaleido, end: U.outsky, draw: sKaleido },
  { id: 'outsky', start: U.outsky, end: U.montage, draw: sOutSky },
  { id: 'montage', start: U.montage, end: U.counter, draw: sMontage },
  { id: 'counter', start: U.counter, end: U.bookend, draw: sCounter },
  { id: 'bookend', start: U.bookend, end: U.end, draw: sBookend },
];

void feat; void barPulse; void lerp;
