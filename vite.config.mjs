import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  // Keep the production player portable across domain roots and Pages project paths.
  base: './',
  // Scanning past builds and archived HTML can delay preview startup.
  optimizeDeps: { entries: ['index.html', 'scripts/**/*.html'] },
  server: { watch: { ignored: ['**/out/**', '**/archive/**', '**/match_render/Match-W19-*/**'] } },
  plugins: [{
    name: 'rainbow-timeline-data',
    apply: 'build',
    generateBundle() {
      const text = file => readFileSync(new URL(file, import.meta.url), 'utf8');
      const notices = [
        'Rainbow Factory V13 · https://github.com/VincentZe/RainbowMV_v13',
        'License scope and credits: https://github.com/VincentZe/RainbowMV_v13/blob/main/LICENSING.md',
        'Original song: Glaze — Rainbow Factory · https://soundcloud.com/glaze/rainbow-factory',
        'Original visual assets: https://creativecommons.org/licenses/by-nc/4.0/',
        'Original finished artwork: https://creativecommons.org/licenses/by-nc-nd/4.0/',
        'Audio, lyrics and third-party material are excluded from those grants.',
        'Original software\n' + text('LICENSE'),
        'Three.js\n' + text('node_modules/three/LICENSE'),
      ];
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: notices.join('\n\n') });
      // Browser and offline renderers both resolve these JSON files by path.
      for (const name of ['audio', 'lyrics', 'motion', 'score']) {
        const fileName = `assets/data/${name}.json`;
        const source = readFileSync(new URL(fileName, import.meta.url));
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  }],
});
