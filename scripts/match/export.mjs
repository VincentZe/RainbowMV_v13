import {mkdir, writeFile, rename} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'out/match',process.argv.includes('--surface')?'surface':'');
const only=process.argv.slice(2).find(arg=>!arg.startsWith('--'));
const shots = {reactor: [127, 135], forge: [107, 112.2], compute: [206, 215]};
const proofs = {reactor:[130+20/30,133.94,134.12,134+26/30],forge:[108+13/30,109.1],compute:[206.9,209+16/30]};
const server = await createServer({root, cacheDir:'node_modules/.vite-match-shots', logLevel:'error',
  server:{host:'127.0.0.1', port:5241, hmr:false},
  optimizeDeps:{entries:['index.html','scripts/match/capture.js']}});
let browser;
try {
  await mkdir(out, {recursive:true});
  await server.listen();
  browser = await chromium.launch({channel:'msedge', headless:true, args:['--enable-unsafe-swiftshader']});
  for (const [shot, [start,end]] of Object.entries(shots)) {
    if (only && only !== shot) continue;
    const page = await browser.newPage({viewport:{width:1920,height:1080}});
    page.on('pageerror', error => console.error(error));
    await page.goto(server.resolvedUrls.local[0]+'?render=1');
    await page.waitForFunction(() => window.__mv?.ready, null, {timeout:60000});
    const n = await page.evaluate(async opts => {
      if (opts.shot==='reactor') {
        const {sampleScene} = await import('/match_render/capture_reactor.js');
        const data = sampleScene([128.45,130.019,132.345,133.94,134.12]);
        if(data.start!==opts.start || data.count!==Math.round((opts.end-opts.start)*data.fps))throw Error('Reactor range mismatch');
        window.take = JSON.stringify({...data,shot:opts.shot});
      } else {
        const {sampleScene} = await import('/scripts/match/capture.js');
        window.take = sampleScene(opts);
      }
      return window.take.length;
    }, {shot,start,end});
    const target = path.join(out, shot==='reactor'?'reactor_capture.json':shot+'.json');
    console.log(shot, start, end, n);
    for(let offset=0;offset<n;offset+=4194304){
      const chunk = await page.evaluate(i=>window.take.slice(i,i+4194304),offset);
      await writeFile(target+'.tmp', chunk, {flag:offset?'a':'w'});
    }
    await rename(target+'.tmp',target);
    for (const time of proofs[shot]) {
      const png=await page.evaluate(t=>window.__mv.frame(t,'image/png'),time);
      await writeFile(path.join(out,'web_'+time.toFixed(3)+'.png'),Buffer.from(png.split(',')[1],'base64'));
    }
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
