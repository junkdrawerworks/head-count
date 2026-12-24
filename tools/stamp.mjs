// Sets FILES in sw.js to match the files it keeps, after changing any of them:  node tools/stamp.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), sw = await readFile(join(root, 'sw.js'), 'utf8'), all = createHash('sha1');
for (const [, f] of sw.match(/SHELL = \[([^\]]*)\]/)[1].replace(/\/\/.*/g, '').matchAll(/'([^']*)'/g)) all.update(createHash('sha1').update(await readFile(join(root, f.endsWith('/') ? f + 'index.html' : f))).digest());
const files = all.digest('hex').slice(0, 8);
await writeFile(join(root, 'sw.js'), sw.replace(/const FILES = '[0-9a-f]*'/, `const FILES = '${files}'`));
console.log(files);
