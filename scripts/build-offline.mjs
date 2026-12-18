import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';

const dir = process.argv[2] ?? 'dist';
const digest = data => createHash('sha256').update(data).digest('hex');
const files = readdirSync(dir, { recursive: true })
  .map(path => path.split(sep).join('/'))
  .filter(path => path !== 'sw.js' && /\.(html|js|css|png|webmanifest|webp|woff2?|mp3|ogg|svg)$/.test(path))
  .sort();
const entries = files.map(path => [path, digest(readFileSync(join(dir, path)))]);
for (const file of ['index.html', 'assets/game.js', 'assets/index.css', 'assets/ui/pixel-icons.png', 'manifest.webmanifest']) {
  if (!files.includes(file)) throw new Error('Missing offline file: ' + file);
}
const template = readFileSync(new URL('./offline-worker.js', import.meta.url), 'utf8');
const manifest = JSON.stringify(entries);
const version = digest(template + manifest).slice(0, 16);
writeFileSync(join(dir, 'sw.js'), 'const VERSION = "' + version + '";\nconst FILES = ' + manifest + ';\n' + template);
console.log('Offline version ' + version + ': ' + files.length + ' files');
