// Offline renderer: drives the app in headless Edge (?render=1) and pipes frames into ffmpeg.
//   node scripts/render.mjs stills --t 1.5,10,23 [--out out/stills]
//   node scripts/render.mjs sheet  --from 0 --to 44.7 --n 24 [--cols 6] [--out out/sheet.jpg]
//   node scripts/render.mjs video  [--from 0] [--to 44.7] [--fps 30] [--crf 17] [--out out/rainbow_factory_last_weather_train_v13.mp4]
import { encodeMaster } from './encode-avc.mjs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const mode = argv[0] ?? 'stills';
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };

const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: "127.0.0.1", port: Number(opt("port", 5199)), strictPort: false } });
await server.listen();
const url = server.resolvedUrls.local[0];

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--force-device-scale-factor=1'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
await page.goto(`${url}?render=1`);
await page.waitForFunction(() => window.__mv && window.__mv.ready, null, { timeout: 60000 });
const END = await page.evaluate(() => window.__mv.end);
const SEGS = await page.evaluate(() => window.__mv.segments);
const seg = SEGS.find((s) => s.id === opt('seg', '') || s.id === `seg${opt('seg', '')}`);
const FROM = seg ? seg.from : 0, TO = seg ? seg.to : END;

const grab = async (t, type = 'image/jpeg', q = 0.95) => {
  const d = await page.evaluate(([t, type, q]) => window.__mv.frame(t, type, q), [t, type, q]);
  return Buffer.from(d.slice(d.indexOf(',') + 1), 'base64');
};

try {
  if (mode === 'stills') {
    const out = path.resolve(ROOT, opt('out', 'out/stills'));
    mkdirSync(out, { recursive: true });
    for (const t of opt('t', '1').split(',').map(Number)) {
      const f = path.join(out, `t${t.toFixed(2).padStart(6, '0')}.jpg`);
      writeFileSync(f, await grab(t));
      console.log(f);
    }
  } else if (mode === 'sheet') {
    const from = +opt('from', FROM), to = +opt('to', TO), n = +opt('n', 24), cols = +opt('cols', 6);
    const times = opt('times') ? opt('times').split(',').map(Number) : Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 0.5)) / n);
    const data = await page.evaluate(async ([times, cols]) => {
      const tw = 480, th = 270, rows = Math.ceil(times.length / cols);
      const c = document.createElement('canvas'); c.width = tw * cols; c.height = (th + 28) * rows;
      const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height);
      const src = document.getElementById('c');
      times.forEach((t, i) => {
        window.__mv.frame(t);
        const x = (i % cols) * tw, y = Math.floor(i / cols) * (th + 28);
        g.drawImage(src, x, y, tw, th);
        g.fillStyle = '#ddd'; g.font = '16px Consolas'; g.fillText(t.toFixed(2) + 's', x + 8, y + th + 20);
      });
      return c.toDataURL('image/jpeg', 0.9);
    }, [times, cols]);
    const out = path.resolve(ROOT, opt('out', 'out/weather_train_contact_sheet.jpg'));
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
    console.log(out);
  } else if (mode === 'master') {
    const out = path.resolve(ROOT, opt('out','out/rainbow_factory_last_weather_train_v13.mp4'));
    mkdirSync(path.dirname(out), {recursive:true});
    await encodeMaster(page, { from:+opt('from',FROM), to:+opt('to',TO), fps:+opt('fps',30), out, audio:path.join(ROOT,'audio/rainbow.mp3') });
    console.log(out);
  } else if (mode === 'video') {
    const from = +opt('from', FROM), to = +opt('to', TO), fps = +opt('fps', 30), crf = opt('crf', '17');
    const out = path.resolve(ROOT, opt('out', 'out/rainbow_factory_last_weather_train_v13.mp4'));
    mkdirSync(path.dirname(out), { recursive: true });
    const n = Math.round((to - from) * fps);
    const ff = spawn('ffmpeg', [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
      '-ss', String(from), '-t', String(to - from), '-i', path.join(ROOT, 'audio/rainbow.mp3'),
      '-map', '0:v', '-map', '1:a',
      '-c:v', 'libx264', '-preset', 'fast', '-threads', opt('threads', '4'), '-crf', crf, '-pix_fmt', 'yuv420p',
      // Both inputs already have a fixed length. Older FFmpeg builds can
      // stop the audio early with -shortest while x264 is buffering frames.
      '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out,
    ], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      const buf = await grab(from + i / fps, 'image/jpeg', 0.96);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i % fps === 0) {
        const el = (Date.now() - t0) / 1000;
        process.stdout.write(`\rframe ${i}/${n}  ${(i / Math.max(el, 0.001)).toFixed(1)} fps  eta ${((n - i) / Math.max(i / el, 0.001)).toFixed(0)}s   `);
      }
    }
    ff.stdin.end();
    const status = await new Promise((r) => ff.on('close', r));
    if (status !== 0) throw new Error(`ffmpeg exited with status ${status}`);
    console.log(`\n${out}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }
} finally {
  await browser.close();
  await server.close();
}
