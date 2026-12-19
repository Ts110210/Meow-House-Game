import { coatOfLook, decodeLook, SPRITE, VISITORS, type Coat } from '../config';
import type { AssetStore } from '../assets';
import { eyes } from './pixelCat';

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const color = (hex: string) => [1, 3, 5].map(p => parseInt(hex.slice(p, p + 2), 16));

// The two painted sheets share poses with the pixel cats. Work in 64-unit
// reference coordinates, retaining the original alpha, brush grain and shading.
export function paintGouacheCoat(data: Uint8ClampedArray, cell: number, rows: readonly string[], coat: Coat) {
  const base = color(coat.body), belly = color(coat.belly), line = color(coat.line);
  const spot = color(coat.c2 ?? coat.shade), spot2 = color(coat.c3 ?? coat.shade);
  const shade = color(coat.shade), iris = color(coat.eye ?? '#80532d');
  const step = 64 / cell, pattern = coat.pattern ?? 'stripes';
  for (const [row, action] of rows.entries()) for (let f = 0; f < 4; f++) {
    const [ex, ey] = eyes[action][f];
    for (let v = 0; v < cell; v++) for (let u = 0; u < cell; u++) {
      const i = ((row * cell + v) * cell * 4 + f * cell + u) * 4;
      if (!data[i + 3]) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const x = u * step, y = v * step, dx = x - ex, dy = y - ey;
      // Keep cool bath foam, white eye glints, inner ears, rosy cheeks and tongue.
      if (b >= g || r - g < 9 || (r > 182 && (g - b) < (r - g) * .52)) continue;
      if (r < 115 && g < 65 && Math.abs(Math.abs(dx) - 4) < 2.3 && Math.abs(dy) < 2.9 && action !== 'sleep') {
        const light = clamp((dy + 1.5) * .32) * clamp((r - 32) / 36);
        for (let k = 0; k < 3; k++) data[i + k] = data[i + k] * (1 - light) + iris[k] * light;
        continue;
      }
      const wobble = .63 * Math.sin(x * .65 + y * .34) + .45 * Math.cos(y * .95 - x * .21);
      const head = (dx + 6) ** 2 + (dy + 4) ** 2 < 210;
      const flank = ((x - 21 + wobble) / 8.3) ** 2 + ((y - 41) / 7.5) ** 2;
      const tail = x < 27 + wobble && y < 34 + Math.cos(x * .3) * 2 + wobble && !head;
      const grain = (g - 146) * .24 + (r - 246) * .16;
      let fur = base;
      if (pattern === 'cow' || pattern === 'calico') {
        if (tail || flank < 1 || (dx + 11 + wobble) ** 2 + (dy + 10) ** 2 < 104 || (dx + 6) ** 2 + (dy + 4 + wobble) ** 2 < 38) {
          fur = pattern === 'cow' ? spot : spot2;
        } else if (pattern === 'calico' && ((dx - 5) ** 2 + (dy + 10 + wobble) ** 2 < 84 || (x - 14) ** 2 + (y - 45 + wobble) ** 2 < 74)) fur = spot;
      } else if (pattern === 'point') {
        if (tail || y > 51 + wobble || head && (dy < -9 + Math.sin(dx * .35) || dx ** 2 + (dy + wobble) ** 2 < 81)) fur = spot;
      } else if (pattern === 'tortie') {
        if (flank < 1 || head && (dx + 8) ** 2 + (dy + 7) ** 2 < 54 || tail && g < 126) fur = spot;
        else if (head && (dx - 4) ** 2 + (dy + 5) ** 2 < 35 || (x - 35) ** 2 + (y - 50 + wobble) ** 2 < 38) fur = spot2;
      }
      const edge = clamp((186 - r) / 76);
      const stripe = clamp((141 - g) / 40);
      const cream = clamp((g - 158) / 54);
      const brush = Math.max(-12, Math.min(14, grain + stripe * 14 - cream * 17));
      // Long coats have softly feathered highlights along the ruff and flanks.
      const tuft = coat.long ? 4 * Math.sin(7 * x + wobble + y * .5) * clamp((dy - 1) / 5) : 0;
      for (let k = 0; k < 3; k++) {
        const dark = pattern === 'stripes' ? shade[k] : fur[k] * .88;
        const wash = fur[k] + (dark - fur[k]) * stripe + brush + tuft;
        const lit = wash + ((pattern === 'point' && y > 51 ? spot : belly)[k] + (g - 225) * .5 - wash) * cream;
        data[i + k] = lit * (1 - edge) + (line[k] * .72 + (r - 110) * .26) * edge;
      }
    }
  }
}

export function gouacheCat(assets: AssetStore, spriteId: string, part: 'main' | 'climb' | 'idle') {
  if (assets.theme !== 'gouache') return null;
  const look = decodeLook(spriteId === 'npc:tabby' ? VISITORS.tabby.look : spriteId);
  if (!look && !spriteId.startsWith('default:')) return null;
  const id = look ? 'orange' : spriteId.slice(8);
  const source = assets.get((part === 'climb' ? 'pet2.' : 'pet.') + id);
  if (!source) return null;
  if (!look && part !== 'idle') return source;
  const rows = part === 'climb' ? SPRITE.rows2 : part === 'idle' ? ['idle'] : SPRITE.rows;
  const cv = document.createElement('canvas'), cell = source.width / 4;
  cv.width = source.width; cv.height = cell * rows.length;
  const ctx = cv.getContext('2d')!;
  ctx.drawImage(source, 0, 0);
  if (look) {
    const image = ctx.getImageData(0, 0, cv.width, cv.height);
    paintGouacheCoat(image.data, cell, rows, coatOfLook(look));
    ctx.putImageData(image, 0, 0);
  }
  return cv;
}
