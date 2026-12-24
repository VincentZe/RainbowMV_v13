import type { Ctx } from '../draw';
import { hash2, mixHex, rgba } from '../util';

// Cast iron, polished brass and tinted glass recur on the factory equipment.
export function alloy(ctx: Ctx, x: number, y: number, w: number, h: number) {
  const ramp = ctx.createLinearGradient(x, y, x + w, y + h);
  ramp.addColorStop(0, '#292838');
  ramp.addColorStop(0.22, '#626276');
  ramp.addColorStop(0.33, '#b9a9ac');
  ramp.addColorStop(0.38, '#766874');
  ramp.addColorStop(0.72, '#464252');
  ramp.addColorStop(1, '#211f31');
  return ramp;
}

export function casing(ctx: Ctx, x: number, y: number, w: number, h: number, bevel: number) {
  const shape = new Path2D();
  shape.moveTo(x + bevel, y);
  shape.lineTo(x + w - bevel, y);
  shape.lineTo(x + w, y + bevel);
  shape.lineTo(x + w, y + h - bevel);
  shape.lineTo(x + w - bevel, y + h);
  shape.lineTo(x + bevel, y + h);
  shape.lineTo(x, y + h - bevel);
  shape.lineTo(x, y + bevel);
  shape.closePath();
  const enamel = ctx.createLinearGradient(x, y, x + w * 0.3, y + h);
  enamel.addColorStop(0, '#505669');
  enamel.addColorStop(0.42, '#333646');
  enamel.addColorStop(1, '#201c2c');
  ctx.fillStyle = enamel;
  ctx.fill(shape);
  ctx.strokeStyle = '#a2918f';
  ctx.lineWidth = 2;
  ctx.stroke(shape);
}

export function dial(ctx: Ctx, x: number, y: number, r: number, reading: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.fillStyle = alloy(ctx, -1, -1, 2, 2);
  ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e7d5af';
  ctx.beginPath(); ctx.arc(0, 0, 0.84, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4a3d46'; ctx.lineWidth = 0.032;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI * (0.8 + 1.4 * i / 24);
    const inner = i % 4 === 0 ? 0.57 : 0.69;
    ctx.moveTo(inner * Math.cos(a), inner * Math.sin(a));
    ctx.lineTo(0.77 * Math.cos(a), 0.77 * Math.sin(a));
  }
  ctx.stroke();
  ctx.rotate(Math.PI * (0.8 + 1.4 * reading));
  ctx.fillStyle = '#963e42';
  ctx.beginPath(); ctx.moveTo(-0.18, -0.06); ctx.lineTo(0.72, 0); ctx.lineTo(-0.18, 0.06); ctx.fill();
  ctx.fillStyle = '#292536'; ctx.beginPath(); ctx.arc(0, 0, 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function tank(ctx: Ctx, x: number, top: number, r: number, height: number, level: number, color: string, t: number) {
  ctx.save();
  ctx.translate(x, top);
  ctx.scale(r, height);
  const glass = ctx.createLinearGradient(-1, 0, 1, 0);
  glass.addColorStop(0, '#181625');
  glass.addColorStop(0.22, '#66586a');
  glass.addColorStop(0.36, '#343044');
  glass.addColorStop(0.8, '#211c2d');
  glass.addColorStop(1, '#585161');
  ctx.fillStyle = glass;
  ctx.fillRect(-1, 0, 2, 1);
  const liquid = ctx.createLinearGradient(-1, 0, 1, 0);
  liquid.addColorStop(0, mixHex(color, '#21152d', 0.65));
  liquid.addColorStop(0.32, color);
  liquid.addColorStop(0.88, mixHex(color, '#171323', 0.45));
  liquid.addColorStop(1, color);
  ctx.fillStyle = liquid; ctx.fillRect(-0.94, 1 - level, 1.88, level);
  ctx.fillStyle = mixHex(color, '#fff4db', 0.52);
  ctx.beginPath(); ctx.ellipse(0, 1 - level, 0.94, 0.022, 0, 0, 2 * Math.PI); ctx.fill();
  ctx.fillStyle = 'rgba(255,247,233,0.34)';
  ctx.fillRect(-0.64, 0.05, 0.065, 0.88); ctx.fillRect(-0.53, 0.05, 0.022, 0.88);
  if (r > 20) {
    for (let i = 0; i < 11; i++) {
      ctx.fillRect(0.75 - (i % 2) * 0.09, 0.15 + i * 0.063, 0.16 + (i % 2) * 0.09, 0.006);
      const bubble = (hash2(i, 23) + t * 0.2) % 1;
      ctx.beginPath();
      ctx.ellipse(hash2(i, 32) * 1.4 - 0.7, 0.97 - bubble * (level - 0.05), 0.014, 0.006, 0, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  ctx.fillStyle = alloy(ctx, -1, 0, 2, 0);
  for (const band of [0, 0.91]) {
    ctx.fillRect(-1.1, band, 2.2, 0.09);
    ctx.fillStyle = '#c9a785'; ctx.fillRect(-1.1, band + 0.015, 2.2, 0.009);
    ctx.fillStyle = alloy(ctx, -1, 0, 2, 0);
  }
  ctx.fillRect(-0.66, -0.09, 1.32, 0.09);
  ctx.fillRect(-0.19, -0.26, 0.38, 0.18);
  ctx.restore();
}

// A row of fluted arches, backlit through wired glass. The gate moves in front of it.
let gallery: HTMLCanvasElement | undefined;
export function foundryWall(ctx: Ctx) {
  if (!gallery) {
    gallery = document.createElement('canvas');
    gallery.width = 1920;
    gallery.height = 840;
    const g = gallery.getContext('2d')!;
    for (let bay = 0; bay < 6; bay++) {
      const x = bay * 328 - 30;
      const window = new Path2D();
      window.moveTo(x, 805); window.lineTo(x, 450);
      window.arc(x + 138, 450, 138, Math.PI, 2 * Math.PI);
      window.lineTo(x + 276, 805); window.closePath();
      const haze = g.createLinearGradient(x, 300, x + 90, 805);
      haze.addColorStop(0, '#242436'); haze.addColorStop(0.45, '#413546'); haze.addColorStop(1, '#82525c');
      g.fillStyle = haze; g.fill(window);
      g.save(); g.clip(window);
      g.fillStyle = '#302637';
      for (let i = 0; i < 9; i++) {
        const top = 545 + hash2(bay, i) * 210;
        g.fillRect(x + i * 37, top, 12 + (i % 3) * 8, 810 - top);
      }
      g.strokeStyle = '#221d2d'; g.lineWidth = 5; g.beginPath();
      for (let i = 1; i < 6; i++) { g.moveTo(x + i * 46, 300); g.lineTo(x + i * 46, 805); }
      for (let y = 450; y < 806; y += 66) { g.moveTo(x, y); g.lineTo(x + 276, y); }
      g.stroke(); g.restore();
      g.strokeStyle = '#63515c'; g.lineWidth = 5; g.stroke(window);
      g.fillStyle = '#4a3c49'; g.fillRect(x + 290, 245, 5, 570);
      g.fillRect(x + 301, 225, 3, 590);
    }
  }
  ctx.drawImage(gallery, 0, 0);
}

export function radialTicks(ctx: Ctx, r: number, count: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count;
    const inner = r - (i % 5 === 0 ? 14 : 6);
    ctx.moveTo(inner * Math.cos(a), inner * Math.sin(a));
    ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  ctx.stroke(); ctx.restore();
}

export function lightPool(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, strength: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(w, h);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, rgba(color, strength));
  light.addColorStop(0.55, rgba(color, strength * 0.45));
  light.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = light; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
}
