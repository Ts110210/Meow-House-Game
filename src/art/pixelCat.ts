import { decodeLook, SPRITE, VISITORS, type Look } from '../config';
import type { AssetStore } from '../assets';

// 橘猫原画每格的双眼中点。斑纹随头部起伏，爬梯使用独立的末行。
export const eyes: Record<string, [number, number][]> = {
  idle: [[46, 34], [46, 34], [46, 34], [46, 34]],
  walk: [[47, 34], [47, 34], [47, 34], [46, 33]],
  eat: [[50, 44], [50, 45], [50, 44], [50, 45]],
  sleep: [[46, 44], [46, 44], [46, 44], [46, 44]],
  happy: [[47, 34], [44, 30], [42, 26], [44, 33]],
  bath: [[45, 31], [45, 31], [45, 31], [45, 31]],
  lick: [[44, 29], [44, 29], [44, 29], [44, 29]],
  play: [[47, 42], [45, 39], [45, 34], [46, 41]],
  jump: [[48, 39], [43, 26], [46, 30], [49, 40]],
  fish: [[47, 29], [46, 33], [48, 38], [47, 30]],
  yawn: [[46, 28], [44, 26], [41, 24], [42, 25]],
  stretch: [[45, 38], [44, 40], [44, 43], [45, 38]],
  sit: [[47, 33], [48, 32], [47, 33], [48, 33]],
  groom: [[48, 36], [52, 33], [51, 32], [51, 32]],
  scratch: [[42, 20], [43, 19], [40, 21], [40, 21]],
  beg: [[44, 22], [43, 21], [42, 19], [43, 21]],
  climb: [[43, 19], [43, 19], [43, 19], [43, 19]],
};

function blend(a: number, b: number, amount: number) {
  const channel = (shift: number) => Math.round(((a >> shift) & 255) * (1 - amount) + ((b >> shift) & 255) * amount);
  return channel(16) << 16 | channel(8) << 8 | channel(0);
}

function ramp(base: number, stripes: boolean) {
  const shade = blend(base, 0x481c33, 0.28);
  return new Map([
    [0xff9033, base], [0xffb24b, blend(base, 0xffefd2, 0.27)],
    [0xffda78, blend(base, 0xfffaed, 0.60)], [0xec7227, shade],
    [0xbf4723, stripes ? blend(base, 0x321729, 0.54) : blend(base, shade, 0.42)],
  ]);
}

const cell = 64;
const cols = SPRITE.framesPerRow;

/** 只替换原画的毛色和瞳色。泡沫、舌头、耳朵和爪垫保留原色。 */
export function paintCoat(data: Uint8ClampedArray, actions: readonly string[], look: Look) {
  const rgb = (hex: string) => parseInt(hex.slice(1), 16);
  const main = rgb(look.body);
  const ink = blend(main, 0x2d0e29, 0.81);
  const belly = blend(main, 0xfff9dd, look.pattern === 'solid' ? 0.16 : 0.7);
  const pupils = rgb(look.eye);
  const base = ramp(main, look.pattern === 'stripes');
  const patch = ramp(rgb(look.c2), false), second = ramp(rgb(look.c3), false);
  const light = new Map([[0x511f2b, ink], [0xffebc2, belly], [0xe2a574, blend(belly, ink, 0.3)],
    [0xbd7054, blend(belly, ink, 0.5)]]);
  const width = cols * cell;
  const set = (i: number, color: number) => {
    data[i] = color >> 16;
    data[i + 1] = (color >> 8) & 255;
    data[i + 2] = color & 255;
  };
  for (const [row, action] of actions.entries()) {
    for (let f = 0; f < cols; f++) {
      const [eyeX, eyeY] = eyes[action][f];
      const idx = (x: number, y: number) => ((row * cell + y) * width + f * cell + x) * 4;
      // 从下向上读，判断眼睛时上一行仍然是原图的颜色。
      for (let y = cell - 1; y >= 0; y--) for (let x = 0; x < cell; x++) {
        const i = idx(x, y);
        if (!data[i + 3]) continue;
        const old = data[i] << 16 | data[i + 1] << 8 | data[i + 2];
        const dx = x - eyeX, dy = y - eyeY;
        if (old === 0x321729 && Math.abs(dx) >= 2 && Math.abs(dx) <= 7 && dy >= -1 && dy <= 2) {
          // 眨眼时只剩一条细线，保留深色轮廓。
          const up = i - width * 4;
          if (action !== 'sleep' && data[up] === 0x32 && data[up + 1] === 0x17 && data[up + 2] === 0x29) set(i, pupils);
        } else if (light.has(old)) set(i, light.get(old)!);
        else if (base.has(old)) {
          const head = dx >= -17 && dy < 9;
          const tail = !head && x < 23 && y < 37;
          const ear = head && dx < -3 && dy < -5;
          const flank = !head && (x - 21) ** 2 + (y - 42) ** 2 < 58;
          let coat = base;
          if (look.pattern === 'point') {
            if (tail || y > 50 || head && (dy < -8 || dx ** 2 + dy ** 2 < 75)) coat = patch;
          } else if (look.pattern === 'cow' || look.pattern === 'calico') {
            if (tail || flank || ear || head && (dx + 6) ** 2 + (dy + 3) ** 2 < 42) {
              coat = look.pattern === 'calico' ? second : patch;
            } else if (look.pattern === 'calico' && (head && dx > 1 && dy < 1 || x < 27 && y >= 37)) coat = patch;
          } else if (look.pattern === 'tortie') {
            if (flank || ear || tail && old === 0xbf4723) coat = patch;
            else if (head && (dx - 4) ** 2 + (dy + 4) ** 2 < 27 || x > 29 && y > 47) coat = second;
          }
          set(i, coat.get(old)!);
        }
      }
      if (!look.long) continue;
      // 沿脸颊轮廓向外加两撮长毛，范围限制在本格，脚底与嘴的位置不变。
      for (const side of [-1, 1]) for (let dy = -2; dy <= 4; dy++) {
        const y = eyeY + dy;
        let x = eyeX;
        if (!data[idx(x, y) + 3]) continue;
        while (x > 0 && x < cell - 1 && data[idx(x, y) + 3]) x += side;
        if (x <= 1 || x >= cell - 2 || Math.abs(x - eyeX) > 19) continue;
        const tip = dy === 0 || dy === 3 ? 2 : 1;
        const color = dy < 1 ? main : belly;
        for (let n = 0; n < tip; n++) {
          const i = idx(x + side * n, y);
          set(i - side * 4, color);
          set(i, ink);
          data[i + 3] = 255;
        }
      }
    }
  }
}

/** 同一外貌在主屏、领养预览和背屏都使用对应的像素动作图。 */
export function pixelCat(assets: AssetStore, spriteId: string, part: 'main' | 'climb' | 'idle') {
  if (assets.theme !== 'pixel') return null;
  const look = decodeLook(spriteId === 'npc:tabby' ? VISITORS.tabby.look : spriteId);
  if (!look && !spriteId.startsWith('default:')) return null;
  const color = look ? 'orange' : spriteId.slice(8);
  const source = assets.get((part === 'climb' ? 'pet2.' : 'pet.') + color);
  if (!source || !assets.isPixel(source) || source.width !== cell * cols) return null;
  if (!look && part !== 'idle') return source;
  const actions = part === 'climb' ? SPRITE.rows2 : part === 'idle' ? ['idle'] : SPRITE.rows;
  const out = document.createElement('canvas');
  out.width = cell * cols; out.height = cell * actions.length;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(source, 0, 0);
  if (look) {
    const image = ctx.getImageData(0, 0, out.width, out.height);
    paintCoat(image.data, actions, look);
    ctx.putImageData(image, 0, 0);
  }
  return out;
}
