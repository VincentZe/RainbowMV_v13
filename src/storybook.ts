// Cut-paper sets. Each plane is laid out in the 1920 x 1080 frame, back to front.
import { LINES } from './data';
import { cityHorizon, cloudsdale, distantCity } from './cloudsdale';
import { flyway } from './cloudFlight';
import { bankBeat, flock, sideFlight, wingPass } from './pegasus';
import { archPoint, bridgeX, bridgeY, strand } from './elasticRainbow';
import { land, rhythm } from './rhythm';
import { Ctx, font, vGradient } from './draw';
import { W, H, hash2, smooth, ease, mixHex } from './util';

const plum = '#492f57', cream = '#fffbeb', pink = '#ff7190', gold = '#ffce51';
export const candy = [pink, '#ffa366', gold, '#56d6b3', '#60bcf3', '#ac89ed'];
const round = '"Cooper Black", "Segoe UI Black", "Arial Black", sans-serif';
const tau = 2 * Math.PI;

function oval(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.beginPath(); c.ellipse(x, y, w, h, 0, 0, tau); c.fillStyle = color; c.fill();
}

export function star(c: Ctx, x: number, y: number, r: number, color: string, turn: number, points = 4) {
  c.save(); c.translate(x, y); c.rotate(turn); c.beginPath();
  for (let j = 0; j < points * 2; j++) {
    const a = j * Math.PI / points, d = j % 2 ? (points === 4 ? 0.29 : 0.56) * r : r;
    c.lineTo(Math.sin(a) * d, -Math.cos(a) * d);
  }
  c.closePath(); c.lineJoin = 'round'; c.fillStyle = color; c.fill();
  if (points === 5) { c.strokeStyle = plum; c.lineWidth = r * 0.1; c.stroke(); }
  c.restore();
}

// One continuous outline, so even a very close fly-by has no seams between lobes.
const puff = new Path2D('M-116 60 C-182 57 -187 -36 -119 -43 C-104 -98 -56 -103 -23 -82 C8 -159 116 -113 105 -49 C175 -60 200 47 129 61 C102 69 83 67 66 66 Q30 93 -10 68 Q-68 87 -88 60Z');
export function cloudCutout(c: Ctx, x: number, y: number, s: number, tint = cream, shadow = '#dfcff4') {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = shadow; c.translate(0, 14); c.fill(puff); c.translate(0, -14);
  c.fillStyle = tint; c.fill(puff); c.restore();
}

export function sky(c: Ctx, t: number, travel: number, sunset = 0) {
  c.fillStyle = vGradient(c, [[0, mixHex('#70cbea', '#a89ae5', sunset)],
    [0.5, mixHex('#baf0ef', '#ffc7bf', sunset)], [1, '#fff1ce']]);
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 36; i++) {
    const x = ((hash2(i, 2) * 2200 - travel * 0.12) % 2200 + 2200) % 2200 - 120;
    const y = hash2(i, 3) * 860;
    star(c, x, y, 5 + (1 + Math.sin(t * 3 + i)) * (i % 4 === 0 ? 13 : 5), cream, 0.14 * Math.sin(t + i));
  }
  for (let i = 0; i < 10; i++) {
    const x = ((i * 268 - travel * 0.3) % 2680 + 2680) % 2680 - 380;
    cloudCutout(c, x, 680 + 110 * Math.cos(i * 5) + 18 * Math.sin(t + i), 1.8 + hash2(i, 1), '#fff4e2', '#f2d7e3');
  }
}

export function bank(c: Ctx, travel: number, t: number) {
  c.fillStyle = '#fff6ed'; c.fillRect(0, 918, W, 200);
  for (let i = 0; i < 9; i++) {
    const x = ((i * 390 - travel) % 3510 + 3510) % 3510 - 760;
    const y = 938 + Math.sin(i * 5 + t * 0.8) * 37 - 140 * Math.pow((x - 960) / 1100, 4);
    cloudCutout(c, x, y, 1.3 + 0.5 * hash2(i, 38), '#fff6ed', '#ffd8d8');
  }
  c.fillStyle = '#fff6ed'; c.fillRect(0, 956, W, 124);
}

export function arch(c: Ctx, t:number, x:number, y:number) {
  c.save(); c.translate(x,y);
  for (const [i, color] of candy.entries()) {
    strand(c,t,i,u=>archPoint(t,u,i),36,0,color);
  }
  c.restore();
}

// Track glyph widths along a circular baseline. The back edge reads as stacked paper.
export function letters(c: Ctx, text: string, x: number, y: number, width: number, size: number, age: number, bend = 0, multicolor = false) {
  c.save(); c.translate(x, y); font(c, size, 900, round); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const widths = Array.from(text, ch => c.measureText(ch).width + size * 0.033);
  const span = widths.reduce((a, b) => a + b, 0);
  c.scale(Math.min(1, width / span), 1);
  for (let pass = 0; pass < 2; pass++) {
    let u = -span / 2;
    for (let i = 0; i < text.length; i++) {
      const a = (u + widths[i] / 2) / span, angle = a * bend;
      u += widths[i];
      const pop = ease.outBack((age - i * 0.017) / 0.174);
      if (pop <= 0 || text[i] === ' ') continue;
      c.save(); c.translate(bend ? Math.sin(angle) * span / bend : a * span,
        (bend ? (1 - Math.cos(angle)) * span / bend : 0) + 4 * Math.sin(age * 4 + i * 0.84));
      c.rotate(angle); c.scale(pop, pop);
      if (!pass) {
        c.lineWidth = size * 0.13; c.strokeStyle = plum; c.strokeText(text[i], 0, size * 0.06);
        c.strokeStyle = cream; c.lineWidth = size * 0.105; c.strokeText(text[i], 0, 0);
      } else {
        c.fillStyle = multicolor ? candy[i % candy.length] : plum; c.fillText(text[i], 0, 0);
      }
      c.restore();
    }
  }
  c.restore();
}

export function candyPop(c: Ctx, x: number, y: number, s: number, turn: number, color: string) {
  c.save(); c.translate(x, y); c.scale(s, s); c.rotate(0.3 * Math.sin(turn));
  c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 50); c.lineTo(0, 247);
  c.strokeStyle = plum; c.lineWidth = 20; c.stroke(); c.strokeStyle = cream; c.lineWidth = 12; c.stroke();
  oval(c, 0, 6, 94, 94, plum); oval(c, 0, 0, 88, 88, cream);
  c.rotate(turn);
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8); c.fillStyle = color; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(58, -6, 88, 0);
    c.arc(0, 0, 88, 0, tau / 16); c.quadraticCurveTo(47, -7, 0, 0); c.fill();
  }
  c.lineWidth = 5; c.strokeStyle = plum; c.beginPath(); c.arc(0, 0, 88, 0, tau); c.stroke();
  c.restore();
}

export function tale(c: Ctx, t: number) {
  const a = t - 27.787;
  const cue=(line:number,i:number)=>t-LINES[line].words[i].start+0.112;
  const {kick,snare}=rhythm(t);
  if(t>=bankBeat) {
    flyway(c,t);
    const reveal=land(cue(2,3),.24), exit=smooth((t-35.63)/.31);
    if(reveal<1)letters(c, `a rainbow's`,960,163-425*reveal,1270,166,cue(2,2),.38,true);
    if(exit<1) {
      c.save();c.translate(410-840*exit,216);c.rotate(-.115);
      letters(c,'Easy',0,0,714,202+15*kick,cue(2,3),.27);
      letters(c,'once',-109,161,259,94,cue(2,4),-.05);
      letters(c,'you',132,161,204,94,cue(2,5),-.05);
      letters(c,'get to',0,268,510,94,cue(2,6),-.12,true);c.restore();
    }
    if(t>35.65) {
      c.save();c.translate(1584+810*smooth((t-36.12)/.17),331);c.rotate(.13);
      letters(c,'know',0,0,668,176,cue(2,8),.26,true);
      letters(c,'it',25,183,422,183,cue(2,9),-.07);c.restore();
    }
    wingPass(c,t);return;
  }
  const recipe = smooth((t - 29.92) / 0.43);
  const travel = a * 125 + 1050 * recipe + Math.max(0,t-30.08)*512;
  sky(c, t, travel, recipe);
  if (t < 30.45) {
    const x = bridgeX - 1930 * recipe;
    arch(c, t, x, bridgeY);
    letters(c, `a rainbow's`, x - 46, 298, 950, 101, cue(0,2), 0.86, true);
    letters(c, 'tale', x - 40, 453, 805, 182+18*snare, cue(0,3), 0.42);
    if (t > 29.23) {
      c.save(); c.translate(x + 31, 690); c.rotate(-0.15);
      letters(c, `isn't quite as`, 0, -94, 635, 62, cue(0,5), 0.12);
      letters(c, 'nice?', 0, 0, 490, 115, cue(0,7), 0, true); c.restore();
    }
  }
  if(t>29.63)flock(c,t);
  const island=distantCity(t);
  cloudsdale(c,island.x,island.y,island.s,t);
  if(t>29.63) {
    sideFlight(c,t);
    c.save();c.translate((1-recipe)*W,0);
    const swap=land(cue(1,6),0.2);
    if(swap<1)letters(c,'story',970,185-468*swap,1140,201+14*snare,cue(1,2),.41);
    letters(c,'Sugar',525,183,767,174,cue(1,6),-.19);
    letters(c,'&',946,199,145,120,cue(1,7),0,true);
    letters(c,'Spice',1352,175,660,172,cue(1,8),.29,true);
    c.restore();
  }
  const sprint=Math.max(0,t-32.32);
  c.save();c.translate(0,110*recipe);bank(c,travel+1950*sprint*sprint,t);c.restore();
  wingPass(c,t);
}

export function citySky(c: Ctx, t: number, reveal=1) {
  const {kick}=rhythm(t);
  const a = t - 64.686, beyond = smooth((t - 67.12) / 0.62);
  const arrive = smooth((t - 69.56) / 0.8), turn = smooth((t - 72.62) / 0.67);
  const travel = 130 * a + 935 * beyond + 1100 * arrive + 1750 * turn;
  cityHorizon(c,t,travel,reveal);
  const cx = 1370 + 1630 * (1 - beyond) - 410 * arrive - 861 * turn + 32 * Math.sin(t * 1.6);
  const cy = 711 + 14 * Math.sin(t * 2.4) + 31*smooth((t-71.6)/.55)*(1-turn);
  return {cx,cy,scale:.88+.083*arrive+.43*turn+.03*kick,turn,travel,a};
}

export function cloudCity(c: Ctx, t: number) {
  const {cx,cy,scale,turn,travel,a}=citySky(c,t);
  const cue=(line:number,i:number)=>t-LINES[line].words[i].start+0.13;
  cloudsdale(c,cx,cy,scale,t);
  if (t < 73.29) {
    const change=land(cue(6,5),0.15);
    if(change<1) letters(c,'Misjudge',963,130-420*change,1380,165,cue(6,3),0.67);
    letters(c,'Floating',685-1930*turn,133,961,153,cue(6,5),0.36);
    letters(c,'City',1408-1930*turn,164,476,158,cue(6,6),0.21,true);
  }
  if (t > 72.62) {
    const bx = 1354 + (1 - turn) * 1690;
    const society = land(cue(7,5),0.24);
    if (society < 1) {
      letters(c, 'Alluring', bx, 191-622*society, 965, 154, cue(7,2), 0.49, true);
      letters(c, 'decor', bx, 374-622*society, 742, 131, cue(7,3), -0.31);
    }
    letters(c, 'social', bx, 191, 854, 151, cue(7,5), 0.41);
    letters(c, 'psychology', bx, 373, 1010, 130, cue(7,6), -0.23, true);
  }
  cityBank(c,t,a,travel);
}

export function cityBank(c:Ctx,t:number,a:number,travel:number) {
  const {hat}=rhythm(t);
  for(let i=0;i<5;i++) {
    const x=((i*498-travel*0.83)%2490+2490)%2490-194;
    star(c,x,807+63*Math.sin(a*2+i),23+11*Math.cos(a*3+i)+15*hat,gold,0.27*Math.sin(a+i));
  }
  c.save();c.translate(0,84);bank(c,travel,t);c.restore();
  const d=t-72.986;
  if (Math.abs(d) < 0.5) cloudCutout(c, 960 - d * 4430, 820, 4.1);
}
