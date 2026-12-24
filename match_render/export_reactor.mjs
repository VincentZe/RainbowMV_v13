import { mkdir, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const dir = import.meta.dirname;
const root = path.dirname(dir);
const server = await createServer({
  root, cacheDir: 'node_modules/.vite-match-reactor', logLevel: 'error',
  server: { host: '127.0.0.1', port: 5232, hmr: false },
  optimizeDeps: { entries: ['index.html', 'match_render/capture_reactor.js'] },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'msedge', headless: true,
    args: ['--force-device-scale-factor=1', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', error => console.error(error));
  await page.goto(server.resolvedUrls.local[0] + '?render=1');
  await page.waitForFunction(() => window.__mv?.ready, null, { timeout: 60000 });
  const samples = [128.45, 132.345, 134.12];
  const comparisons = path.join(dir, 'comparisons');
  await mkdir(comparisons, { recursive: true });
  const data = await page.evaluate(async times => {
    const { sampleScene } = await import('/match_render/capture_reactor.js');
    return sampleScene(times);
  }, samples);
  for (const key of ['objects', 'geometry', 'materials', 'textures']) {
    console.log(key, Object.keys(data[key]).length);
  }
  const target = path.join(dir, 'reactor_capture.json');
  await writeFile(target + '.tmp', JSON.stringify(data));
  await rename(target + '.tmp', target);
  for (const time of samples) {
    const ref = await page.evaluate(t => window.__mv.frame(t, 'image/png'), time);
    await writeFile(path.join(comparisons, 'three_' + time + '.png'),
      Buffer.from(ref.split(',')[1], 'base64'));
    console.log('Reference', time);
  }
} finally {
  await browser?.close();
  await server.close();
}
