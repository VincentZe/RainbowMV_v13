// Machine section and the two arrangements of the chorus.
import { W, H, RAINBOW, RAINBOW_DEEP, clamp, smooth, ease, hash2, rgba } from './util';
import { feat, LINES } from './data';
import { land, rhythm, strike } from './rhythm';
import { Ctx, FONT_DISPLAY, FONT_MONO, font, fillBg, vGradient, shake, hazard } from './draw';
import type { Scene } from './scenes';
import { alloy, casing, dial, foundryWall, radialTicks, tank, lightPool } from './factoryArt';
import { strip } from './celluloid';
import { race } from './escape';
import { pressLine } from './pressLine';
import { inspection } from './registration';
import { chorus, compression, dropout, typePress } from './kinetic';
import { coda } from './coda';
import { type, paper, cross, six } from './spectrum';

export const U = {
  hall: 87.7475, gate: 93.90, derail: 112.3465, seq: 124.65,
  vortex: 136.95, reprise: 149.25, chorus: 161.5445, outro: 186.1435, end: 229.974,
};

// =====================================================================
// C1a. HALL — dolly down the corridor of vats.
// =====================================================================
export function drawHallInterior(ctx: Ctx, t: number) {
  const lt = t - U.hall;
  const {kick:k,drive,snare,hat} = rhythm(t);
  fillBg(ctx, vGradient(ctx, [[0, '#0c0208'], [0.45, '#3a0a1c'], [1, '#0c0208']]));
  const bank = smooth((lt - 1.21) / 1.06) - smooth((lt - 3.58) / 1.2);
  const surge = smooth((lt - 2.55) / 0.99) + smooth((lt - 5.26) / 0.95);
  const vx = 960 + 190 * bank - 108 * Math.sin(lt * 1.38), vy = 480 - 69 * Math.sin(lt * 1.16);
  const f = 526 + 65 * Math.sin(lt * 0.88), camH = 3, camX = 1.68 * bank - 0.8 * Math.sin(lt * 1.38);
  const camZ = lt * 3.8 + drive*0.91 + 11.4 * surge;
  const P = (X: number, Y: number, Z: number) => { const d = Z - camZ; return [vx + ((X - camX) * f) / d, vy + (Y * f) / d, f / d] as const; };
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
      if (beamScale > 26 && lampY > -140) {
        ctx.save(); ctx.translate(lampX, lampY); ctx.scale(beamScale, beamScale);
        ctx.fillStyle = '#10131e'; ctx.fillRect(-5.74, -1.22, 11.48, 1.2);
        ctx.fillStyle = '#fce1c5'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        font(ctx, 0.98, 850, FONT_DISPLAY, 'condensed');
        ctx.fillText(n % 4 ? 'RAINBOW FACTORY' : 'SPECTRAL REFINERY', 0, -0.58, 10.9);
        ctx.restore();
      }
    }
    for (const side of [-1, 1]) {
      const [x, yb, sc] = P(side * 6.5, camH, z);
      const [, yt] = P(side * 6.5, camH - 5.5, z);
      const r = 1.6 * sc, h = yb - yt;
      const fog = clamp((z - camZ) / 110);
      const c = RAINBOW[((n % 6) + 6) % 6];
      const lvl = 0.43 + 0.14*Math.sin(n*1.7+t*1.3) + 0.13*k + 0.16*snare;
      ctx.globalAlpha = 1 - fog * 0.85;
      // glow
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, yb - h * lvl * 0.5, 0, x, yb - h * lvl * 0.5, r * 3);
      g.addColorStop(0, rgba(c, 0.35)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g; ctx.fillRect(x - r * 3, yb - h - r * 3, r * 6, h + r * 6);
      ctx.globalCompositeOperation = 'source-over';
      tank(ctx, x, yt, r, h, lvl, c, t + n);
      if (sc > 22) {
        ctx.save(); ctx.translate(x, yt + h * 0.33); ctx.transform(sc, -side * sc * 0.09, 0, sc, 0, 0);
        ctx.fillStyle = '#090f1bd9'; ctx.fillRect(-1.28, -0.5, 2.56, 0.88);
        ctx.fillStyle = '#c7eff6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; font(ctx, 0.63, 700, FONT_MONO);
        ctx.fillText(`${side < 0 ? 'A' : 'B'}-${String(n).padStart(2, '0')}`, 0, -0.04);
        ctx.fillStyle = c; ctx.fillRect(-1.28, 0.4, 2.56 * lvl, 0.064);
        ctx.restore();
      }
      lightPool(ctx, x, yb + r * 0.24, r * 1.48, r * 0.26, c, 0.38);
      ctx.globalAlpha = 1;
    }
  }
  // overhead rail with cages moving toward the camera, one step per beat
  const railY = -4.2, railX = -3.46;
  ctx.strokeStyle = 'rgba(255,120,140,0.35)'; ctx.lineWidth = 3;
  { const a = P(railX, railY, camZ + 0.7), b = P(railX, railY, camZ + 200); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  const sb = drive;
  for (let i = 0; i < 14; i++) {
    const z = camZ + 60 - ((i * 4.5 + sb * 4.5) % 63);
    if (z - camZ < 1) continue;
    const [x, y, sc] = P(railX, railY + 1.2, z);
    const s = sc * 1.1;
    ctx.globalAlpha = 1 - clamp((z - camZ) / 70) * 0.8;
    ctx.strokeStyle = hat>0.48?paper:'#d9b8c8'; ctx.lineWidth = Math.max(1, s * 0.08);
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
}

function sHall(ctx: Ctx, t: number) {
  drawHallInterior(ctx, t);
  const lt = t - U.hall;
  const gates: [number,string][] = [[11,'FACILITY'],[0,'IN THE'],[2,'RAINBOW'],[3,'FACTORY'],[4,'WHERE'],[5,'ALL YOUR'],[7,'FEARS'],[9,'HORRORS'],[10,'COME'],[11,'TRUE']];
  const times=gates.map(([i],j)=>j?LINES[12].words[i].start:LINES[11].words[8].start);
  times[1]=88.44;
  for (let j=0;j<gates.length;j++) {
    const age=t-times[j], leave=t-(times[j+1]??93.96);
    if(age<-.14 || leave>0.018) continue;
    const exit=land(leave,0.138), s=0.13+0.87*land(age,0.14)+0.18*age+1.3*exit;
    const word=gates[j][1];
    ctx.save(); ctx.translate(960+94*Math.sin(lt*1.19),470-856*exit); ctx.scale(s,s);
    ctx.rotate(Math.sin(lt*2.3)*0.087); ctx.globalAlpha=land(age,0.14)*(1-exit);
    const w=Math.min(1370,word.length*221+110);
    ctx.fillStyle='#100e1a'; ctx.fillRect(-w/2,-166,w,332);
    ctx.fillStyle='#ff412d'; ctx.fillRect(-w/2,-166,w,12);ctx.fillRect(-w/2,154,w,12);
    type(ctx,word,0,0,w-96,232,j===6||j===7?'#ff6038':paper); ctx.restore();
  }
  // continuity: the door light fading
  const fl = 1 - smooth(lt / 0.6);
  if (fl > 0) { ctx.fillStyle = `rgba(255,240,244,${fl * 0.33})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// The sixth ram stalls after the guide roller loses the violet strip.
// =====================================================================
function pistons(ctx: Ctx, t: number) {
  fillBg(ctx, '#120a1a');
  const b = strike('kick',t), k=b.hit;
  const head=Math.ceil(b.travel);
  const [sx, sy] = shake(t, 10 * k);
  ctx.save(); ctx.translate(sx, sy);
  ctx.save(); ctx.globalAlpha = 0.46; foundryWall(ctx); ctx.restore();
  casing(ctx, 60, 25, W - 120, 96, 18);
  casing(ctx, 60, 895, W - 120, 116, 18);
  hazard(ctx, 0, 930, W, 60, t * 120);
  ctx.save(); ctx.translate(960,776);
  strip(ctx,t,(strike('kick',t-0.089).travel-strike('kick',U.derail).travel)*622,0.493,true); ctx.restore();
  const n = 6, pw = 218, gap = 88, x0 = (W - (n * pw + (n - 1) * gap)) / 2;
  const cycle = head-Math.floor(strike('kick',115.27).travel)-1;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (pw + gap);
    const fault=i===5, fire=!fault && (cycle===i || cycle+1===i);
    const ext = fault ? 0 : fire ? 0.06+0.85*k : 0.06;
    casing(ctx, x, 60, pw, 300, 21);
    dial(ctx, x + pw / 2, 170, 65, fault?0:0.21 + ext * 0.65);
    for (let fin = 0; fin < 4; fin++) {
      ctx.fillStyle = '#191823'; ctx.fillRect(x + 28, 254 + fin * 11, pw - 56, 6);
    }
    ctx.fillStyle = fault?'#ff4429':six[i]; ctx.fillRect(x + 20, 310, pw - 40, 16);
    font(ctx, 23, 700, FONT_MONO); ctx.textAlign = 'center'; ctx.fillStyle = fire || fault ? '#ff7d35' : '#c2dbe1';
    ctx.fillText(`CP - 0${i + 1}`, x + pw / 2, 94);
    const rodLen = fault ? 50 : 140 + ext * 420;
    ctx.fillStyle = alloy(ctx, x + pw / 2 - 28, 360, 56, 0); ctx.fillRect(x + pw / 2 - 28, 360, 56, rodLen);
    casing(ctx, x + pw / 2 - 42, 348, 84, 37, 6);
    ctx.fillStyle = fault ? '#49485d' : six[i];
    ctx.fillRect(x - 10, 360 + rodLen, pw + 20, 60);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 10, 360 + rodLen + 44, pw + 20, 16);
    if(fault) {
      ctx.fillStyle='#ff4429';ctx.fillRect(x-8,486,pw+16,110);
      type(ctx,'OFF',x+pw/2,541,155+34*k,69,'#090d13');
    }
    if (fire && b.age>=0 && b.age<0.24) {
      const u = b.age / 0.24;
      ctx.save(); ctx.translate(x + pw / 2, 895); ctx.globalAlpha = 1 - u;
      for (let s = 0; s < 17; s++) {
        const a = Math.PI * (0.06 + hash2(i + head, s) * 0.88), r = 88 + u * (106 + 180 * hash2(s, 1));
        ctx.strokeStyle = s % 2 ? '#ff7733' : '#ffefba'; ctx.lineWidth = 2 + s % 3;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, -Math.sin(a) * r + 123 * u * u);
        ctx.lineTo(Math.cos(a) * (r + 38), -Math.sin(a) * (r + 38) + 123 * u * u); ctx.stroke();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

// =====================================================================
// D2c. VORTEX — the vat from above.
// =====================================================================
function sVortex(ctx: Ctx, t: number) {
  const lt = t - U.vortex;
  const flip = t >= 143.10 ? -1 : 1;
  const {kick:k,drive,turn,snare}=rhythm(t);
  fillBg(ctx, '#091219');
  const swing = smooth((lt - 2.14) / 2.36);
  const dive = ease.inCubic((lt - 4.67) / 1.48);
  const z = (0.92 + 0.44 * swing + 3.01 * dive + 0.082 * k);
  const cx = 1274 - 315 * swing;
  const cy = 543 - 51 * Math.sin(lt * 1.42);
  const tilt = 0.71 + 0.26 * swing + 0.03 * dive;
  const clearance = Math.abs(cx - 960) + 960 - z * 535;
  const visible = smooth((clearance - 580) / 155);
  const label = cx > 960 ? 340 : 1570;
  ctx.save(); ctx.globalAlpha = visible;
  ctx.translate(label + (cx > 960 ? -1 : 1) * (1 - visible) * 112, 530); ctx.rotate(cx > 960 ? -0.073 : 0.073);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  font(ctx, 28, 600, FONT_MONO); ctx.fillStyle = '#9ce8f3'; ctx.fillText('RF - 13    /    VAT 01', 0, -218);
  font(ctx, 170, 900, FONT_DISPLAY, 'condensed');
  ctx.fillStyle = '#f9efd7'; ctx.fillText('INK', 0, -84, 546);
  ctx.fillStyle = '#ff6327'; ctx.fillText('DRAIN', 0, 74, 555);
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = i / 30 < feat('bass', t) ? '#ff6021' : '#38535d'; ctx.fillRect(-270 + 18 * i, 187, 12, 22);
  }
  ctx.restore();
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-0.17 + 0.32 * smooth(lt / 10)); ctx.scale(z, z * tilt);
  const R = 480;
  for (let layer = 6; layer > 0; layer--) {
    ctx.beginPath(); ctx.arc(0, layer * (1 - tilt) * 91, R + 46, 0, Math.PI * 2);
    ctx.fillStyle = layer % 2 ? '#14252d' : '#475f68'; ctx.fill();
    ctx.strokeStyle = layer === 4 ? '#91e6eb' : '#080e13'; ctx.lineWidth = 6; ctx.stroke();
  }
  ctx.rotate(0.14 * (6.15 - Math.abs(lt - 6.15)));
  // rim
  ctx.fillStyle = alloy(ctx, -R, -R, R * 2, R * 2); ctx.beginPath(); ctx.arc(0, 0, R + 50, 0, Math.PI * 2); ctx.fill();
  radialTicks(ctx, R + 16, 150, '#dfc7a8');
  for (let i = 0; i < 8; i++) {
    ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.fillStyle = '#132635'; ctx.fillRect(-62, -526, 124, 38);
    ctx.fillStyle = '#c3f7ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; font(ctx, 24, 700, FONT_MONO);
    ctx.fillText(`V-0${i + 1}`, 0, -506); ctx.restore();
  }
  ctx.strokeStyle = `rgba(255,80,120,${0.4 + 0.6 * k})`; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, R + 50, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; ctx.fillStyle = '#5a5268'; ctx.beginPath(); ctx.arc(Math.cos(a) * (R + 26), Math.sin(a) * (R + 26), 7, 0, Math.PI * 2); ctx.fill(); }
  // liquid
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
  const pal = flip > 0 ? RAINBOW : RAINBOW_DEEP;
  const rot=lt*1.1+0.52*(drive-strike('kick',U.vortex).travel)-0.38*turn;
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
  // Registration marks and colour samples follow the flow into the centre.
  for (let i = 0; i < 30; i++) {
    const p = ((hash2(i, 1) + t * (0.12 + 0.08 * hash2(i, 2))) % 1);
    const r = R * (1 - p);
    const a = hash2(i, 3) * 6.28 + p * 9 * flip + rot * 0.3 + 0.31*snare;
    ctx.globalAlpha = clamp(1 - p * 1.1);
    ctx.save(); ctx.translate(Math.cos(a) * r, Math.sin(a) * r); ctx.rotate(a + 1.6);
    if(i%3) cross(ctx,0,0,16*(1-p*0.7),paper);
    else {
      ctx.fillStyle='#0a111d'; ctx.fillRect(-34,-26,68,52);
      ctx.fillStyle=six[Math.floor(i/3)%6]; ctx.fillRect(-29,-17,58,34);
      for(let j=0;j<5;j++) for(const side of [-1,1]) ctx.fillRect(-28+j*12,side*21-2,8,4);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.restore();
}

export const SCENES3: Scene[] = [
  { id: 'hall', start: U.hall, end: U.gate, draw: sHall },
  { id: 'type-press', start: U.gate, end: 100.05, draw: typePress },
  { id: 'horrors', start: 100.05, end: 106.2, draw: typePress },
  { id: 'through', start: 106.2, end: U.derail, draw: typePress },
  { id: 'intake', start: U.derail, end: 113.121, draw: pressLine },
  { id: 'splitter', start: 113.121, end: 113.891, draw: pressLine },
  { id: 'derail', start: 113.891, end: 115.428, draw: pressLine },
  { id: 'pistons', start: 115.428, end: 116.182, draw: pistons },
  { id: 'letterpress', start: 116.182, end: 118.487, draw: pressLine },
  { id: 'inspection', start: 118.487, end: U.seq, draw: inspection },
  { id: 'colour-track', start: U.seq, end: U.vortex, draw: race },
  { id: 'vortex', start: U.vortex, end: 143.1, draw: sVortex },
  { id: 'shift', start: 143.1, end: U.reprise, draw: compression },
  { id: 'dry-pluck', start: U.reprise, end: 152.318, draw: dropout },
  { id: 'ink-test', start: 152.318, end: 155.407, draw: dropout },
  { id: 'lattice', start: 155.407, end: 158.482, draw: dropout },
  { id: 'empty-proof', start: 158.482, end: U.chorus, draw: dropout },
  { id: 'voice-1', start: U.chorus, end: 167.741, draw: chorus },
  { id: 'voice-2', start: 167.741, end: 174.01, draw: chorus },
  { id: 'voice-3', start: 174.01, end: 180.069, draw: chorus },
  { id: 'voice-4', start: 180.069, end: 186.44, draw: chorus },
  { id: 'rosette', start: 186.44, end: 193.84, draw: coda },
  { id: 'orbit', start: 193.84, end: 198.44, draw: coda },
  { id: 'unroll', start: 198.44, end: 212.258, draw: coda },
  { id: 'reduction', start: 212.258, end: 215.335, draw: coda },
  { id: 'sign-off', start: 215.335, end: U.end, draw: coda },
];
