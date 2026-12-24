import { loadStudioType } from './studio/studioDies';
import { loadRimSmoke } from './reactor/energy';
import { matchReader } from './effects/matchPlates';
import { loadData } from './data';
import { initPost, renderFrame } from './frame';
import { petArrival } from './scenes/workspace';
import { modelPreview } from './scenes/modelPreview';
import { SCENES, SEGMENTS, T } from './scenes/scenes';
import { warmPressLine } from './pressLine';
import { machinery } from './machineType';
import { assemblyStart } from './overture';
import { enableFlightExposure } from './starFlight';
import { arena } from './arena';
import { lithography } from './lithography';
import { forge } from './forge';
import { production } from './sugar/production';
import { setupVolume } from './volume';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: false })!;
const params = new URLSearchParams(location.search);
const RENDER = params.has('render');

declare global { interface Window { __mv: any } }

async function boot() {
  await Promise.all([loadData(),loadStudioType(),loadRimSmoke()]);
  await document.fonts.load('700 80px Bahnschrift');
  initPost();
  document.getElementById('loading')?.setAttribute('hidden', '');
  const match = params.get('match') === '1' ? matchReader(RENDER) : undefined;

  if (RENDER) {
    enableFlightExposure();
    document.body.classList.add('render');
    const draw = match
      ? async (t:number) => renderFrame(ctx,t,await match.frame(t))
      : (t:number) => renderFrame(ctx,t);
    window.__mv = {
      ready: true,
      draw,
      end: T.end,
      segments: SEGMENTS,
      scenes: SCENES.map((s) => ({ id: s.id, start: s.start, end: s.end })),
      frame(t: number, type = 'image/jpeg', q = 0.95) {
        const result = draw(t);
        return typeof result==='string' ? canvas.toDataURL(type,q) : result.then(()=>canvas.toDataURL(type,q));
      },
    };
    return;
  }

  const audio = document.getElementById('audio') as HTMLAudioElement;
  const handleVolumeKey = setupVolume(audio);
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
  // The song owns the clock until EOF. The silent hold has its own
  // monotonic clock, including when seeking or resuming inside the hold.
  const menu = modelPreview(canvas);
  let tailStart: number | undefined;
  const seek = (nt: number) => {
    t = Math.max(0, Math.min(END, nt));
    tailStart = undefined;
    if (t >= T.songEnd) {
      audio.pause();
      if (!paused) tailStart = performance.now() - t * 1000;
    } else {
      audio.currentTime = t;
      if (!paused && audio.paused) void audio.play();
    }
    menu(false);
  };
  seek(t);
  const toggle = () => {
    paused = !paused;
    if (paused) audio.pause();
    else seek(t >= END ? 0 : t);
    playBtn.textContent = paused ? '▶ 播放' : '❚❚ 暂停';
  };
  playBtn.onclick = toggle;
  canvas.onclick = toggle;
  playBtn.removeAttribute('disabled');
  bar.onclick = (e) => { const r = bar.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * END); };
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (handleVolumeKey(e)) return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) toggle(); }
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
  const opticalPasses=[191.61,193.835,205.46];
  // Warm both sides of the scan and the entrance of the glyph field.
  const computePasses=[205.79,206.66,207.83,208.95,210.62,213.77,216.51,218.07,220.64,225.91,227.71].filter(at=>at>t);
  // Prime the wide-angle inlet and both layers of the entrance dissolve.
  if(t>=173&&t<186.44)opticalPasses.push(187.25,186.62,186.52);
  const gatePasses=[89.52,90.41].filter(at=>at>t);
  const forgePasses=[97.28,98.93,100.12,100.4,102.53,104.43,105.32,106.216,106.293,108.42,109.84,111.45].filter(at=>at>t);
  let priming=false;
  let scratch:CanvasRenderingContext2D|null=null;
  function primeMachinery(){
    priming=false;
    if(!paused){scratch=null;return;}
    const tower=towerPasses.length>0&&t<towerPasses[towerPasses.length-1];
    const beam=t>=173&&t<186.44&&warmups.length>0;
    const optics=t<186.44&&opticalPasses.length>0;
    const locks=t<90.41&&gatePasses.length>0;
    const mill=t<112.3465&&forgePasses.length>0;
    const servers=t<227.71&&computePasses.length>0;
    if(!tower&&!beam&&!optics&&!locks&&!mill&&!servers){scratch=null;return;}
    if(!scratch){
      const buffer=document.createElement('canvas');
      buffer.width=canvas.width;buffer.height=canvas.height;
      scratch=buffer.getContext('2d',{alpha:false})!;
    }
    if(tower)production(scratch,towerPasses.shift()!);
    else if(beam)arena(scratch,warmups.shift()!);
    else if(locks)renderFrame(scratch,gatePasses.shift()!);
    else if(mill)forge(scratch,forgePasses.shift()!);
    else if(optics)lithography(scratch,opticalPasses.shift()!);
    else renderFrame(scratch,computePasses.shift()!);
    priming=true;requestAnimationFrame(primeMachinery);
  }

  let displayed = -1;
  const loop = () => {
    if (!paused) {
      const now = performance.now();
      // MP3 duration reported by the browser can vary after seeking.
      if (tailStart === undefined && (audio.ended || audio.currentTime >= T.songEnd)) {
        audio.pause();
        tailStart = now - T.songEnd * 1000;
      }
      t = tailStart === undefined ? audio.currentTime : (now - tailStart) / 1000;
      if (t >= END) { audio.pause(); paused = true; playBtn.textContent = '▶ 播放'; t = END; }
    }
    menu(paused && t >= petArrival);
    if (displayed !== t) {
      const plate = match?.preview(t);
      if(plate===null){ requestAnimationFrame(loop);return; }
      const id = renderFrame(ctx, t,plate);
      timeEl.textContent = t.toFixed(2);
      fill.style.width = `${(t / END) * 100}%`;
      sceneEl.textContent = plate ? id+' · Match W19' : id;
      displayed = t;
      if(paused&&!priming&&t<227.71){priming=true;requestAnimationFrame(primeMachinery);}
    }
    requestAnimationFrame(loop);
  };
  loop();
  // Initialise the meshes and shaders offscreen before the first drum hit.
  if (t < assemblyStart) machinery().draw(16.5,0);
  if (t < 112.3465) warmPressLine();
}
boot().catch(error => {
  const status = document.getElementById('loading');
  if (status) {
    status.hidden = false;
    status.textContent = '加载失败，请检查网络连接和浏览器的 WebGL 2 支持，然后刷新重试。';
  }
  throw error;
});
