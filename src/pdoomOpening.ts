import { A, beatAt, barPulse, beatPulse, feat, liveEnergy, liveHit, pulse } from './data';
import { Ctx, FONT_DISPLAY, FONT_MONO, font, rainbowStripes } from './draw';
import { H, W, RAINBOW, clamp, ease, hash2, invLerp, lerp, smooth } from './util';

const INK = '#0a0a0b';
const INK2 = '#151517';
const GRAPHITE = '#5e5b57';
const ASH = '#9c978f';
const BONE = '#eee9df';
const SIGNAL = '#ff4d12';
const EMBER = '#ff8a3d';

function fill(ctx: Ctx, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
}

function line(ctx: Ctx, color: string, width = 1, alpha = 1) {
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function mono(ctx: Ctx, size: number, color = BONE, weight = 400) {
  font(ctx, size, weight, FONT_MONO);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.textBaseline = 'alphabetic';
}

function display(ctx: Ctx, size: number, color = BONE, weight = 800) {
  font(ctx, size, weight, FONT_DISPLAY, 'condensed');
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.textBaseline = 'alphabetic';
}

function grid(ctx: Ctx, ox = 0, oy = 0, scale = 1, dark = false) {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  line(ctx, dark ? '#ffffff' : INK, 1, dark ? 0.08 : 0.08);
  for (let x = -W; x <= W * 2; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, -H); ctx.lineTo(x, H * 2); ctx.stroke();
  }
  for (let y = -H; y <= H * 2; y += 48) {
    ctx.beginPath(); ctx.moveTo(-W, y); ctx.lineTo(W * 2, y); ctx.stroke();
  }
  line(ctx, dark ? '#ffffff' : INK, 1.5, dark ? 0.18 : 0.13);
  for (let x = -W; x <= W * 2; x += 240) {
    ctx.beginPath(); ctx.moveTo(x, -H); ctx.lineTo(x, H * 2); ctx.stroke();
  }
  for (let y = -H; y <= H * 2; y += 240) {
    ctx.beginPath(); ctx.moveTo(-W, y); ctx.lineTo(W * 2, y); ctx.stroke();
  }
  ctx.restore();
}

function cropMarks(ctx: Ctx, color: string, alpha = 1) {
  const m = 52, l = 32;
  ctx.save();
  line(ctx, color, 2, alpha);
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * l); ctx.lineTo(x, y); ctx.lineTo(x + sx * l, y); ctx.stroke();
  }
  ctx.restore();
}

function typeLine(ctx: Ctx, text: string, x: number, y: number, p: number, color = INK, size = 24) {
  mono(ctx, size, color);
  ctx.fillText(text.slice(0, Math.floor(clamp(p) * text.length)), x, y);
}

function signalPath(ctx: Ctx, t: number, x0: number, x1: number, y: number, amp: number, color = SIGNAL, alpha = 1, width = 3) {
  const phase = t * 3.5;
  ctx.save();
  line(ctx, color, width, alpha);
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 12) {
    const u = (x - x0) / Math.max(1, x1 - x0);
    const yy = y + Math.sin(u * 18 + phase) * amp * (0.2 + 0.8 * u) + Math.sin(u * 43 - phase * 0.7) * amp * 0.25;
    if (x === x0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
  }
  ctx.stroke();
  ctx.restore();
}

function spark(ctx: Ctx, x: number, y: number, r: number, pulseAmount = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 8);
  glow.addColorStop(0, `rgba(255,77,18,${0.65 * pulseAmount})`);
  glow.addColorStop(0.35, `rgba(255,138,61,${0.28 * pulseAmount})`);
  glow.addColorStop(1, 'rgba(255,77,18,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 8, y - r * 8, r * 16, r * 16);
  ctx.fillStyle = '#fff1de';
  ctx.beginPath(); ctx.arc(x, y, r * (0.8 + 0.3 * pulseAmount), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function ruler(ctx: Ctx, x: number, y: number, w: number, color: string, p = 1, vertical = false) {
  ctx.save();
  line(ctx, color, 1.5, 0.7);
  if (!vertical) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * p, y); ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const xx = x + (w * i) / 10;
      ctx.beginPath(); ctx.moveTo(xx, y - (i % 5 === 0 ? 14 : 8)); ctx.lineTo(xx, y + 4); ctx.stroke();
    }
  } else {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + w * p); ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const yy = y + (w * i) / 10;
      ctx.beginPath(); ctx.moveTo(x - (i % 5 === 0 ? 14 : 8), yy); ctx.lineTo(x + 4, yy); ctx.stroke();
    }
  }
  ctx.restore();
}

function spectralBars(ctx: Ctx, x: number, y: number, w: number, h: number, phase: number, opacity = 1) {
  ctx.save();
  ctx.globalAlpha = opacity;
  for (let i = 0; i < 7; i++) {
    const yy = y + i * (h / 7);
    const drift = Math.sin(phase * 2 + i * 0.8) * 16;
    ctx.fillStyle = RAINBOW[i];
    ctx.fillRect(x + drift, yy, w * (0.55 + 0.35 * Math.sin(phase + i)), Math.max(5, h / 7 - 3));
  }
  ctx.restore();
}

function prism(ctx: Ctx, x: number, y: number, s: number, rot: number, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  line(ctx, BONE, 2.5, alpha);
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.86, s * 0.55); ctx.lineTo(-s * 0.86, s * 0.55); ctx.closePath(); ctx.stroke();
  line(ctx, BONE, 1, alpha * 0.5);
  ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s * 0.55); ctx.moveTo(0, s * 0.55); ctx.lineTo(s * 0.86, s * 0.55); ctx.stroke();
  ctx.restore();
}

function wavePlate(ctx: Ctx, x: number, y: number, w: number, h: number, t: number, alpha = 1) {
  ctx.save();
  line(ctx, BONE, 1.5, alpha * 0.85);
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    const xx = x + u * w;
    const yy = y + Math.sin(u * 20 + t * 5) * h * 0.3 + Math.sin(u * 61 - t * 2) * h * 0.12;
    if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
  }
  ctx.stroke();
  ctx.restore();
}

function footer(ctx: Ctx, left: string, right: string, dark = false) {
  const c = dark ? '#ffffff' : INK;
  mono(ctx, 18, c);
  ctx.globalAlpha = 0.6;
  ctx.fillText(left, 84, H - 74);
  ctx.textAlign = 'right'; ctx.fillText(right, W - 84, H - 74); ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

/** Opening calibration sheet: a plotter spark, axes and spectral separation. */
export function pdoomOpen(ctx: Ctx, t: number) {
  fill(ctx, INK);
  const p = smooth(invLerp(0, 0.8, t));
  const fade = smooth(invLerp(2.65, 3.205, t));
  ctx.save(); ctx.globalAlpha = p * (1 - fade * 0.8);
  grid(ctx, 0, 0, 1, true);
  cropMarks(ctx, BONE, 0.55);
  line(ctx, BONE, 2, 0.6);
  ctx.beginPath(); ctx.moveTo(150, 760); ctx.lineTo(1080, 760); ctx.moveTo(220, 880); ctx.lineTo(220, 180); ctx.stroke();
  ruler(ctx, 220, 760, 860, BONE, smooth(invLerp(0.2, 1.8, t)));
  ruler(ctx, 220, 760, 570, BONE, smooth(invLerp(0.2, 1.8, t)), true);
  mono(ctx, 18, ASH); ctx.fillText('SPECTRAL INPUT / CONSTRUCTION SHEET', 220, 148);
  ctx.textAlign = 'right'; ctx.fillText('PLATE 00  /  REV. 13', W - 220, 148); ctx.textAlign = 'left';

  const code = [
    'signal := prism(input)',
    'phase  := calibrate(156.1 bpm)',
    'colour := unresolved',
    'output := observe()',
  ];
  code.forEach((s, i) => typeLine(ctx, s, 1310, 270 + i * 38, invLerp(0.35 + i * 0.12, 1.35 + i * 0.12, t), BONE, 22));
  line(ctx, ASH, 1, 0.45); ctx.beginPath(); ctx.moveTo(1280, 210); ctx.lineTo(1280, 630); ctx.stroke();

  const drawP = smooth(invLerp(0.35, 1.65, t));
  const sx = lerp(220, 970, drawP);
  const sy = 760 - Math.sin(drawP * Math.PI) * 260;
  ctx.save();
  line(ctx, SIGNAL, 3, 1);
  ctx.beginPath();
  for (let x = 220; x <= sx; x += 12) {
    const u = (x - 220) / Math.max(1, sx - 220);
    const y = 760 - Math.sin(u * Math.PI) * 260 * u + Math.sin(u * 18) * 6;
    if (x === 220) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke(); ctx.restore();
  spark(ctx, sx, sy, 5, 1 + pulse('kick', t, 11, 0.25));

  const prismP = smooth(invLerp(0.9, 1.65, t));
  prism(ctx, 970, 500, 160 * prismP, Math.sin(t * 1.2) * 0.05, prismP);
  const spread = smooth(invLerp(1.65, 2.7, t));
  if (spread > 0) {
    RAINBOW.forEach((c, i) => {
      const yy = 500 + (i - 3) * 42 * spread;
      line(ctx, c, 3, spread * (0.75 - i * 0.025));
      ctx.beginPath(); ctx.moveTo(1050, 500); ctx.lineTo(1320, yy); ctx.stroke();
    });
    spectralBars(ctx, 1330, 420, 300, 230, t, spread * 0.85);
  }

  mono(ctx, 20, SIGNAL);
  ctx.fillText('PLOT / 01', 220, 930);
  ctx.fillStyle = BONE;
  display(ctx, 76, BONE, 800);
  ctx.fillText('RAINBOW', 220, 1020);
  ctx.fillStyle = SIGNAL;
  ctx.fillText('SIGNAL', 690, 1020);
  ctx.restore();
  if (fade > 0) { fill(ctx, `rgba(10,10,11,${fade})`); }
}

/** Bone paper plates: a fast, beat-cut montage of prism, rings and the signal trace. */
export function pdoomPlate(ctx: Ctx, t: number) {
  const lt = t - 3.205;
  const beat = beatAt(t);
  const k = pulse('kick', t, 14, 0.1);
  const bar = Math.max(0, Math.floor((t - A.first_beat) / (A.period * 4)));
  const variant = bar % 4;
  fill(ctx, BONE);
  grid(ctx, 0, 0, 1, false);
  cropMarks(ctx, INK, 0.42);

  ctx.save();
  const zoom = 1 + k * 0.035;
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2);
  line(ctx, INK, 2, 0.82);
  ctx.beginPath(); ctx.moveTo(102, 178); ctx.lineTo(1818, 178); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(102, 886); ctx.lineTo(1818, 886); ctx.stroke();
  mono(ctx, 20, INK); ctx.fillText(`SPECTRUM / PLATE ${String(bar + 1).padStart(2, '0')}`, 110, 142);
  ctx.textAlign = 'right'; ctx.fillText(`BEAT ${String(beat.i + 1).padStart(3, '0')}  //  156.104`, W - 110, 142); ctx.textAlign = 'left';

  const panelX = variant === 1 ? 260 : variant === 2 ? 1080 : 980;
  const panelY = variant === 0 ? 520 : variant === 1 ? 560 : 490;
  const panelS = 210 + 35 * Math.sin(lt * 1.7);
  if (variant === 0) {
    prism(ctx, panelX, panelY, panelS, Math.sin(lt) * 0.14, 0.95);
    spectralBars(ctx, 1120, 350, 420, 350, lt, 0.82);
    wavePlate(ctx, 1060, 760, 520, 82, lt, 0.7);
  } else if (variant === 1) {
    ctx.save(); ctx.translate(panelX, panelY); ctx.rotate(-0.08 + Math.sin(lt) * 0.02);
    line(ctx, INK, 2, 0.85);
    ctx.beginPath(); ctx.arc(0, 0, 240, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 170, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + lt * 0.6;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 92, Math.sin(a) * 92); ctx.lineTo(Math.cos(a) * 240, Math.sin(a) * 240); ctx.stroke();
    }
    ctx.restore();
    signalPath(ctx, lt, 960, 1740, 515, 60 + 20 * k, SIGNAL, 0.95, 4);
    spark(ctx, 960 + ((lt * 420) % 780), 515, 5, 1 + k);
  } else if (variant === 2) {
    const cx = 1240, cy = 520;
    line(ctx, INK, 2, 0.8);
    ctx.beginPath(); ctx.moveTo(cx - 320, cy + 190); ctx.lineTo(cx, cy - 230); ctx.lineTo(cx + 320, cy + 190); ctx.closePath(); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const r = 50 + i * 44 + Math.sin(lt * 2 + i) * 5;
      ctx.beginPath(); ctx.arc(cx, cy + 40, r, 0, Math.PI * 2); ctx.stroke();
    }
    line(ctx, SIGNAL, 3, 0.9);
    ctx.beginPath(); ctx.moveTo(cx - 310, cy + 180); ctx.quadraticCurveTo(cx, cy - 260 - k * 40, cx + 310, cy + 180); ctx.stroke();
    spark(ctx, cx + 250 * Math.sin(lt * 1.4), cy - 80, 5, 1 + k);
    wavePlate(ctx, 220, 620, 510, 120, lt, 0.75);
  } else {
    ctx.save(); ctx.translate(1260, 500); ctx.rotate(lt * 0.12);
    line(ctx, INK, 2, 0.85);
    for (let i = 0; i < 7; i++) {
      const rr = 40 + i * 42;
      ctx.beginPath(); ctx.arc(0, 0, rr, 0.35, 2.65); ctx.stroke();
    }
    ctx.restore();
    spectralBars(ctx, 200, 330, 540, 360, lt * 0.8, 0.58);
    signalPath(ctx, lt, 210, 800, 780, 45, SIGNAL, 0.95, 4);
  }

  const captions = ['INPUT / SPLIT', 'PHASE / TRACE', 'THRESHOLD / RING', 'OUTPUT / COLLAPSE'];
  display(ctx, 76, INK, 850);
  ctx.fillText(captions[variant], 130, 790);
  mono(ctx, 21, GRAPHITE); ctx.fillText('the colour is a measurement, not a promise', 134, 835);
  ruler(ctx, 130, 920, 720, INK, (beat.phase + 0.1) % 1);
  mono(ctx, 18, GRAPHITE); ctx.fillText('0', 130, 956); ctx.fillText('1', 842, 956);
  ctx.restore();
  const flash = Math.min(1, k * 0.55);
  if (flash > 0.02) { fill(ctx, `rgba(255,255,255,${flash * 0.12})`); }
}

/** Dark blueprint plate: machinery, pressure bars and an orange routing spark. */
export function pdoomBlueprint(ctx: Ctx, t: number) {
  const lt = t - 15.291;
  const beat = beatAt(t);
  const bp = barPulse(t, 12);
  const rms = feat('rms', t);
  fill(ctx, INK);
  grid(ctx, 0, 0, 1, true);
  cropMarks(ctx, BONE, 0.36);
  const shake = pulse('kick', t, 20, 0.35) * 4;
  ctx.save(); ctx.translate(shake * (hash2(beat.i, 3) - 0.5), shake * (hash2(beat.i, 4) - 0.5));
  mono(ctx, 18, ASH); ctx.fillText('BLUEPRINT / FACTORY CONTROL', 112, 120);
  ctx.textAlign = 'right'; ctx.fillText('SCHEMATIC 04  //  LIVE', W - 112, 120); ctx.textAlign = 'left';
  line(ctx, BONE, 1, 0.45);
  ctx.beginPath(); ctx.moveTo(112, 154); ctx.lineTo(W - 112, 154); ctx.stroke();

  const y = 540;
  const stages = [
    { x: 250, label: 'INTAKE', value: '01' },
    { x: 700, label: 'SEPARATE', value: '02' },
    { x: 1130, label: 'AMPLIFY', value: '03' },
    { x: 1570, label: 'OUTPUT', value: '04' },
  ];
  stages.forEach((s, i) => {
    const w = i === 1 ? 180 : 160;
    line(ctx, BONE, 2, 0.8);
    ctx.strokeRect(s.x - w / 2, y - 120, w, 240);
    line(ctx, ASH, 1, 0.45);
    ctx.beginPath(); ctx.moveTo(s.x - w / 2, y - 80); ctx.lineTo(s.x + w / 2, y - 80); ctx.stroke();
    mono(ctx, 18, ASH); ctx.fillText(`${s.value} / ${s.label}`, s.x - w / 2 + 16, y - 92);
    const local = (lt * (0.4 + i * 0.08) + i * 0.25) % 1;
    if (i === 0) {
      ctx.beginPath(); ctx.moveTo(s.x - 42, y + 56); ctx.lineTo(s.x, y - 20); ctx.lineTo(s.x + 42, y + 56); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.x, y - 20); ctx.lineTo(s.x, y + 56); ctx.stroke();
    } else if (i === 1) {
      for (let j = 0; j < 5; j++) {
        ctx.beginPath(); ctx.arc(s.x, y + 24, 20 + j * 20, 0.25, 2.8); ctx.stroke();
      }
    } else if (i === 2) {
      ctx.beginPath();
      for (let j = 0; j <= 32; j++) {
        const u = j / 32; const xx = s.x - 64 + u * 128; const yy = y + 28 + Math.sin(u * 12 + lt * 5) * 34 * (0.3 + rms);
        if (j === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(s.x, y + 28, 58, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.x, y + 28); ctx.lineTo(s.x + Math.cos(-1.2 + rms * 2) * 42, y + 28 + Math.sin(-1.2 + rms * 2) * 42); ctx.stroke();
    }
    ctx.fillStyle = SIGNAL; ctx.fillRect(s.x - w / 2, y + 92, w * clamp(0.18 + local * 0.65 + bp * 0.15), 7);
  });
  line(ctx, SIGNAL, 3, 0.95);
  ctx.beginPath(); ctx.moveTo(330, y); ctx.lineTo(620, y); ctx.moveTo(790, y); ctx.lineTo(1040, y); ctx.moveTo(1220, y); ctx.lineTo(1490, y); ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const u = ((lt * 0.42 + i / 7) % 1);
    const x = 330 + u * 1160;
    spark(ctx, x, y, 4, 0.8 + bp);
  }
  display(ctx, 62, BONE, 800); ctx.fillText('FACTORY / SIGNAL ROUTE', 112, 890);
  mono(ctx, 22, ASH); ctx.fillText('PRESSURE', 112, 938); ctx.fillText('012.7', 288, 938);
  ctx.fillStyle = SIGNAL; ctx.fillRect(410, 922, 420 * clamp(rms * 1.35), 12);
  ctx.fillStyle = ASH; ctx.fillRect(410 + 420 * clamp(rms * 1.35), 922, 420 * (1 - clamp(rms * 1.35)), 12);
  footer(ctx, 'FIG. 04 / SPECTRAL PROCESSING', 'NEXT: TITLE LOCK', true);
  ctx.restore();
}

/** Title lock: two hard hits build the name from the signal line. */
export function pdoomTitle(ctx: Ctx, t: number) {
  const lt = t - 21.638;
  const beat = beatAt(t);
  const k = pulse('kick', t, 16, 0.2);
  fill(ctx, INK);
  grid(ctx, 0, 0, 1, true);
  cropMarks(ctx, BONE, 0.48);
  const p1 = smooth(invLerp(0, 0.5, lt));
  const p2 = smooth(invLerp(0.6, 1.15, lt));
  const p3 = smooth(invLerp(1.2, 2.0, lt));
  const p4 = smooth(invLerp(2.05, 3.0, lt));
  line(ctx, SIGNAL, 4, 0.95);
  ctx.beginPath(); ctx.moveTo(160, 814); ctx.lineTo(160 + 1320 * p4, 814); ctx.stroke();
  spark(ctx, 160 + 1320 * p4, 814, 5, 1 + k);
  mono(ctx, 18, ASH); ctx.fillText(`LOCK / ${String(beat.i + 1).padStart(3, '0')}`, 160, 164);
  ctx.textAlign = 'right'; ctx.fillText('RAINBOW FACTORY / OPENING REEL', W - 160, 164); ctx.textAlign = 'left';
  display(ctx, 190, BONE, 900); ctx.globalAlpha = p1; ctx.fillText('RAINBOW', 160, 465); ctx.globalAlpha = 1;
  display(ctx, 190, SIGNAL, 900); ctx.globalAlpha = p2; ctx.fillText('FACTORY', 160, 660); ctx.globalAlpha = 1;
  mono(ctx, 28, BONE); ctx.globalAlpha = p3; ctx.fillText('A SPECTRAL SIGNAL IS A MACHINE WITH A MEMORY.', 164, 908); ctx.globalAlpha = 1;
  mono(ctx, 22, ASH); ctx.globalAlpha = p4; ctx.fillText('calibration complete / proceed to vocal channel', 164, 956); ctx.globalAlpha = 1;
  if (k > 0.05) { fill(ctx, `rgba(255,77,18,${k * 0.08})`); }
}

/** Continuous opening pass: the camera travels through one signal instead of changing static plates. */
export function pdoomPrologue(ctx: Ctx, t: number) {
  const e = liveEnergy(t);
  const hit = Math.max(liveHit(t), pulse('kick', t, 22, 0.08) * 0.75, beatPulse(t, 18) * 0.18);
  const beam = smooth(invLerp(0.45, 3.5, t));
  const route = smooth(invLerp(2.8, 15.8, t));
  const lock = smooth(invLerp(14.8, 21.4, t));
  const title = smooth(invLerp(20.7, 27.25, t));
  const exit = smooth(invLerp(27.35, 27.7875, t));
  const drift = ease.inOutCubic(invLerp(0, 27.7875, t));
  const cx = 340 + 730 * drift + Math.sin(t * 0.37) * 46;
  const cy = 550 + Math.sin(t * 0.51) * 52 - 30 * route;
  const zoom = 1 + 0.08 * drift + 0.045 * hit + 0.018 * e;
  const sx = Math.sin(t * 0.83) * 20 + (hash2(Math.floor(t * 24), 1) - 0.5) * hit * 12;
  const sy = Math.cos(t * 0.61) * 13 + (hash2(Math.floor(t * 24), 2) - 0.5) * hit * 8;

  fill(ctx, INK);
  ctx.save();
  ctx.translate(W / 2 + sx, H / 2 + sy);
  ctx.rotate(Math.sin(t * 0.22) * 0.012 + hit * 0.004);
  ctx.scale(zoom, zoom);
  ctx.translate(-W / 2 - (drift - 0.5) * 240, -H / 2);
  grid(ctx, Math.sin(t * 0.2) * 18, Math.cos(t * 0.17) * 12, 1, true);
  cropMarks(ctx, BONE, 0.36 + 0.12 * route);

  mono(ctx, 18, ASH); ctx.fillText('SIGNAL BLOOM / CONTINUOUS CALIBRATION', 112, 118);
  ctx.textAlign = 'right'; ctx.fillText('AUDIO-LOCK ' + String(Math.round(e * 100)).padStart(3, '0'), W - 112, 118); ctx.textAlign = 'left';
  line(ctx, BONE, 1, 0.35); ctx.beginPath(); ctx.moveTo(112, 148); ctx.lineTo(W - 112, 148); ctx.stroke();

  const px = cx, py = cy;
  line(ctx, SIGNAL, 3 + 4 * hit, 0.75 + 0.2 * hit);
  ctx.beginPath(); ctx.moveTo(-120, py + 34);
  for (let i = 0; i <= 80; i++) {
    const u = i / 80; const x = -120 + u * (px + 170); const y = py + 34 - u * 30 + Math.sin(u * 16 + t * 2.4) * (12 + 50 * route) * u;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const glow = 0.35 + 0.65 * beam + 0.8 * hit;
  prism(ctx, px, py, 0.72 + 0.12 * route + 0.05 * hit, Math.sin(t * 0.42) * 0.05 + hit * 0.04, 0.45 + 0.5 * beam);
  spark(ctx, px + 20, py + 8, 5 + 4 * hit, glow);

  for (let i = 0; i < 7; i++) {
    const color = RAINBOW[i % RAINBOW.length];
    const y0 = py + 8 + (i - 3) * 5;
    const y1 = 220 + i * 86 + Math.sin(t * 0.9 + i) * 28;
    const endX = lerp(px + 80, W + 140, beam);
    line(ctx, color, 2.5 + 2 * hit, 0.12 + 0.8 * beam);
    ctx.beginPath(); ctx.moveTo(px + 36, y0); ctx.bezierCurveTo(px + 300, y0 - 80 + i * 18, endX - 280, y1 + 90, endX, y1); ctx.stroke();
  }

  if (route > 0.05) {
    const nodes = [
      [470, 690], [760, 430], [1050, 690], [1360, 420], [1620, 650],
    ] as const;
    line(ctx, BONE, 1.5, 0.18 + 0.2 * route);
    for (let i = 0; i < nodes.length - 1; i++) {
      const [x0, y0] = nodes[i], [x1, y1] = nodes[i + 1];
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.beginPath(); ctx.arc(x0, y0, 20 + 10 * Math.sin(t + i), 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = i === 2 ? SIGNAL : BONE; ctx.globalAlpha = i === 2 ? 0.9 : 0.45; ctx.fillRect(x0 - 5, y0 - 5, 10, 10);
      mono(ctx, 15, i === 2 ? SIGNAL : ASH); ctx.globalAlpha = route; ctx.fillText('NODE ' + String(i + 1).padStart(2, '0'), x0 + 28, y0 - 26);
    }
    ctx.globalAlpha = 1;
    const scan = 430 + ((t * 260) % 1250); line(ctx, SIGNAL, 2, 0.55 + 0.2 * hit); ctx.beginPath(); ctx.moveTo(scan, 330); ctx.lineTo(scan, 820); ctx.stroke(); spark(ctx, scan, 585, 4 + 3 * hit, 0.8 + hit);
  }

  if (lock > 0.02) {
    ctx.save(); ctx.globalAlpha = lock;
    ctx.translate(1080, 560); ctx.rotate(-0.04 + Math.sin(t * 0.4) * 0.02);
    ctx.strokeStyle = BONE; ctx.lineWidth = 2; ctx.strokeRect(-420, -170, 840, 340);
    for (let i = 0; i < 6; i++) { line(ctx, i === 3 ? SIGNAL : BONE, i === 3 ? 4 : 1, i === 3 ? 0.9 : 0.25); ctx.beginPath(); ctx.moveTo(-360, -100 + i * 42); ctx.lineTo(350, -100 + i * 42); ctx.stroke(); }
    ctx.restore();
  }

  if (title > 0.01) {
    ctx.save(); ctx.globalAlpha = title; ctx.translate(190, 760);
    const wobble = (1 - title) * 30 + hit * 12;
    display(ctx, 164, BONE, 900); ctx.save(); ctx.beginPath(); ctx.rect(0, -190, 1500 * title, 230); ctx.clip();
    ctx.fillStyle = rainbowStripes(ctx, -30, 20, RAINBOW, true, 0, 1460); ctx.fillText('RAINBOW', Math.sin(t * 0.5) * wobble, 0); ctx.restore();
    display(ctx, 164, SIGNAL, 900); ctx.globalAlpha = title * (0.55 + 0.45 * lock); ctx.fillText('FACTORY', 20 + Math.sin(t * 0.7) * wobble, 170); ctx.restore();
    mono(ctx, 24, ASH); ctx.globalAlpha = title * 0.85; ctx.fillText('THE SIGNAL IS A MACHINE WITH A MEMORY.', 194, 1000); ctx.globalAlpha = 1;
  }

  const meter = clamp(0.12 + 0.62 * e + 0.18 * hit);
  mono(ctx, 17, ASH); ctx.fillText('ENERGY', 112, 962); line(ctx, BONE, 1, 0.3); ctx.beginPath(); ctx.moveTo(210, 956); ctx.lineTo(650, 956); ctx.stroke(); ctx.fillStyle = SIGNAL; ctx.fillRect(210, 951, 440 * meter, 10);
  ctx.restore();
  if (hit > 0.55) { fill(ctx, 'rgba(255,255,255,' + Math.min(0.16, hit * 0.12) + ')'); }
  if (exit > 0) { fill(ctx, 'rgba(255,255,255,' + exit + ')'); }
}
