import { loadData } from './data';
import { initPost, renderFrame } from './frame';
import { SCENES, SEGMENTS, T } from './scenes';
import { warmPressLine } from './pressLine';
import { machinery } from './machineType';
import { assemblyStart } from './overture';
import { enableFlightExposure } from './starFlight';
import { arena } from './arena';
import { lithography } from './lithography';
import { forge } from './forge';
import { production } from './sugar/production';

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

  // Prepare upcoming rigs one frame at a time while the preview is paused.
  // The offscreen draw includes shaders and the instanced component buffers.
  // Warm the press, the assembled iris and the theatre visible through its bore.
  const towerPasses=[48.45,49.92,59.32,64.22].filter(at=>at>t);
  const warmups=[176.76,179.217,183.072];
  const opticalPasses=[191.61,193.835,205.96];
  if(t>=173&&t<186.44)opticalPasses.push(186.62);
  const forgePasses=[97.28,98.93,100.12,100.4,102.53,104.43,105.32,108.31,109.84,111.45].filter(at=>at>t);
  let priming=false;
  let scratch:CanvasRenderingContext2D|null=null;
  function primeMachinery(){
    priming=false;
    if(!paused){scratch=null;return;}
    const tower=towerPasses.length>0&&t<towerPasses[towerPasses.length-1];
    const beam=t>=173&&t<186.44&&warmups.length>0;
    const optics=t<186.44&&opticalPasses.length>0;
    const mill=t<112.3465&&forgePasses.length>0;
    if(!tower&&!beam&&!optics&&!mill){scratch=null;return;}
    if(!scratch){
      const buffer=document.createElement('canvas');
      buffer.width=canvas.width;buffer.height=canvas.height;
      scratch=buffer.getContext('2d',{alpha:false})!;
    }
    if(tower)production(scratch,towerPasses.shift()!);
    else if(beam)arena(scratch,warmups.shift()!);
    else if(mill)forge(scratch,forgePasses.shift()!);
    else lithography(scratch,opticalPasses.shift()!);
    priming=true;requestAnimationFrame(primeMachinery);
  }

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
      if(paused&&!priming&&t<186.44){priming=true;requestAnimationFrame(primeMachinery);}
    }
    requestAnimationFrame(loop);
  };
  loop();
  // Initialise the meshes and shaders offscreen before the first drum hit.
  if (t < assemblyStart) machinery().draw(16.5,0);
  if (t < 112.3465) warmPressLine();
}
boot();
