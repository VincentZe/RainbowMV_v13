import { LINES, feat, pulse } from '../data';
import { land, rhythm, strike } from '../rhythm';
import { Ctx, FONT_DISPLAY, FONT_MONO, font, vGradient } from '../draw';
import { H, W, smooth } from '../util';

const coal = '#070c10', steel = '#344750', chalk = '#f4f0da', ice = '#84e4ed', hot = '#ff501b';
const tau = Math.PI * 2;

function rule(c: Ctx, x: number, y: number, xx: number, yy: number, ink: string, weight = 2) {
  c.beginPath(); c.moveTo(x, y); c.lineTo(xx, yy); c.strokeStyle = ink; c.lineWidth = weight; c.stroke();
}

function type(c: Ctx, text: string, x: number, y: number, size: number, color: string, mono = false, maxWidth = W) {
  font(c, size, mono ? 600 : 900, mono ? FONT_MONO : FONT_DISPLAY, mono ? 'normal' : 'condensed');
  c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y, maxWidth);
}

function arc(c: Ctx, r: number, width: number, color: string, start = 0, end = tau) {
  c.beginPath(); c.arc(0, 0, r, start, end); c.lineWidth = width; c.strokeStyle = color; c.stroke();
}

function floor(c: Ctx, t: number, horizon: number, vx: number) {
  c.fillStyle = vGradient(c, [[0, coal], [horizon / H, '#1e3840'], [1, coal]]); c.fillRect(0, 0, W, H);
  for (let i = -10; i <= 10; i++) {
    rule(c, vx, horizon, vx + i * 229, H, '#608d9960');
    rule(c, vx, horizon, vx + i * 304, 0, '#9db8bc26');
  }
  for (let i = 0; i < 24; i++) {
    const q = (i + (t * 3 % 1)) / 24, y = horizon + q ** 3 * (H - horizon);
    rule(c, 0, y, W, y, '#94c9d346', 1 + q * 2);
  }
}

// All the rings are drawn on the same axis. Separating their centres produces
// the visible edge of the housing as the camera swings around to the side.
function turbine(c: Ctx, t: number, x: number, y: number, size: number, yaw: number, spin: number, legend: string) {
  c.save(); c.translate(x, y); c.scale(size, size); c.rotate(-0.09);
  const ellipse = Math.cos(yaw), offset = Math.sin(yaw) * 186;
  for (let i = 5; i > 0; i--) {
    c.save(); c.translate(offset * i / 5, -i * 2); c.scale(ellipse, 1);
    arc(c, 335, 66, i % 2 ? '#101a23' : steel);
    arc(c, 367, 3, i === 4 ? hot : '#83979e');
    for (let j = 0; j < 24; j++) {
      c.rotate(tau / 24); c.fillStyle = j % 4 ? '#455760' : ice; c.fillRect(355, -14, 19, 28);
    }
    c.restore();
  }
  c.scale(ellipse, 1);
  c.fillStyle = coal; c.beginPath(); c.arc(0, 0, 359, 0, tau); c.fill();
  arc(c, 365, 8, chalk); arc(c, 356, 6, steel); arc(c, 290, 3, ice);
  arc(c, 323, 53, '#1d2933'); arc(c, 282, 9, steel);
  c.save(); c.rotate(spin * 0.16);
  for (let i = 0; i < 120; i++) {
    c.rotate(tau / 120);
    c.fillStyle = i % 10 === 0 ? hot : '#a2bcc1';
    c.fillRect(370, -1.8, i % 10 === 0 ? 32 : 11, i % 10 === 0 ? 7 : 3);
  }
  c.restore();
  for (let sector = 0; sector < 3; sector++) {
    c.save(); c.rotate(sector * tau / 3 - 0.37 + 0.16 * Math.sin(t * 1.2));
    arc(c, 326, 37, sector === 1 ? hot : steel, -0.89, -0.7);
    for (let j = 0; j < legend.length; j++) {
      c.save(); c.rotate((j - (legend.length - 1) / 2) * 0.064);
      type(c, legend[j], 0, -323, 28, chalk, true); c.restore();
    }
    c.restore();
  }
  c.save(); c.rotate(spin);
  for (let i = 0; i < 18; i++) {
    c.rotate(tau / 18);
    c.beginPath(); c.moveTo(53, -35); c.bezierCurveTo(134, -106, 227, -92, 260, -63);
    c.lineTo(263, 9); c.quadraticCurveTo(164, -42, 72, 7); c.closePath();
    c.fillStyle = i % 3 === 0 ? hot : '#405762'; c.fill();
    c.lineWidth = 2; c.strokeStyle = i % 3 === 0 ? '#ffba62' : ice; c.stroke();
    rule(c, 144, -43, 230, -33, '#0a1c26', 11);
  }
  c.restore();
  arc(c, 212, 2, '#d8fbff99'); arc(c, 91, 20, coal); arc(c, 81, 4, chalk);
  arc(c, 65, 10, hot, spin, spin + 4.5);
  const heat = pulse('kick', t, 10, 0.2);
  c.fillStyle = ice; c.beginPath(); c.arc(0, 0, 22 + 15 * heat, 0, tau); c.fill();
  c.restore();
}

function support(c: Ctx, x: number, width: number, tag: string) {
  c.save(); c.translate(x, 540); c.transform(1, 0, -0.105, 1, 0, 0);
  c.fillStyle = '#080d11'; c.fillRect(-width / 2, -700, width, 1400);
  c.fillStyle = steel; c.fillRect(-width / 2, -700, width * 0.21, 1400);
  c.fillStyle = hot; c.fillRect(width * 0.31, -700, width * 0.05, 1400);
  for (let i = -5; i < 5; i++) {
    c.fillStyle = i % 4 === 0 ? ice : '#4b626a'; c.fillRect(-width * 0.18, i * 139, width * 0.34, 8);
  }
  c.rotate(-Math.PI / 2); type(c, tag, 82, 0, width * 0.28, chalk, true); c.restore();
}

export function rail(c: Ctx, t: number) {
  const a = t - 15.29;
  const attack=strike('kick',t).travel-strike('kick',15.14).travel;
  const bank = smooth((a - 2.82) / 0.64), run = a * 0.69 + 0.7*attack + 3.4 * bank + 4.6 * land(t-21.637,0.68);
  const vx = 1120 - 400 * bank + 190 * Math.sin(a * 0.94), vy = 482 - 60 * Math.sin(a * 1.63);
  floor(c, run, vy, vx);
  turbine(c, t, vx, vy, 0.47 + 0.41 * smooth((a - 4.1) / 2.2), 0.02, a * 1.1, 'SPECTRUM');
  for (const side of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const x = vx + side * (760 + j * 100);
      rule(c, vx + side * 130, vy + 64, x, 1020 - j * 80, j % 2 ? steel : '#62b2be', j % 2 ? 12 : 3);
    }
  }
  for (let layer = 9; layer >= 0; layer--) {
    const index = Math.floor(run) + layer;
    const z = index + 1.08 - run, scale = 2.25 / z;
    c.save(); c.translate(vx, vy); c.scale(scale, scale); c.rotate(0.075 * Math.sin(index * 0.67 + a));
    const path = new Path2D('M-639 540 V-272 L-440 -456 H440 L639 -272 V540');
    c.strokeStyle = coal; c.lineWidth = 84; c.stroke(path);
    c.strokeStyle = '#41545e'; c.lineWidth = 59; c.stroke(path);
    c.strokeStyle = '#0a171e'; c.lineWidth = 41; c.stroke(path);
    c.strokeStyle = index % 4 === 0 ? hot : ice; c.lineWidth = 4; c.stroke(path);
    for (const side of [-1, 1]) {
      c.fillStyle = coal; c.fillRect(side * 630 - 65, -134, 130, 268);
      c.fillStyle = index % 3 ? ice : hot; c.fillRect(side * 630 - 51, 86, 102, 14);
      type(c, String(index + 1).padStart(2, '0'), side * 630, -25, 79, chalk);
    }
    c.fillStyle = '#111e23'; c.fillRect(-272, -512, 544, 116);
    type(c, ['INTAKE', 'SEPARATE', 'AMPLIFY', 'OUTPUT'][index % 4], 0, -451, 86, chalk);
    c.restore();
  }
}

export function reactor(c: Ctx, t: number) {
  const title = t < 27.787, device = t >= 36.4 && t < 38.55;
  const a = t - (title ? 21.638 : device ? 36.4 : 38.55);
  const swing = title ? smooth((a - 1.1) / 1.88) : smooth((a - 1.22) / 0.53);
  const ramp = title ? smooth((a - 5) / 1.21) : device ? smooth((a - 1.65) / 0.5) : smooth((a - 5.37) / 0.78);
  const {kick:hit,drive,voice}=rhythm(t);
  const x = title ? 1430 + 116 * swing : device ? 580 - 100 * swing : 980 + 284 * Math.sin(a * 1.4);
  const y = title ? 506 : device ? 487 : 500 + 84 * Math.sin(a * 2.6);
  const scale = (title ? 1.44 - 0.32 * swing : device ? 0.88 + 0.26 * swing : 1.13 + 0.38 * swing + 0.1 * Math.sin(a * 3)) + hit * 0.062;
  const yaw = title ? -0.9 + 0.72 * swing : device ? 0.95 - 0.7 * swing : 0.95 * Math.sin(a * 1.18);
  floor(c, t, 502, x);
  c.save(); c.translate(x, y); c.scale(1 + ramp * 1.12, 1 + ramp * 1.12); c.translate(-x, -y);
  for (let j = 0; j < 12; j++) {
    const yy = y + (j - 5.5) * 46;
    rule(c, 0, yy, W, yy, coal, 24); rule(c, 0, yy - 8, W, yy - 8, steel, 2);
    const track = (t * 840 + j * 211) % 2300;
    rule(c, track - 213, yy, track, yy, j % 3 ? ice : hot, j % 3 ? 2 : 6);
  }
  const spin = a * (title ? 0.39 : 0.8) + drive*0.49 + 1.3 * ramp;
  turbine(c, t, x, y, scale, yaw, spin, title ? 'RAINBOW FACTORY' : 'PEGASUS DEVICE');
  c.restore();
  if (title || device) {
    const cx = title ? 585 : 1397;
    c.save(); c.translate(cx, title ? 532 : 488); c.transform(1, title ? -0.064 : 0.055, -0.04, 1, 0, 0);
    const w = title ? 948 : 756;
    c.fillStyle = '#070c10ef'; c.fillRect(-w / 2, -296, w, 592);
    rule(c, -w / 2, -288, w / 2, -288, ice, 4); rule(c, -w / 2, 287, w / 2, 287, hot, 8);
    const words = title ? ['RAINBOW', 'FACTORY'] : ['HELP', 'MAGIC'];
    words.forEach((word, i) => {
      const target = title ? [21.637,22.022][i] : LINES[3].words[i?5:2].start;
      const p = land(t-target,0.19);
      c.save(); c.translate((1 - p) * (i === 0 ? -1050 : 1050), i === 0 ? -102 : 103);
      c.globalAlpha = p;
      type(c, word, 0, 0, title ? 230 : 196+21*voice, i ? hot : chalk, false, w - 44); c.restore();
    });
    type(c, title ? 'RF-13    /    SPECTRAL WORKS' : 'PD-01    /    COUPLING', 0, -246, 22, ice, true);
    type(c, `ROTATION   ${Math.floor(5400 + feat('bass', t) * 3200)} RPM`, 0, 242, 22, chalk, true);
    c.restore();
  } else {
    const shift = smooth((a - 2.86) / 0.42);
    const cx = 345 + 1230 * shift;
    c.save(); c.translate(cx, 671); c.rotate(-0.075);
    c.fillStyle = coal; c.fillRect(-305, -96, 610, 204);
    type(c, a < 3.08 ? 'PEGASUS' : 'DEVICE', 0, -8, 153, chalk, false, 566);
    c.fillStyle = hot; c.fillRect(-305, 72, 610 * ((a % 3.08) / 3.08), 12); c.restore();
  }
  for (const cue of title ? [0.04] : device ? [] : [1.54, 3.07, 4.61]) {
    const d = a - cue;
    if (Math.abs(d) < 0.34) support(c, 960 - d * 3800, 217, 'RF.13');
  }
}
