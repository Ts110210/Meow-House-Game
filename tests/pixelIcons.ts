import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { ICON_COLUMNS, ICON_KEYS, ICON_PATH, ICON_SIZE, GOUACHE_ICON_PATH, GOUACHE_ICON_SIZE, iconKey } from '../src/art/icons';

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

for (const [path, size] of [[ICON_PATH, ICON_SIZE], [GOUACHE_ICON_PATH, GOUACHE_ICON_SIZE]] as const) {
  const png = readFileSync(new URL('../public/' + path, import.meta.url));
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  assert.equal(width, size * ICON_COLUMNS);
  assert.equal(height, size * Math.ceil(keys.size / ICON_COLUMNS));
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
    const x0 = i % ICON_COLUMNS * size, y0 = Math.floor(i / ICON_COLUMNS) * size;
    let count = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const alpha = pixels[(y0 + y) * stride + 4 + 4 * (x0 + x)];
      if (!alpha) continue;
      if (path === ICON_PATH) assert.equal(alpha, 255, id + ' 边缘未对齐像素');
      assert.ok(x && y && x < size - 1 && y < size - 1, id + ' 碰到图集分界');
      count++;
    }
    assert.ok(count > 32, id + ' 图标为空或不完整');
  }
  console.log('  通过  ' + path + ' 逐格检查 ' + keys.size + ' 格');
}
