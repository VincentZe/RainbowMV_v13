// node scripts/reactor-guide/export.mjs  (independent of the video render)
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'out/shots/SH070_reactor/reactor-guide');
const server = await createServer({
  root, cacheDir: 'node_modules/.vite-reactor-guide', logLevel: 'error',
  server: { host: '127.0.0.1', port: 5231, hmr: false },
  optimizeDeps: { entries: ['index.html', 'scripts/reactor-guide/guide.js'] },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  await page.goto(`${server.resolvedUrls.local[0]}?render=1`);
  await page.waitForFunction(() => window.__mv?.ready);
  const { guide, shots } = await page.evaluate(async () => {
    const { capture } = await import('/scripts/reactor-guide/guide.js');
    return capture();
  });
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'layout.glb'), Buffer.from(guide.split(',')[1], 'base64'));
  await writeFile(path.join(out, 'shots.json'), JSON.stringify(shots));
  console.log(out, shots.clips.map(c => [c.name, c.samples.length]), shots.views);
} finally {
  await browser?.close();
  await server.close();
}
