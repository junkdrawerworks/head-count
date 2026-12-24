// The whole game as one HTML file, for opening straight from a folder or a page that can't fetch files:
//   node tools/build.mjs        writes dist/head-count.html (npx fetches esbuild the first time)
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), read = p => readFile(join(root, p), 'utf8');
const js = execFileSync('npx', ['--yes', 'esbuild@0.24.0', join(root, 'js/app.js'), '--bundle', '--format=iife', '--minify', '--charset=utf8', '--target=es2021'], { maxBuffer: 1 << 26 }).toString();
let css = await read('css/app.css');
const links = t => t.replaceAll('<a href="https://', '<a target="_blank" rel="noopener" href="https://');   // inside another page, links open beside it
for (const f of ['corben', 'jost']) css = css.replace(`url(../fonts/${f}.woff2)`, `url(data:font/woff2;base64,${(await readFile(join(root, `fonts/${f}.woff2`))).toString('base64')})`);
let html = await read('index.html');
html = html.replace(/\s*<link rel="(manifest|icon|apple-touch-icon|preload)"[^>]*>/g, '').replace(/\s*<meta (property="og:|name="twitter:)[^>]*>/g, '')
  .replace('</title>', '</title>\n  <meta name="claude:search" content="Head Count, a browser game: you’re a stowaway on a small, elderly cruise ship. The manifest says 54 people are aboard and you make 55. Eat, sleep, look respectable, make friends and keep your story straight until the last port while the purser’s count comes out one too many. Twelve endings, plays on a phone.">')
  .replace('<link rel="stylesheet" href="css/app.css">', () => `<style>${css}</style>`)
  .replace('<script type="module" src="js/app.js"></script>', () => `<script>${links(js).replace(/<\/script/g, '<\\/script')}</script>`);
if (/(src|href)="(js|css|fonts)\//.test(html)) throw new Error('something still points at a separate file');
await mkdir(join(root, 'dist'), { recursive: true });
await writeFile(join(root, 'dist/head-count.html'), html);
console.log(`dist/head-count.html, ${(html.length / 1024).toFixed(0)} KB`);
