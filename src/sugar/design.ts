import type { Ctx } from '../draw';
import { H, W, hash2, invLerp, lerp, smooth } from '../util';
import { beatAt, feat, liveEnergy, liveHit, pulse } from '../data';

export const ink = '#100d23', pearl = '#fff3cf', red = '#ff354c', gold = '#ffbd47', ice = '#75f6df';
export const silk = [red, '#ff773b', gold, '#9de658', '#23dfc3', '#4791ff', '#ac62ff'];
export const { sin, cos, PI } = Math;
export const tau = 2 * PI;
export const ramp = (a: number, b: number, t: number) => smooth(invLerp(a, b, t));
export const mod = (a: number, b: number) => ((a % b) + b) % b;
export type Point = [number, number];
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
export function paper(c: Ctx, ...colors: string[]) {
  const g = c.createLinearGradient(0, 0, 0, H);
  colors.forEach((v, i) => g.addColorStop(i / Math.max(1, colors.length - 1), v));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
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
const glimmer = new Path2D('M0 -1 Q.06 -.06 .65 0 Q.06 .06 0 1 Q-.06 .06 -.65 0 Q-.06 -.06 0 -1');
export function star(c: Ctx, x: number, y: number, size: number, color: Paint, a = 0) {
  pose(c,x,y,size,a); path(c,glimmer,color); c.restore();
}
export function dust(c: Ctx, s: Sound, velocity = 30, amount = 130) {
  for (let i = 0; i < amount; i++) {
    const z = hash2(i,21), x = mod(hash2(i,5)*2020 - s.t * velocity * (.3 + z),2020)-50;
    const y = mod(hash2(i,7)*1180 + s.t * z * 18,1180)-50;
    if (i % 9 === 0) star(c,x,y,4+z*14+4*sin(i+s.t*4)+5*s.glint, pearl);
    else dot(c,x,y,.6+2*z, i%3 ? '#fff3cf96' : gold);
  }
}

