// 运行 node --import tsx tests/pixelCats.ts。直接读取游戏内的索引色 PNG，不依赖浏览器。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodeLook, DEFAULT_LOOK, NEIGHBORS, PATTERN_NAMES, SPRITE, VISITORS, type CoatPattern } from '../src/config';
import { paintCoat, pixelCat } from '../src/art/pixelCat';
import type { AssetStore } from '../src/assets';

const cell = 64, width = cell * SPRITE.framesPerRow;

function orangeSheet(suffix: string, rows: number) {
  const png = readFileSync(new URL('../public/assets/themes/pixel/pets/orange' + suffix + '.png', import.meta.url));
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), scale = w / width;
  assert.equal(scale, SPRITE.cell / cell);
  assert.equal(h, rows * SPRITE.cell);
  assert.deepEqual([...png.subarray(24, 29)], [8, 3, 0, 0, 0], '原画需为非交错的 8 位索引色 PNG');
  let palette = Buffer.alloc(0), alpha = Buffer.alloc(0);
  const blocks: Buffer[] = [];
  for (let p = 8; p < png.length;) {
    const n = png.readUInt32BE(p), data = png.subarray(p + 8, p + 8 + n);
    switch (png.toString('ascii', p + 4, p + 8)) {
      case 'PLTE': palette = data; break;
      case 'tRNS': alpha = data; break;
      case 'IDAT': blocks.push(data); break;
    }
    p += n + 12;
  }
  const raw = inflateSync(Buffer.concat(blocks));
  assert.equal(raw.length, (w + 1) * h);
  const out = new Uint8ClampedArray(width * rows * cell * 4);
  for (let y = 0; y < rows * cell; y++) {
    const line = (y * scale + Math.floor(scale / 2)) * (w + 1);
    assert.equal(raw[line], 0, '索引行使用 PNG 无滤镜格式');
    for (let x = 0; x < width; x++) {
      const k = raw[line + 1 + x * scale + Math.floor(scale / 2)];
      const i = (y * width + x) * 4;
      out.set(palette.subarray(k * 3, k * 3 + 3), i);
      out[i + 3] = alpha[k] ?? 255;
    }
  }
  return out;
}

const cast = [...Object.values(NEIGHBORS), ...Object.values(VISITORS)];
let checked = 0;
for (const [suffix, actions] of [['', SPRITE.rows], ['-2', SPRITE.rows2]] as const) {
  const original = orangeSheet(suffix, actions.length);
  for (const cat of cast) {
    const look = decodeLook(cat.look)!;
    const sheet = original.slice();
    paintCoat(sheet, actions, look);
    if (!suffix) {
      const idle = original.slice(0, cell * width * 4);
      paintCoat(idle, ['idle'], look);
      assert.deepEqual(idle, sheet.subarray(0, idle.length), cat.name + '领养预览和主屏不一致');
      const eye = parseInt(look.eye.slice(1), 16);
      assert(idle.some((_, i) => i % 4 === 0 && idle[i + 3] && (idle[i] << 16 | idle[i + 1] << 8 | idle[i + 2]) === eye), cat.name + '瞳色丢失');
    }
    for (const [row, action] of actions.entries()) for (let f = 0; f < SPRITE.framesPerRow; f++) {
      const label = cat.name + ' ' + action + ' ' + f;
      let lowest = -1, changed = 0;
      for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
        const i = ((row * cell + y) * width + f * cell + x) * 4;
        if (original[i + 3]) assert.equal(sheet[i + 3], original[i + 3], label + '丢失轮廓');
        if (!sheet[i + 3]) continue;
        assert(x > 0 && x < cell - 1 && y > 0 && y < cell - 1, label + '触及格边');
        if (sheet[i] !== original[i]) changed++;
        lowest = y;
      }
      assert(changed > 50, label + '没有换色');
      assert(lowest >= 56 && lowest <= 58, label + '脚底错位');
      checked++;
    }
  }
}
const patterns = Object.keys(PATTERN_NAMES) as CoatPattern[];
const idle = orangeSheet('', SPRITE.rows.length).slice(0, cell * width * 4);
const variants = patterns.map(pattern => {
  const data = idle.slice();
  paintCoat(data, ['idle'], { ...DEFAULT_LOOK, pattern });
  return Buffer.from(data).toString('base64');
});
assert.equal(new Set(variants).size, patterns.length, '自定义花纹重复');
assert.equal(pixelCat({ theme: 'gouache' } as AssetStore, VISITORS.tabby.look, 'main'), null);
assert.equal(pixelCat({ theme: 'pixel' } as AssetStore, 'custom:player', 'main'), null);
console.log('  通过  邻居和访客 ' + checked + ' 帧、' + patterns.length + ' 种花纹、领养预览、上传和水粉回退');
