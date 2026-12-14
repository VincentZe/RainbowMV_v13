import { Ctx, FONT_MONO, font } from './draw';
import { sceneAt, type Scene } from './scenes';
import { U } from './scenes3';
import { cloudCutout } from './storybook';
import { W, H, clamp, lerp, smooth, hash2 } from './util';

// Limit a moving crop by the rotated frame's half-extents. No previous frame
// is needed to fill the corners, even when seeking into a whip pan.
export function camera(c: Ctx, zoom: number, x = 960, y = 540, roll = 0) {
  const co = Math.abs(Math.cos(roll)), si = Math.abs(Math.sin(roll));
  const dx = 960 * co + 540 * si, dy = 540 * co + 960 * si;
  const z = Math.max(zoom, dx / 960, dy / 540);
  c.translate(960, 540); c.rotate(roll); c.scale(z, z);
  c.translate(-clamp(x, dx / z, W - dx / z), -clamp(y, dy / z, H - dy / z));
}

function shot(c: Ctx, scene: Scene, t: number) {
  const a = t - scene.start;
  c.save();
  if (scene.id==='pistons') {
    const close=smooth(a/.62), drop=smooth((a-.59)/.17);
    camera(c,1.3+close*.84+.56*drop, 1160+426*close, 531+224*drop, .079-.128*close+.15*drop);
  }
  scene.draw(c, t);
  c.restore();
}

type Wipe = 'cloud' | 'iris' | 'slats';
const edits: [number, number, Wipe][] = [
  [U.gate, 0.105, 'slats'],
  [U.seq, 0.12, 'slats'], [U.reactor, 0.20, 'iris'],
];

// Draw the incoming set through a moving matte, then paint the leading edge
// in front of both sets.
export function drawEdit(c: Ctx, current: Scene, t: number) {
  const edit = edits.find(([cut, radius]) => Math.abs(t - cut) < radius);
  if (!edit) { shot(c, current, t); return; }
  const [cut, half, kind] = edit;
  const p = smooth((t - cut + half) / (2 * half));
  const before = sceneAt(cut - 0.001), after = sceneAt(cut);
  const path = new Path2D();
  const x = lerp(W + 550, -550, p);
  const radius = 1370 * p;
  const edges: number[] = [];
  if (kind === 'iris') {
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + p * 0.95;
      path.lineTo(960 + radius * Math.cos(a), 540 + radius * Math.sin(a));
    }
    path.closePath();
  } else if (kind === 'slats') {
    for (let j = 0; j < 6; j++) {
      const e = lerp(-155, W + 160, smooth((p - 0.045 * j) / 0.775));
      edges.push(e); path.rect(0, j * 180, Math.max(0, e), 181);
    }
  } else {
    path.moveTo(x + 160, 0); path.lineTo(W + 860, 0); path.lineTo(W + 860, H); path.lineTo(x - 160, H); path.closePath();
  }
  // Keep both travelling sets moving while the ring passes the lens.
  const moving=kind==='iris';
  shot(c, before, moving?t:Math.min(t, cut - 0.001));
  c.save(); c.clip(path); shot(c, after, moving?t:Math.max(t, cut)); c.restore();
  c.save();
  if (kind === 'cloud') {
    for (let j = -1; j < 8; j++) {
      const y = j * 180 + 30;
      cloudCutout(c, x + 160 - y * 0.296 + 58 * Math.sin(j + p * 5), y,
        1.7 + 0.43 * hash2(j, 8), j % 2 ? '#fff5e7' : '#fffcf0', '#efcce0');
    }
  } else if (kind === 'iris') {
    c.globalAlpha = smooth(p / 0.12);
    for (const [width, color] of [[82, '#0c171e'], [58, '#374e5a'], [42, '#142632'], [6, '#98eff5']] as const) {
      c.strokeStyle = color; c.lineWidth = width; c.stroke(path);
    }
    c.strokeStyle = '#ff531c'; c.lineWidth = 18; c.setLineDash([49, 110]); c.lineDashOffset = p * 270; c.stroke(path);
  } else if (kind === 'slats') {
    edges.forEach((e, j) => {
      c.fillStyle = '#0b1822'; c.fillRect(e - 80, j * 180, 116, 181);
      c.fillStyle = j % 3 ? '#97e8ea' : '#ff551b'; c.fillRect(e + 20, j * 180, 11, 178);
      font(c, 34, 700, FONT_MONO); c.textAlign = 'center'; c.fillText(`0${j + 1}`, e - 29, j * 180 + 104);
    });
  }
  c.restore();
}
