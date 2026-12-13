import { loadData } from './data';
import { initPost, renderFrame } from './frame';
import { SCENES, SEGMENTS, T } from './scenes';
import { warmPressLine } from './pressLine';
import { machinery } from './machineType';
import { assemblyStart } from './overture';
import { enableFlightExposure } from './starFlight';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: false })!;
const params = new URLSearchParams(location.search);
const RENDER = params.has('render');

declare global { interface Window { __mv: any } }

async function boot() {
  await loadData();
  await document.fonts.load('700 80px Bahnschrift');
  initPost();

  if (RENDER) {
    enableFlightExposure();
    document.body.classList.add('render');
    const draw = (t: number) => renderFrame(ctx, t);
    window.__mv = {
      ready: true,
      draw,
      end: T.end,
      segments: SEGMENTS,
      scenes: SCENES.map((s) => ({ id: s.id, start: s.start, end: s.end })),
      frame(t: number, type = 'image/jpeg', q = 0.95) {
        draw(t);
        return canvas.toDataURL(type, q);
      },
    };
    return;
  }

  const audio = document.getElementById('audio') as HTMLAudioElement;
  const playBtn = document.getElementById('play')!;
  const timeEl = document.getElementById('time')!;
  const fill = document.getElementById('fill')!;
  const bar = document.getElementById('bar')!;
  const sceneEl = document.getElementById('scene')!;
  const END = T.end;
  for (const s of SCENES) {
    const d = document.createElement('div');
    d.className = 'cut'; d.style.left = `${(s.start / END) * 100}%`; d.title = s.id;
    bar.appendChild(d);
  }
  let paused = true;
  let t = Math.min(END, Math.max(0, Number(params.get('t')) || 0));
  audio.currentTime = t;
  audio.onended = () => { paused = true; t = END; playBtn.textContent = '▶ 播放'; };

  const toggle = () => {
    if (paused) { if (t >= END) t = 0; audio.currentTime = t; audio.play(); paused = false; playBtn.textContent = '❚❚ 暂停'; }
    else { audio.pause(); paused = true; playBtn.textContent = '▶ 播放'; }
  };
  const seek = (nt: number) => { t = Math.max(0, Math.min(END, nt)); audio.currentTime = t; };
  playBtn.onclick = toggle;
  bar.onclick = (e) => { const r = bar.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * END); };
  addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.code === 'ArrowRight') seek(t + (e.shiftKey ? 5 : 1));
    else if (e.code === 'ArrowLeft') seek(t - (e.shiftKey ? 5 : 1));
    else if (e.key === ',') seek(t - 1 / 60);
    else if (e.key === '.') seek(t + 1 / 60);
    else if (e.key === ']') { const n = SCENES.find((s) => s.start > t + 0.01); if (n) seek(n.start); }
    else if (e.key === '[') { const p = [...SCENES].reverse().find((s) => s.start < t - 0.3); seek(p ? p.start : 0); }
    else if (e.key === 'h') document.body.classList.toggle('hide');
  });

  let displayed = -1;
  const loop = () => {
    if (!paused) {
      t = audio.currentTime;
      if (t >= END) { audio.pause(); paused = true; playBtn.textContent = '▶ 播放'; t = END; }
    }
    if (displayed !== t) {
      const id = renderFrame(ctx, t);
      timeEl.textContent = t.toFixed(2);
      fill.style.width = `${(t / END) * 100}%`;
      sceneEl.textContent = id;
      displayed = t;
    }
    requestAnimationFrame(loop);
  };
  loop();
  // Initialise the meshes and shaders offscreen before the first drum hit.
  if (t < assemblyStart) machinery().draw(16.5,0);
  if (t < 112.3465) warmPressLine();
}
boot();
