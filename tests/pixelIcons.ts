import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { ICON_COLUMNS, ICON_KEYS, ICON_PATH, ICON_SIZE, iconKey } from '../src/art/icons';

const keys = new Set(ICON_KEYS);
assert.equal(keys.size, ICON_KEYS.length, '图标键重复');
for (const source of ['config', 'ui', 'scene', 'backscreen', 'backscreenModes', 'art/moment', 'art/pixelMini', 'minigames']) {
  const src = readFileSync(new URL('../src/' + source + '.ts', import.meta.url), 'utf8');
  for (const [symbol] of src.matchAll(/\p{Extended_Pictographic}\ufe0f?/gu)) {
    assert.ok(keys.has(iconKey(symbol)), source + ' 缺少图标 ' + symbol);
  }
}
for (const id of ['petalWhite', 'paperumbrella', 'shellchime', 'firefly', 'poster', 'note', 'wand', 'yarnend', 'fry', 'featherCharm', 'neighbor', 'family', 'album', 'decorate', 'fishpond']) {
  assert.equal(iconKey('', id), id);
}

const png = readFileSync(new URL('../public/' + ICON_PATH, import.meta.url));
const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
assert.equal(width, ICON_SIZE * ICON_COLUMNS);
assert.equal(height, ICON_SIZE * Math.ceil(keys.size / ICON_COLUMNS));
assert.deepEqual([...png.subarray(24, 29)], [8, 6, 0, 0, 0], '图集需要非交错 RGBA8');
const blocks = [];
for (let p = 8; p < png.length;) {
  const n = png.readUInt32BE(p);
  if (png.toString('ascii', p + 4, p + 8) === 'IDAT') blocks.push(png.subarray(p + 8, p + 8 + n));
  p += n + 12;
}
const pixels = inflateSync(Buffer.concat(blocks));
const stride = 1 + width * 4;
assert.equal(pixels.length, stride * height);
for (let y = 0; y < height; y++) assert.equal(pixels[y * stride], 0, '图集使用无滤镜 PNG');
for (const [i, id] of ICON_KEYS.entries()) {
  const x0 = i % ICON_COLUMNS * ICON_SIZE, y0 = Math.floor(i / ICON_COLUMNS) * ICON_SIZE;
  let count = 0;
  for (let y = 0; y < ICON_SIZE; y++) for (let x = 0; x < ICON_SIZE; x++) {
    const alpha = pixels[(y0 + y) * stride + 4 + 4 * (x0 + x)];
    if (!alpha) continue;
    assert.equal(alpha, 255, id + ' 边缘未对齐像素');
    assert.ok(x && y && x < ICON_SIZE - 1 && y < ICON_SIZE - 1, id + ' 碰到图集分界');
    count++;
  }
  assert.ok(count > 32, id + ' 图标为空或不完整');
}
console.log('  通过  像素图标逐格检查 ' + keys.size + ' 格');
