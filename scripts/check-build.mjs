// Verify that a standalone web build includes every file read at runtime.
import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const index = await readFile(resolve(dist, 'index.html'), 'utf8');
const notices = await readFile(resolve(dist, 'licenses.txt'), 'utf8');
assert(notices.includes('three.js authors') && notices.includes('VincentZe'), 'Missing software credits');
assert.doesNotMatch(index, /(?:src|href)=["']\//, 'Root-relative URLs break project site deployments');
const files = await readdir(resolve(dist, 'assets'));
for (const source of ['assets/audio/rainbow.mp3', 'assets/models/rf-s03-studio.glb', 'src/reactor/rim-density.bin']) {
  const [stem, ext] = source.split('/').pop().split('.');
  const file = files.find(name => name.startsWith(stem + '-') && name.endsWith('.' + ext));
  assert(file, 'Missing build asset: ' + source);
  const target = resolve(dist, 'assets', file);
  assert.equal((await stat(target)).size, (await stat(resolve(root, source))).size, source);
  if (ext === 'mp3') assert(index.includes(file), 'Missing audio reference');
}
for (const name of ['audio', 'lyrics', 'motion', 'score']) {
  const path = 'assets/data/' + name + '.json';
  const text = await readFile(resolve(dist, path), 'utf8');
  JSON.parse(text);
  assert(text === await readFile(resolve(root, path), 'utf8'), 'Stale data: ' + path);
}
console.log('Verified audio, model, smoke density and four timeline files.');
