import type { Graphics } from 'pixi.js';

export function pondFish(g: Graphics, ready: boolean) {
  const k = ready ? 1 : .58;
  const red = ready ? 0xdb6442 : 0xe6a88c;
  g.ellipse(0, 4 * k, 18 * k, 8 * k).fill({ color: 0x276868, alpha: .26 });
  g.moveTo(-11 * k, 0).quadraticCurveTo(-17 * k, -8 * k, -26 * k, -8 * k)
    .quadraticCurveTo(-20 * k, 0, -26 * k, 8 * k).quadraticCurveTo(-17 * k, 7 * k, -11 * k, 0).fill(red);
  g.ellipse(0, 0, 17 * k, 8 * k).fill(red)
    .ellipse(1 * k, -1 * k, 16 * k, 7 * k).fill(0xffefd0)
    .ellipse(6 * k, -3 * k, 7 * k, 4 * k).fill(red)
    .ellipse(-8 * k, 0, 5 * k, 6 * k).fill(red)
    .ellipse(-2 * k, 5 * k, 5 * k, 3 * k).fill(0xf69e64)
    .ellipse(-2 * k, -5 * k, 5 * k, 1.4 * k).fill(0xfff8e3)
    .circle(11 * k, -.6 * k, 1.8 * k).fill(0x613c36);
}

export function insect(g: Graphics, x: number, y: number, flap: number, kind: 'pink' | 'gold' | 'dragon') {
  if (kind === 'dragon') {
    for (const d of [-1, 1]) {
      g.ellipse(x - 1, y + d * flap * .52, 7, 3).fill({ color: 0xd1eeec, alpha: .88 });
      g.ellipse(x + 4, y + d * flap * .75, 5, 2).fill({ color: 0xfff8dc, alpha: .78 });
    }
    g.moveTo(x - 13, y).lineTo(x + 8, y).stroke({ width: 2.6, color: 0x377282, cap: 'round' });
    g.circle(x + 9, y, 2.5).fill(0x225560);
    return;
  }
  const pink = kind === 'pink';
  for (const d of [-1, 1]) {
    const u = flap * d;
    g.ellipse(x + u * .53, y + 3, flap * .44, 4.5).fill(pink ? 0xe07c87 : 0xd28334)
      .ellipse(x + u * .58, y - 3, flap * .53, 6).fill(pink ? 0xf4969e : 0xf7b242)
      .ellipse(x + u * .5, y - 4, flap * .34, 3.8).fill(pink ? 0xffc5c9 : 0xffda75)
      .circle(x + u * .68, y - 5, 1.3).fill(0xfff4cc);
  }
  g.ellipse(x, y, 1.6, 5).fill(0x674534);
}

export function weatherParticle(g: Graphics, x: number, y: number, kind: string, i: number, t: number) {
  if (kind === 'firefly') {
    const a = .55 + .45 * Math.sin(t * 3 + i);
    g.circle(x, y, 8).fill({ color: 0xd4f481, alpha: a * .18 })
      .circle(x, y, 4.5).fill({ color: 0xf4ff95, alpha: a * .36 })
      .circle(x, y, 2.2).fill({ color: 0xfffbc7, alpha: a });
  } else if (kind === 'snow') {
    const r = 2 + i % 3;
    g.circle(x, y, r + .9).fill({ color: 0xd6ebff, alpha: .32 })
      .circle(x - .5, y - .5, r).fill({ color: 0xfffdf8, alpha: .84 });
  } else {
    const leaf = kind === 'leaf', dx = leaf ? 6 : 5, dy = Math.sin(t * 1.6 + i) * 4;
    const tone = leaf ? i % 2 ? 0xde7440 : 0xe7a83c : 0xf397ab;
    g.moveTo(x - dx, y + dy).quadraticCurveTo(x - 1, y - 7, x + dx, y - dy)
      .quadraticCurveTo(x + 1, y + 7, x - dx, y + dy).fill({ color: tone, alpha: .93 });
    g.moveTo(x - dx, y + dy).quadraticCurveTo(x, y - 1, x + dx * .62, y - dy * .62)
      .stroke({ color: leaf ? 0xffda7b : 0xffdcd9, width: 1.5, alpha: .9 });
  }
}
