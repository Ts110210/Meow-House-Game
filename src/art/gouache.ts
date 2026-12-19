import { mulberry } from './sketch';
import type { Env } from './room';

// 以晴天原画为底，保留屋瓦、窗格、树影和木结构的笔触。
export function gouacheOutdoor(key: string, original: HTMLCanvasElement, env: Env) {
  const night = env.time === 'night', dusk = env.time === 'dusk', snow = env.season === 'winter', rain = env.weather === 'rain' && !snow;
  if (!night && !dusk && !rain && !snow) return original;
  const roof = key === 'room.top', yard = key === 'room.zone.garden';
  const cv = document.createElement('canvas');
  const w = cv.width = original.width, h = cv.height = original.height;
  const c = cv.getContext('2d')!;
  c.drawImage(original, 0, 0);
  const image = c.getImageData(0, 0, w, h);
  const d = image.data;
  const tint = night ? [37, 53, 108] : rain ? [96, 127, 154] : dusk ? [255, 159, 129] : [211, 228, 241];
  for (let i = 0; i < d.length; i += 4) {
    const y = Math.floor(i / 4 / w) / h;
    const sky = d[i + 2] > d[i] && d[i + 1] > d[i] && (roof || y < .52);
    const white = snow && ((yard && y > .655 && d[i] < d[i + 1] * 1.12) ||
      (!roof && d[i + 1] > d[i] * 1.1 && !sky));
    const k = sky ? (night ? .85 : .56) : night ? .28 : rain ? .22 : dusk ? .13 : 0;
    for (let j = 0; j < 3; j++) {
      const base = white ? 207 + j * 9 + (d[i + j] - 145) * .35 : d[i + j];
      d[i + j] = base * (1 - k) + tint[j] * k;
    }
  }
  c.putImageData(image, 0, 0);
  if (night && !rain) {
    const random = mulberry(92);
    for (let i = 0; i < (roof ? 290 : 38); i++) {
      const x = random() * w, y = random() * h * (roof ? .56 : .36);
      const idx = (Math.floor(y) * w + Math.floor(x)) * 4;
      if (d[idx + 2] <= d[idx]) continue;
      c.beginPath(); c.arc(x, y, h * (.0006 + random() * .0017), 0, Math.PI * 2);
      c.fillStyle = '#fff3ca'; c.fill();
    }
  }
  return cv;
}
