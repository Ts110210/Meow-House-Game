import type { Graphics } from 'pixi.js';

// 场景坐标里一格是两个像素。把同一行相连的色块合并，避免逐格提交几何图形。
const snap = (v: number) => 2 * Math.round(v / 2);
function stamp(g: Graphics, x: number, y: number, rows: string[], colors: number[], alpha = 1) {
  const left = snap(x - rows[0].length), top = snap(y - rows.length);
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length;) {
      const start = i, key = row[i++];
      while (row[i] === key) i++;
      if (key !== '.') g.rect(left + start * 2, top + j * 2, (i - start) * 2, 2).fill({ color: colors[Number(key)], alpha });
    }
  }
}

const koi = [
  '..........0000.......',
  '00......001110000....',
  '010...0022233311100..',
  '01200022223331222210.',
  '.0121122233312220020.',
  '..011123333122220030.',
  '.0110012331122233330.',
  '010...0011222333330..',
  '00......0011100000...',
  '..........000........',
];
const fry = ['.....0000...', '0..00332200.', '100123223010', '.01112223330', '10.00133300.', '0....0000...'];
export function pondFish(g: Graphics, ready: boolean) {
  stamp(g, 0, 0, ready ? koi : fry, ready ? [0x78303d, 0xe55d40, 0xff9a52, 0xffeed0] : [0x804355, 0xe78179, 0xffc491, 0xfff5cc]);
}

const wings = [
  ['.00.......00.', '0120.0.0.0210', '01320.0.02310', '0122100012210', '.01111011110.', '..022101220..', '.03221012230.', '.0120.0.0210.', '..00.....00..'],
  ['.00...00.', '0310.0130', '012000210', '012101210', '.0110110.', '.0320230.', '.0120210.', '..0.0.0..'],
  ['.0.0.', '01010', '03030', '02020', '.101.', '02020', '01010', '.0.0.'],
];
const dragonfly = [
  ['...000...000...', '...0110.0110...', '....0110110.00.', '000000202000230', '022322322322230', '00000020200000.', '....0110110....', '...0110.0110...', '...000...000...'],
  ['...00000000....', '...01111110.00.', '000000202000230', '022322322322230', '00000020200000.', '...01111110....', '...00000000....'],
];
const insectColors = { dragon: [0x34556d, 0xe1fbff, 0x47bec7, 0xb7f691], pink: [0x762e51, 0xe85d86, 0xff99ac, 0xffeed3], gold: [0x733a39, 0xe97839, 0xffc044, 0xfff9be] };
export function insect(g: Graphics, x: number, y: number, flap: number, kind: keyof typeof insectColors) {
  const frames = kind === 'dragon' ? dragonfly : wings;
  stamp(g, x, y, frames[flap > 9 ? 0 : flap > 6 || frames.length === 2 ? 1 : 2], insectColors[kind]);
}

export function rainfall(g: Graphics, x: number, y: number, window = false) {
  const a = snap(x), b = snap(y), h = window ? 6 : 10;
  g.rect(a, b, 2, h).rect(a - 2, b + h, 2, h).fill({ color: 0xe4f7ff, alpha: 0.78 });
}

export function weatherParticle(g: Graphics, x: number, y: number, kind: 'leaf' | 'snow' | 'petal' | 'firefly', i: number, t: number) {
  const a = snap(x), b = snap(y);
  if (kind === 'snow') {
    const r = 2 + i % 3 * 2;
    g.rect(a - r, b, 2 * r + 2, 2).rect(a, b - r, 2, 2 * r + 2).fill(0xffffff);
    if (r > 2) g.rect(a - 2, b - 2, 6, 6).fill(0xe2f5ff);
  } else if (kind === 'firefly') {
    const al = 0.5 + 0.5 * Math.sin(t * 3 + i);
    g.rect(a - 4, b - 2, 10, 6).rect(a - 2, b - 4, 6, 10).fill({ color: 0xe5ff6a, alpha: al * 0.5 });
    g.rect(a, b, 4, 4).fill({ color: 0xffffc4, alpha: al });
  } else {
    const leaf = kind === 'leaf', dir = Math.sin(i + t * 2) > 0 ? 1 : -1;
    const shade = leaf ? (i % 2 ? 0xc85635 : 0xd98630) : 0xe87b97;
    const light = leaf ? (i % 2 ? 0xff9c36 : 0xffcf61) : 0xffc7cb;
    g.rect(a - 4, b, 10, 4).rect(a + 4 * dir, b - 2, 2, 2).fill(shade);
    g.rect(a - 2 + 2 * dir, b - 2, 6, 4).rect(a - 2 - 2 * dir, b, 4, 2).fill(light);
    if (leaf) g.rect(a - 6 * dir, b + 4, 4, 2).fill(0x994638);
  }
}

const love = ['.000..000.', '0121001110', '0211111110', '0111111110', '.01111110.', '..011110..', '...0110...', '....00....'];
export function heart(g: Graphics, x: number, y: number, alpha: number) {
  stamp(g, x, y, love, [0xa04057, 0xff6680, 0xffddbd], alpha);
}

const plume = ['....00......', '...0210...0.', '...02310.010', '....02310120', '...0.0210120', '..020.010120', '.02320010210', '.02232010210', '.01222210210', '..011222010.', '...00111010.', '.....00010..', '.......00...'];
const grass = ['...00..', '..0210.', '...0210', '.00.010', '0210010', '012210.', '.0110..', '..00...'];
export function teaser(g: Graphics, hx: number, hy: number, tx: number, ty: number, wand: boolean) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(hx - tx), Math.abs(hy - ty)) / 2));
  for (let i = 0; i <= steps; i++) g.rect(snap(hx + (tx - hx) * i / steps), snap(hy + (ty - hy) * i / steps), 4, 4);
  g.fill(wand ? 0x764033 : 0x638e47);
  stamp(g, tx, ty + (wand ? 10 : 6), wand ? plume : grass, wand ? [0x842d4e, 0xeb5278, 0xff9459, 0xffdda2] : [0x42764b, 0x73b456, 0xc4d96a]);
}

export function bubble(g: Graphics, x: number, y: number, r: number, alpha: number) {
  const a = snap(x), b = snap(y), d = snap(r * 0.55);
  g.rect(a - d, b - r, d * 2, r * 2).rect(a - r, b - d, r * 2, d * 2).rect(a - r + 2, b - r + 2, r * 2 - 4, r * 2 - 4)
    .fill({ color: 0xa4dded, alpha });
  g.rect(a - r + 2, b - d, r * 2 - 4, 2 * d).rect(a - d, b - r + 2, 2 * d, 2 * r - 4)
    .fill({ color: 0xf7fdff, alpha: alpha * 0.78 });
  g.rect(a - d, b - d, 4, 4).rect(a + d - 2, b + d - 2, 2, 2).fill({ color: 0xffffff, alpha });
}

export function splash(g: Graphics, x: number, y: number, alpha: number) {
  const a = snap(x), b = snap(y);
  g.rect(a - 2, b - 2, 6, 6).rect(a, b - 6, 2, 4).fill({ color: 0x9fe3ef, alpha });
  g.rect(a - 2, b - 2, 4, 2).fill({ color: 0xffffff, alpha });
}

export function ripple(g: Graphics, x: number, y: number, rx: number, ry: number, alpha: number) {
  const a = snap(x), b = snap(y), w = Math.max(4, snap(rx)), h = Math.max(2, snap(ry));
  const inner = snap(w * 0.62);
  for (const sign of [-1, 1]) {
    g.rect(a - inner, b + sign * h, 2 * inner + 2, 2);
    g.rect(a - w + 2, b + sign * (h - 2), w - inner, 2);
    g.rect(a + inner, b + sign * (h - 2), w - inner, 2);
    g.rect(a + sign * w, b - h + 2, 2, h * 2 - 2);
  }
  g.fill({ color: 0xe7fcff, alpha });
}
