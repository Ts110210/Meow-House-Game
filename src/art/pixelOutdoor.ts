import type { Env } from './room';
import { mulberry } from './sketch';

// 每层颜色对应原晴天图的一种天空色。以原图分区，换房间皮肤时也不会误改木梁和栏杆。
const SKY = [0x72b7dd, 0x80c6e4, 0x90cfe5, 0xabdfed, 0xc2e8eb, 0xe9f0da];
const DUSK = [0x876eaf, 0xb481ac, 0xe3979c, 0xffad87, 0xffc18e, 0xffdfa8];
const EVENING = [0x243063, 0x303c79, 0x39498a, 0x495b9d, 0x6078ad, 0x819ac1];
const RAIN = [0x7785a5, 0x889db5, 0xa3b4c3, 0xb8c8d1, 0xc3d4db, 0xd4dfe1];
const WINTER = [0x85b7d6, 0x9ccde1, 0xb1d8eb, 0xc5e4f1, 0xd8eff3, 0xe8f5f9];
function sky(env: Env) {
  if (env.time === 'night') return EVENING;
  if (env.weather === 'rain') return RAIN;
  if (env.time === 'dusk') return DUSK;
  return env.season === 'winter' ? WINTER : SKY;
}

export const pixelSkyColor = (env: Env) => sky(env)[0];

// 竖屏底栏下方也要接上院子的草地。房间皮肤可能自行调整草色，按底部最常见的颜色填充。
const grass = new WeakMap<HTMLCanvasElement, number>();
export function groundEdge(pic: HTMLCanvasElement) {
  const known = grass.get(pic);
  if (known !== undefined) return known;
  const row = pic.getContext('2d')!.getImageData(0, pic.height - 1, pic.width, 1).data;
  const count = new Map<number, number>();
  let best = 0, color = 0;
  for (let i = 0; i < row.length; i += 4) {
    const c = row[i] * 65536 + row[i + 1] * 256 + row[i + 2];
    const n = (count.get(c) ?? 0) + 1;
    count.set(c, n);
    if (n > best) { best = n; color = c; }
  }
  grass.set(pic, color);
  return color;
}

// 院子正上方没有房顶。竖屏抬头时露出的最后一段天空要与院子顶端相接，保留屋檐尖角。
export function joinGardenSky(top: HTMLCanvasElement, roof: HTMLCanvasElement, garden: HTMLCanvasElement) {
  const w = top.width, h = Math.floor(top.height / 6);
  const scale = roof.height / top.height;
  const sample = canvas(w, h);
  sample.drawImage(roof, roof.width - w * scale, roof.height - h * scale, w * scale, h * scale, 0, 0, w, h);
  const mask = sample.getImageData(0, 0, w, h).data;
  const ctx = top.getContext('2d')!;
  const layer = ctx.getImageData(0, top.height - h, w, h);
  const sky = garden.getContext('2d')!.getImageData(0, 0, 1, 1).data;
  for (let i = 0; i < mask.length; i += 4) {
    if (SKY.includes(mask[i] * 65536 + mask[i + 1] * 256 + mask[i + 2])) {
      layer.data[i] = sky[0]; layer.data[i + 1] = sky[1]; layer.data[i + 2] = sky[2];
    }
  }
  ctx.putImageData(layer, 0, top.height - h);
}

function canvas(w: number, h: number, img?: HTMLCanvasElement) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  if (img) ctx.drawImage(img, 0, 0, w, h);
  return ctx;
}

function paintSky(ctx: CanvasRenderingContext2D, env: Env, seed: number, view: 'roof' | 'garden' | 'balcony' | 'window') {
  const { width: w, height: h } = ctx.canvas;
  const palette = sky(env);
  const random = mulberry(seed);
  const night = env.time === 'night', rain = env.weather === 'rain', dusk = env.time === 'dusk';
  const wide = view === 'roof', window = view === 'window';
  const band = Math.ceil(h / 6);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = '#' + palette[i].toString(16);
    ctx.fillRect(0, band * i, w, band);
  }
  if (night && !rain) {
    for (let i = 0; i < w * h / 600; i++) {
      const x = Math.floor(random() * w), y = Math.floor(random() * h);
      ctx.fillStyle = i % 4 ? '#d0dafa' : '#ffeaaf';
      ctx.fillRect(x, y, 1, 1);
      if (i % 7 === 0) {
        ctx.fillRect(x - 1, y, 3, 1);
        ctx.fillRect(x, y - 1, 1, 3);
      }
    }
  }
  // 屋顶上的月亮靠近平顶看星位置。窗景的月亮在右上窗格中。
  if (!rain && view !== 'garden') {
    const r = window ? Math.max(3, Math.round(w / 10)) : 12;
    const cx = Math.round(w * (wide ? 0.68 : window ? 0.71 : 0.73));
    const cy = Math.round(h * (window ? 0.29 : dusk ? 0.435 : 0.23));
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = x * x + y * y;
      if (d > r * r || (night && (x - 0.47 * r) ** 2 + (y + 0.32 * r) ** 2 < (r * 0.84) ** 2)) continue;
      ctx.fillStyle = d > (r - 1) ** 2 ? '#ffcb75' : '#fff4bf';
      ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  if (night && !rain) return;
  const scale = window ? 0.48 : 1;
  const clouds = rain ? 8 : 4;
  for (let i = 0; i < clouds * (wide ? 5 : 1); i++) {
    const cx = Math.floor(random() * w), cy = Math.floor((random() * 0.36 + 0.1) * h);
    for (let a = 0; a < 3; a++) {
      const r = Math.round((10 + random() * 13) * scale), y = cy - Math.round(random() * 8 * scale);
      for (let j = -Math.round(r * 0.6); j < 4 * scale; j++) {
        ctx.fillStyle = rain ? night ? '#444c74' : '#a1b0c4' : dusk ? '#ffdfc1' : '#fff8dc';
        const n = Math.round(Math.sqrt(Math.max(0, r * r - (j * 1.5) ** 2)));
        ctx.fillRect(cx + Math.round(a * 13 * scale) - n, y + j, n * 2, 1);
      }
    }
  }
}

const SNOW = new Map([
  [0x9ac768, 0xe7f4fb], [0x7ab866, 0xc2ddea], [0xbbde78, 0xffffff], [0xffac91, 0xc3deea],
  [0x86b6b1, 0xb0cee1], [0x639e92, 0x94b6ce], [0x417c75, 0x7098b0], [0x52aaa0, 0xa6c9d7],
  [0x99ddbf, 0xebf3f6], [0x297478, 0x6592ac],
]);
const GOLD = new Map([[0x9ac768, 0xe5bd73], [0x7ab866, 0xc69156], [0xbbde78, 0xffdb84],
  [0x52aaa0, 0xe99651], [0x99ddbf, 0xffc469], [0x297478, 0x964638]]);
const CLOUDS = [0xd9f7e2, 0xfff8dc];

export function pixelOutdoor(key: string, pic: HTMLCanvasElement, base: HTMLCanvasElement, env: Env) {
  const roof = key === 'room.top', garden = key === 'room.zone.garden';
  const snow = env.season === 'winter';
  if (env.time === 'day' && env.weather !== 'rain' && !snow && env.season !== 'autumn') return pic;
  const w = base.width / 2, h = base.height / 2;
  const ctx = canvas(w, h, pic);
  const layer = ctx.getImageData(0, 0, w, h);
  const data = layer.data;
  const ref = pic === base ? data : canvas(w, h, base).getImageData(0, 0, w, h).data;
  const atmosphere = canvas(w, h);
  paintSky(atmosphere, env, roof ? 1 : garden ? 2 : 3, roof ? 'roof' : garden ? 'garden' : 'balcony');
  const background = atmosphere.getImageData(0, 0, w, h).data;
  const seasonal = snow ? SNOW : env.season === 'autumn' ? GOLD : undefined;
  const skyline = new Int16Array(w);
  for (let i = 0, offset = 0; i < w * h; i++, offset += 4) {
    const x = i % w, y = Math.floor(i / w);
    const color = ref[offset] * 65536 + ref[offset + 1] * 256 + ref[offset + 2];
    const bulb = !roof && !garden && y === 38 && [20, 63, 106, 149, 192].includes(x);
    const cloud = !bulb && y < 133 && CLOUDS.includes(color) && (roof || garden || (x >= 10 && y >= 16));
    if (SKY.includes(color) || cloud) {
      data[offset] = background[offset]; data[offset + 1] = background[offset + 1]; data[offset + 2] = background[offset + 2];
      continue;
    }
    let fill = seasonal?.get(color);
    if (snow && roof) {
      if (!skyline[x]) skyline[x] = y;
      const depth = y - skyline[x];
      if (depth <= 5 + Math.round(Math.cos(x * 0.11) * 2)) fill = depth < 3 ? 0xf6fcff : 0xbcd8e8;
      else if (color === 0xffb875) fill = 0xe4f3fb;
    }
    if (snow && garden && y >= 280 && [0xfff8dc, 0xffe9ac, 0xe69047].includes(color)) fill = 0xfefeff;
    if (snow && !garden && !roof && y >= 204 && y <= 207) fill = y === 207 ? 0xb2cbdf : 0xf5fbff;
    if (fill != null) {
      data[offset] = fill >> 16; data[offset + 1] = (fill >> 8) & 255; data[offset + 2] = fill & 255;
    }
  }
  ctx.putImageData(layer, 0, 0);
  return ctx.canvas;
}

export function pixelWindow(w: number, h: number, env: Env, seed: number) {
  const width = Math.max(1, Math.round(w / 2)), height = Math.max(1, Math.round(h / 2));
  const ctx = canvas(width, height);
  paintSky(ctx, env, seed + 100, 'window');
  const [far, near, leaves] = {
    winter: ['#b9d5e2', '#8ab2ca', '#eaf8ff'],
    autumn: ['#d8aa65', '#b76543', '#ffb351'],
    summer: ['#6eafa2', '#408077', '#83bb61'],
    spring: ['#88b797', '#589282', '#f9a7ad'],
  }[env.season];
  for (let x = 0; x < width; x++) {
    const small = Math.cos((x + seed) * 0.17) * 0.024;
    const y = Math.round(height * (0.7 + Math.cos(x / width * 6 + seed) * 0.1 + small));
    ctx.fillStyle = far; ctx.fillRect(x, y, 1, height);
    const foreground = Math.round(height * (0.86 + Math.sin(x / width * 7 + seed) * 0.074 - small));
    ctx.fillStyle = near; ctx.fillRect(x, foreground, 1, height);
    ctx.fillStyle = leaves; ctx.fillRect(x, foreground, 1, 2);
    if (x % 7 === 0) ctx.fillRect(x + 1, foreground + 4, 2, 1);
  }
  return ctx.canvas;
}
