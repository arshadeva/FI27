import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';

const out = path.resolve('../android/app/src/main/assets/www');
fs.mkdirSync(out, { recursive: true });
await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome80'],
  outfile: path.join(out, 'game.js'),
  legalComments: 'none',
});
for (const f of ['index.html', 'style.css']) fs.copyFileSync(f, path.join(out, f));
fs.mkdirSync(path.join(out, 'models'), { recursive: true });
for (const f of fs.readdirSync('models')) fs.copyFileSync(path.join('models', f), path.join(out, 'models', f));
console.log('Build OK ->', out);
