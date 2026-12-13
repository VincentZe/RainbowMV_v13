import type { Ctx } from '../draw';
import { invLerp, smooth } from '../util';
import { beatAt, feat, liveEnergy, liveHit, pulse } from '../data';

export { six as silk } from '../spectrum';
export const { sin, cos, PI } = Math;
export const tau = 2 * PI;
export const ramp = (a: number, b: number, t: number) => smooth(invLerp(a, b, t));
export const mod = (a: number, b: number) => ((a % b) + b) % b;
export type Paint = string | CanvasGradient;

export function sound(t: number) {
  const { i, phase } = beatAt(t);
  // Keep small, fast transients in the highlights, not in the camera.
  const body = (liveEnergy(t - .055) + 2 * liveEnergy(t) + liveEnergy(t + .055)) / 4;
  return { t, beat: i + phase, body, kick: pulse('kick', t, 9, .48),
    glint: Math.max(liveHit(t), pulse('snare', t, 11, .45)), air: feat('high', t) };
}
export type Sound = ReturnType<typeof sound>;

export function pose(c: Ctx, x: number, y: number, z = 1, a = 0) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z);
}
export function dot(c: Ctx, x: number, y: number, r: number, fill: Paint, ry = r) {
  c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, tau); c.fill();
}
export function ring(c: Ctx, x: number, y: number, r: number, color: Paint, w: number) {
  c.lineWidth = w; c.strokeStyle = color; c.beginPath(); c.arc(x, y, r, 0, tau); c.stroke();
}
export function path(c: Ctx, shape: string | Path2D, color: Paint, w = 0) {
  const p = typeof shape === 'string' ? new Path2D(shape) : shape;
  if (w) { c.lineWidth = w; c.strokeStyle = color; c.stroke(p); }
  else { c.fillStyle = color; c.fill(p); }
}
export function ray(c: Ctx, x: number, y: number, u: number, v: number, color: Paint, w = 2) {
  c.lineWidth = w; c.strokeStyle = color; c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.stroke();
}

