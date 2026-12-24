// Sung type is part of the sets. Both playback and export use this compositor.
import { W, H, hash2, smooth } from './util';
import { bookStart, snap } from './scenes/elasticRainbow';
import { sceneAt } from './scenes/scenes';
import { cloudCity, tale } from './scenes/storybook';
import { paperCity } from './paperCity';
import type { Plate } from './effects/matchPlates';
import { drawPlate } from './effects/matchFx';
import { drawEdit } from './core/motion';
import { gradePrint } from './colourLoss';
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

export function renderFrame(ctx: Ctx, t: number, plate?: Plate) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const scene = sceneAt(t);
  if (plate) drawPlate(ctx, plate);
  else drawEdit(ctx, scene, t);
  gradePrint(ctx,t);
  const paper = scene.draw === tale || scene.draw === cloudCity || scene.draw === paperCity || scene.id === 'pop-up';
  // post
  let vignetteAlpha=paper ? .13 : .24;
  if(scene.id==='sugar-rotor')vignetteAlpha=.24-.11*smooth((t-63.93)/.45);
  if(scene.id==='city'||scene.id==='decor')vignetteAlpha=.13+.11*smooth((t-72.01)/1.44);
  if(scene.id==='release')vignetteAlpha=.24-.11*smooth((t-snap)/(bookStart-snap));
  if(scene.id==='device')vignetteAlpha=.13+.11*smooth((t-36.07)/.34);
  if(t>219.66)vignetteAlpha-=.11*smooth((t-219.66)/1.7);
  const finish=1-smooth((t-221.9)/2.1);
  ctx.globalAlpha=vignetteAlpha*finish;
  ctx.drawImage(vignette, 0, 0);
  const f = Math.floor(t * 24);
  const tile = grainTiles[f % grainTiles.length];
  const pat = ctx.createPattern(tile, 'repeat')!;
  pat.setTransform(new DOMMatrix().translate(Math.floor(hash2(f, 1) * 256), Math.floor(hash2(f, 2) * 256)));
  ctx.globalCompositeOperation = 'overlay';
  const story=Math.max(
    smooth((t-21.9)/1.5)*(1-smooth((t-35.94)/.39)),
    smooth((t-62.7)/1.85)*(1-smooth((t-72.25)/.72)),
    smooth((t-219.67)/1.73)
  );
  ctx.globalAlpha = 0.055*finish*(1-story);
  ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  return scene.id;
}
