// Frame composition: scene + lyrics + post (vignette, grain). Shared by preview and export.
import { W, H, hash2 } from './util';
import { sceneAt } from './scenes';
import { drawPdoomLyrics } from './pdoomVerse';
import type { Ctx } from './draw';

let grainTiles: HTMLCanvasElement[] = [];
let vignette: HTMLCanvasElement;

export function initPost() {
  grainTiles = [];
  for (let k = 0; k < 6; k++) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const img = g.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i++) {
      const v = Math.floor(hash2(i, k * 101 + 7) * 255);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grainTiles.push(c);
  }
  vignette = document.createElement('canvas');
  vignette.width = W; vignette.height = H;
  const v = vignette.getContext('2d')!;
  const gr = v.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.05);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,0.55)');
  v.fillStyle = gr; v.fillRect(0, 0, W, H);
}

export function renderFrame(ctx: Ctx, t: number) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const scene = sceneAt(t);
  ctx.save(); scene.draw(ctx, t); ctx.restore();
  ctx.save(); drawPdoomLyrics(ctx, t); ctx.restore();

  // post
  ctx.drawImage(vignette, 0, 0);
  const f = Math.floor(t * 24);
  const tile = grainTiles[f % grainTiles.length];
  const pat = ctx.createPattern(tile, 'repeat')!;
  pat.setTransform(new DOMMatrix().translate(Math.floor(hash2(f, 1) * 256), Math.floor(hash2(f, 2) * 256)));
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  return scene.id;
}
