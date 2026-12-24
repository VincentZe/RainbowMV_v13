// Machine section and the two arrangements of the chorus.
import { W, hash2 } from '../util';
import { strike } from '../rhythm';
import { Ctx, FONT_MONO, font, fillBg, shake, hazard } from '../draw';
import type { Scene } from './scenes';
import { alloy, casing, dial, foundryWall } from '../studio/factoryArt';
import { strip } from '../effects/celluloid';
import { bridge, clearPaper, inspectionStart } from '../return/path';
import { pressLine } from '../pressLine';
import { arena } from '../arena';
import { forge } from '../forge';
import { reactor } from '../reactor';
import { lithography } from '../lithography';
import { compute } from '../compute';
import { handover } from '../lithography/silicon';
import { coda } from './coda';
import { type, six } from '../spectrum';

export const U = {
  hall: 87.7475, gate: 94.467, derail: 112.3465, seq: 124.65,
  reactor: bridge, vortex: 136.95, reprise: 149.25, chorus: 161.5445, outro: 186.1435, end: 233.25,
};

// =====================================================================
// The sixth ram stalls after the guide roller loses the violet strip.
// =====================================================================
function pistons(ctx: Ctx, t: number) {
  fillBg(ctx, '#120a1a');
  const b = strike('kick',t), k=b.hit;
  const head=Math.ceil(b.travel);
  const [sx, sy] = shake(t, 10 * k);
  ctx.save(); ctx.translate(sx, sy);
  ctx.save(); ctx.globalAlpha = 0.46; foundryWall(ctx); ctx.restore();
  casing(ctx, 60, 25, W - 120, 96, 18);
  casing(ctx, 60, 895, W - 120, 116, 18);
  hazard(ctx, 0, 930, W, 60, t * 120);
  ctx.save(); ctx.translate(960,776);
  strip(ctx,t,(strike('kick',t-0.089).travel-strike('kick',U.derail).travel)*622,0.493,true); ctx.restore();
  const n = 6, pw = 218, gap = 88, x0 = (W - (n * pw + (n - 1) * gap)) / 2;
  const cycle = head-Math.floor(strike('kick',115.27).travel)-1;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (pw + gap);
    const fault=i===5, fire=!fault && (cycle===i || cycle+1===i);
    const ext = fault ? 0 : fire ? 0.06+0.85*k : 0.06;
    casing(ctx, x, 60, pw, 300, 21);
    dial(ctx, x + pw / 2, 170, 65, fault?0:0.21 + ext * 0.65);
    for (let fin = 0; fin < 4; fin++) {
      ctx.fillStyle = '#191823'; ctx.fillRect(x + 28, 254 + fin * 11, pw - 56, 6);
    }
    ctx.fillStyle = fault?'#ff4429':six[i]; ctx.fillRect(x + 20, 310, pw - 40, 16);
    font(ctx, 23, 700, FONT_MONO); ctx.textAlign = 'center'; ctx.fillStyle = fire || fault ? '#ff7d35' : '#c2dbe1';
    ctx.fillText(`CP - 0${i + 1}`, x + pw / 2, 94);
    const rodLen = fault ? 50 : 140 + ext * 420;
    ctx.fillStyle = alloy(ctx, x + pw / 2 - 28, 360, 56, 0); ctx.fillRect(x + pw / 2 - 28, 360, 56, rodLen);
    casing(ctx, x + pw / 2 - 42, 348, 84, 37, 6);
    ctx.fillStyle = fault ? '#49485d' : six[i];
    ctx.fillRect(x - 10, 360 + rodLen, pw + 20, 60);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 10, 360 + rodLen + 44, pw + 20, 16);
    if(fault) {
      ctx.fillStyle='#ff4429';ctx.fillRect(x-8,486,pw+16,110);
      type(ctx,'OFF',x+pw/2,541,155+34*k,69,'#090d13');
    }
    if (fire && b.age>=0 && b.age<0.24) {
      const u = b.age / 0.24;
      ctx.save(); ctx.translate(x + pw / 2, 895); ctx.globalAlpha = 1 - u;
      for (let s = 0; s < 17; s++) {
        const a = Math.PI * (0.06 + hash2(i + head, s) * 0.88), r = 88 + u * (106 + 180 * hash2(s, 1));
        ctx.strokeStyle = s % 2 ? '#ff7733' : '#ffefba'; ctx.lineWidth = 2 + s % 3;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, -Math.sin(a) * r + 123 * u * u);
        ctx.lineTo(Math.cos(a) * (r + 38), -Math.sin(a) * (r + 38) + 123 * u * u); ctx.stroke();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

export const SCENES3: Scene[] = [
  { id: 'hall', start: U.hall, end: U.gate, draw: reactor },
  { id: 'fold', start: U.gate, end: 100.041, draw: forge },
  { id: 'glaze', start: 100.041, end: 106.209, draw: forge },
  { id: 'forge', start: 106.209, end: U.derail, draw: forge },
  { id: 'intake', start: U.derail, end: 113.121, draw: pressLine },
  { id: 'splitter', start: 113.121, end: 113.891, draw: pressLine },
  { id: 'derail', start: 113.891, end: 115.428, draw: pressLine },
  { id: 'pistons', start: 115.428, end: 116.182, draw: pistons },
  { id: 'letterpress', start: 116.182, end: inspectionStart, draw: pressLine },
  { id: 'inspection', start: inspectionStart, end: clearPaper, draw: pressLine },
  { id: 'return', start: clearPaper, end: U.seq, draw: reactor },
  { id: 'colour-track', start: U.seq, end: U.reactor, draw: reactor },
  { id: 'reactor', start: U.reactor, end: U.vortex, draw: reactor },
  { id: 'vortex', start: U.vortex, end: 143.1, draw: reactor },
  { id: 'shift', start: 143.1, end: U.reprise, draw: reactor },
  { id: 'dry-pluck', start: U.reprise, end: 152.318, draw: arena },
  { id: 'colosseum', start: 152.318, end: 155.02, draw: arena },
  { id: 'stellarator', start: 155.02, end: 158.482, draw: arena },
  { id: 'zero-field', start: 158.482, end: U.chorus, draw: arena },
  { id: 'voice-1', start: U.chorus, end: 167.741, draw: arena },
  { id: 'voice-2', start: 167.741, end: 174.01, draw: arena },
  { id: 'voice-3', start: 174.01, end: 180.069, draw: arena },
  { id: 'voice-4', start: 180.069, end: 186.44, draw: arena },
  { id: 'optics', start: 186.44, end: 193.835, draw: lithography },
  { id: 'exposure', start: 193.835, end: 201.508, draw: lithography },
  { id: 'wafer', start: 201.508, end: handover, draw: lithography },
  { id: 'chip-package', start: handover, end: 206.708, draw: compute },
  { id: 'server', start: 206.708, end: 209.205, draw: compute },
  { id: 'rack', start: 209.205, end: 212.258, draw: compute },
  { id: 'data-hall', start: 212.258, end: 215.335, draw: compute },
  { id: 'service-deck', start: 215.335, end: 219.038, draw: compute },
  { id: 'homecoming', start: 219.038, end: 222.24, draw: coda },
  { id: 'cloud-layer', start: 222.24, end: 223.999, draw: coda },
  { id: 'claudsdale', start: 223.999, end: U.end, draw: coda },
];
