// Stage only public files. Never deploy the repository root or change GitHub Pages.
import { copyFileSync, lstatSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const output = '.wrangler/happyc-static';
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });

function stage(path) {
  const source = join('dist', path);
  if (!lstatSync(source).isFile()) throw new Error('Expected regular file: ' + source);
  const dest = join(output, path);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(source, dest);
}

for (const file of [
  'index.html', 'app.mjs', 'calculator.mjs', 'config.mjs', 'image.mjs',
  'styles.css', 'fonts/PretendardVariable.woff2', 'fonts/LICENSE.txt'
]) stage(file);

writeFileSync(join(output, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
/*.mjs
  Content-Type: text/javascript; charset=utf-8
`);
