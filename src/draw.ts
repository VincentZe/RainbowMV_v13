// Shared drawing primitives.
import { W, H, RAINBOW, hash2, rgba, clamp } from './util';

export type Ctx = CanvasRenderingContext2D;

export const FONT_DISPLAY = 'Bahnschrift, "Arial Narrow", Impact, sans-serif';
export const FONT_MONO = 'Consolas, "Cascadia Mono", monospace';
export const FONT_ROUND = '"Segoe UI Black", "Arial Black", sans-serif';

export function font(ctx: Ctx, size: number, weight = 700, family = FONT_DISPLAY, stretch: CanvasFontStretch = 'normal') {
  ctx.font = `${weight} ${size}px ${family}`;
  (ctx as any).fontStretch = stretch;
}

export function fillBg(ctx: Ctx, color: string | CanvasGradient) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
}

export function vGradient(ctx: Ctx, stops: [number, string][], y0 = 0, y1 = H) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

/** Hard-stop rainbow stripes as a vertical gradient between y0 and y1. */
export function rainbowStripes(ctx: Ctx, y0: number, y1: number, colors = RAINBOW, horizontal = false, x0 = 0, x1 = 0) {
  const g = horizontal ? ctx.createLinearGradient(x0, 0, x1, 0) : ctx.createLinearGradient(0, y0, 0, y1);
  const n = colors.length;
  colors.forEach((c, i) => { g.addColorStop(i / n, c); g.addColorStop((i + 1) / n - 0.0001, c); });
  return g;
}

/** A puffy cloud: flat-ish bottom, bumps on top. (x,y) = bottom centre. */
export function cloud(ctx: Ctx, x: number, y: number, w: number, seed: number, fill: string, shade?: string) {
  const n = 5 + Math.floor(hash2(seed, 1) * 3);
  const bumps: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const edge = Math.sin(u * Math.PI);
    const r = w * (0.12 + 0.16 * edge) * (0.8 + 0.4 * hash2(seed, i + 7));
    bumps.push([x - w / 2 + u * w, y - r * 0.55 - edge * w * 0.08, r]);
  }
  const draw = (dy: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [bx, by, r] of bumps) { ctx.moveTo(bx + r, by + dy); ctx.arc(bx, by + dy, r, 0, Math.PI * 2); }
    ctx.rect(x - w / 2 + w * 0.06, y - w * 0.12 + dy, w * 0.88, w * 0.12);
    ctx.fill();
  };
  if (shade) draw(w * 0.035, shade);
  draw(0, fill);
}

/** Gear outline / fill. */
export function gear(ctx: Ctx, x: number, y: number, r: number, teeth: number, angle: number, opts: { stroke?: string; fill?: string; lw?: number; hole?: number }) {
  const tooth = r * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.25) / teeth) * Math.PI * 2;
    const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
    const a3 = ((i + 0.75) / teeth) * Math.PI * 2;
    const p = (a: number, rr: number) => [Math.cos(a) * rr, Math.sin(a) * rr] as const;
    const pts = [p(a0, r), p(a1, r + tooth), p(a2, r + tooth), p(a3, r)];
    pts.forEach(([px, py], k) => (i === 0 && k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  }
  ctx.closePath();
  const hole = opts.hole ?? 0.3;
  ctx.moveTo(r * hole, 0);
  ctx.arc(0, 0, r * hole, 0, Math.PI * 2, true);
  if (opts.fill) { ctx.fillStyle = opts.fill; ctx.fill('evenodd'); }
  if (opts.stroke) {
    ctx.strokeStyle = opts.stroke; ctx.lineWidth = opts.lw ?? 2; ctx.stroke();
    // spokes
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * r * hole, Math.sin(a) * r * hole);
      ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
    }
    ctx.moveTo(r * 0.78, 0); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Stylised wing (pegasus): a fan of 4 feather lobes. Points right; mirror with scale(-1,1). */
export function wing(ctx: Ctx, x: number, y: number, s: number, spread: number, fill: string, stroke?: string, lw = 4) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const a = -0.9 + (i / (n - 1)) * 0.9 * spread;
    const len = 100 - i * 14;
    const tipX = Math.cos(a) * len, tipY = Math.sin(a) * len;
    const midA = a + 0.18;
    ctx.quadraticCurveTo(Math.cos(midA) * len * 0.8, Math.sin(midA) * len * 0.8 - 6, tipX, tipY);
    ctx.quadraticCurveTo(Math.cos(a + 0.3) * len * 0.55, Math.sin(a + 0.3) * len * 0.55, Math.cos(a + 0.35) * len * 0.45, Math.sin(a + 0.35) * len * 0.45);
  }
  ctx.quadraticCurveTo(30, 40, 0, 20);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw / s; ctx.lineJoin = 'round'; ctx.stroke(); }
  ctx.restore();
}

/** Text with an RGB split (for slams). amount in px. */
export function splitText(ctx: Ctx, text: string, x: number, y: number, amount: number, fill: string | CanvasGradient) {
  if (amount > 0.5) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(amount / 20) * 0.8;
    ctx.fillStyle = '#ff0040'; ctx.fillText(text, x - amount, y);
    ctx.fillStyle = '#00e0ff'; ctx.fillText(text, x + amount, y);
    ctx.restore();
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

/** Small mono caption with a leader line. */
export function label(ctx: Ctx, x: number, y: number, tx: number, ty: number, text: string, color: string, alpha = 1, size = 22) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.lineTo(tx + (tx > x ? 30 : -30), ty); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  font(ctx, size, 400, FONT_MONO);
  ctx.textAlign = tx > x ? 'left' : 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, tx + (tx > x ? 38 : -38), ty);
  ctx.restore();
}

/** Typewriter: first n characters of text by progress. */
export const typed = (text: string, p: number) => text.slice(0, Math.floor(clamp(p) * text.length + 0.0001));

/** Sparkle (4-point star). */
export function sparkle(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

/** Hazard stripes band. */
export function hazard(ctx: Ctx, x: number, y: number, w: number, h: number, offset: number, a = '#ffd23a', b = '#1a1018') {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = b; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = a;
  const s = h * 1.2;
  for (let i = -2; i < w / s + 4; i++) {
    const px = x + i * s * 2 + (offset % (s * 2));
    ctx.beginPath();
    ctx.moveTo(px, y + h); ctx.lineTo(px + s, y + h); ctx.lineTo(px + s + h, y); ctx.lineTo(px + h, y);
    ctx.fill();
  }
  ctx.restore();
}

export function glowLine(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color: string, width: number, glow = 1) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  for (const [k, a] of [[8, 0.06], [4, 0.12], [2, 0.25]] as const) {
    ctx.strokeStyle = rgba(color, a * glow);
    ctx.lineWidth = width * k;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.restore();
}

/** Deterministic camera shake offset. */
export function shake(t: number, amp: number): [number, number] {
  if (amp <= 0.01) return [0, 0];
  const f = Math.floor(t * 60);
  return [(hash2(f, 11) - 0.5) * 2 * amp, (hash2(f, 23) - 0.5) * 2 * amp];
}

/** Black-figure style pony silhouette, facing right. (x,y) = body centre. phase drives the gallop. */
export function pony(ctx: Ctx, x: number, y: number, s: number, phase: number, color: string, wings = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // legs
  ctx.lineWidth = 12;
  const legs: [number, number][] = [[-45, 0], [-30, 1.6], [38, 3.1], [52, 4.7]];
  for (const [lx, off] of legs) {
    const a = Math.sin(phase + off) * 0.55;
    const kx = lx + Math.sin(a) * 34, ky = 20 + Math.cos(a) * 34;
    const b = a + Math.max(0, Math.sin(phase + off + 1)) * 0.9 * (lx > 0 ? -1 : 1);
    ctx.beginPath(); ctx.moveTo(lx, 14); ctx.lineTo(kx, ky); ctx.lineTo(kx + Math.sin(b) * 32, ky + Math.cos(b) * 32); ctx.stroke();
  }
  // tail
  ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(-64, -12); ctx.quadraticCurveTo(-110, -20 + Math.sin(phase) * 10, -120, 34); ctx.stroke();
  // body + neck + head
  ctx.beginPath(); ctx.ellipse(0, 0, 72, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(34, -20); ctx.lineTo(70, -78); ctx.lineTo(96, -66); ctx.lineTo(66, 6); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(98, -76, 32, 21, 0.45, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(82, -92); ctx.lineTo(80, -118); ctx.lineTo(96, -96); ctx.fill(); // ear
  // mane spikes
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(52 + i * 8, -50 - i * 10); ctx.lineTo(36 + i * 8, -52 - i * 12); ctx.lineTo(58 + i * 8, -62 - i * 10); ctx.fill();
  }
  if (wings) wing(ctx, -6, -26, 1.05, 0.85 + 0.25 * Math.sin(phase * 0.5), color);
  ctx.restore();
}

/** Greek-key (meander) band. */
export function meander(ctx: Ctx, x0: number, x1: number, y: number, h: number, color: string, offset = 0) {
  const u = h * 1.1;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y - 4, x1 - x0, h + 8); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = h * 0.11; ctx.lineJoin = 'miter'; ctx.lineCap = 'square';
  const m = h * 0.12;
  ctx.beginPath();
  for (let x = x0 - u * 2 + (offset % u); x < x1 + u; x += u) {
    ctx.moveTo(x, y + h - m);
    ctx.lineTo(x, y + m);
    ctx.lineTo(x + u * 0.8, y + m);
    ctx.lineTo(x + u * 0.8, y + h * 0.7);
    ctx.lineTo(x + u * 0.3, y + h * 0.7);
    ctx.lineTo(x + u * 0.3, y + h * 0.38);
    ctx.lineTo(x + u * 0.55, y + h * 0.38);
    ctx.moveTo(x, y + h - m); ctx.lineTo(x + u, y + h - m);
  }
  ctx.stroke();
  ctx.restore();
}

/** Simple icon set for posters / dashboard tiles. Centred at (x,y), size s (~radius). */
export function icon(ctx: Ctx, kind: string, x: number, y: number, s: number, color: string, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, s * 0.12); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'sun') {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + t * 0.5;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62); ctx.lineTo(Math.cos(a) * s * 0.9, Math.sin(a) * s * 0.9); ctx.stroke();
    }
  } else if (kind === 'cloud') {
    cloud(ctx, 0, s * 0.4, s * 1.7, 3, color);
  } else if (kind === 'rain' || kind === 'snow') {
    cloud(ctx, 0, s * 0.05, s * 1.5, 4, color);
    for (let i = 0; i < 3; i++) {
      const px = (i - 1) * s * 0.42, py = s * 0.35 + ((t * 2 + i * 0.3) % 1) * s * 0.4;
      if (kind === 'rain') { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - s * 0.08, py + s * 0.22); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(px, py + s * 0.1, s * 0.08, 0, Math.PI * 2); ctx.fill(); }
    }
  } else if (kind === 'wind') {
    for (let i = 0; i < 3; i++) {
      const yy = (i - 1) * s * 0.35;
      ctx.beginPath(); ctx.moveTo(-s * 0.8, yy); ctx.lineTo(s * 0.4, yy); ctx.arc(s * 0.4, yy - s * 0.15, s * 0.15, Math.PI / 2, -Math.PI, true); ctx.stroke();
    }
  } else if (kind === 'rainbow') {
    RAINBOW.forEach((c, i) => {
      ctx.strokeStyle = c; ctx.lineWidth = s * 0.13;
      ctx.beginPath(); ctx.arc(0, s * 0.45, s * (0.9 - i * 0.13), Math.PI, 0); ctx.stroke();
    });
  } else if (kind === 'smile') {
    ctx.lineWidth = s * 0.12;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.85, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(-s * 0.3, -s * 0.2, s * 0.1, 0, Math.PI * 2); ctx.arc(s * 0.3, -s * 0.2, s * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, s * 0.05, s * 0.45, 0.2, Math.PI - 0.2); ctx.stroke();
  } else if (kind === 'wing') {
    wing(ctx, 6, s * 0.2, s * 0.009, 1, color);
    ctx.save(); ctx.scale(-1, 1); wing(ctx, 6, s * 0.2, s * 0.009, 1, color); ctx.restore();
  } else if (kind === 'eye') {
    ctx.lineWidth = s * 0.1;
    ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.9, s, 0); ctx.quadraticCurveTo(0, s * 0.9, -s, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(Math.sin(t * 3) * s * 0.15, 0, s * 0.32, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
