import type { Ctx } from '../draw';
import type { Scene } from '../scenes/scenes';
import { W, H, clamp, smooth } from '../util';

// Limit a moving crop by the rotated frame's half-extents. No previous frame
// is needed to fill the corners, even when seeking into a whip pan.
export function camera(c: Ctx, zoom: number, x = 960, y = 540, roll = 0) {
  const co = Math.abs(Math.cos(roll)), si = Math.abs(Math.sin(roll));
  const dx = 960 * co + 540 * si, dy = 540 * co + 960 * si;
  const z = Math.max(zoom, dx / 960, dy / 540);
  c.translate(960, 540); c.rotate(roll); c.scale(z, z);
  c.translate(-clamp(x, dx / z, W - dx / z), -clamp(y, dy / z, H - dy / z));
}

export function drawEdit(c: Ctx, scene: Scene, t: number) {
  const a = t - scene.start;
  c.save();
  if (scene.id==='pistons') {
    const close=smooth(a/.62), drop=smooth((a-.59)/.17);
    camera(c,1.3+close*.84+.56*drop, 1160+426*close, 531+224*drop, .079-.128*close+.15*drop);
  }
  scene.draw(c, t);
  c.restore();
}
