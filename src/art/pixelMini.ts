import type { AssetStore } from '../assets';
import { pixelIcon } from './icons';

export interface MiniArt {
  assets: AssetStore;
  room: string;
  skin: (kind: string) => string;
}

// 每局只合成一次。鱼的活动范围和池边共用同一个椭圆。
export function miniBackdrop(art?: MiniArt, pond?: { x: number; y: number; rx: number; ry: number }) {
  if (!art?.assets.preview) return;
  const painted = art.assets.theme === 'gouache';
  const bg = document.createElement('canvas');
  const scale = painted ? 3 : 1;
  bg.width = 180 * scale; bg.height = 150 * scale;
  const c = bg.getContext('2d')!;
  c.scale(scale, scale);
  c.imageSmoothingEnabled = painted;
  if (!pond) {
    const room = art.assets.getSkinned('room.zone.living', art.room);
    if (!room) return;
    c.drawImage(room, 0, room.height / 2, room.width, room.height / 2, 0, 0, 180, 150);
    const place = (key: string, x: number, y: number, width: number) => {
      const img = art.assets.getSkinned(key, art.skin(key.split('.')[1]));
      if (!img) return;
      const height = Math.round(img.height * width / img.width);
      c.drawImage(img, x, y - height, width, height);
    };
    place('decor.painting', 111, 53, 55);
    place('object.sofa', 14, 97, 74);
    place('decor.bigplant', 136, 107, 37);
    place('decor.bigrug', 16, 146, 148);
    return bg;
  }

  const cx = pond.x / 2, cy = pond.y / 2, rx = pond.rx / 2, ry = pond.ry / 2;
  if (painted) {
    const grass = art.assets.get('room.zone.garden');
    const pool = art.assets.getSkinned('object.pond', art.skin('pond'));
    if (grass && pool) {
      c.drawImage(grass, grass.width * .05, grass.height * .67, grass.width * .9, grass.height * .33, 0, 0, 180, 150);
      c.drawImage(pool, cx - rx - 10, cy - ry - 12, (rx + 10) * 2, (ry + 12) * 2);
      return bg;
    }
  }
  const dot = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  function oval(x: number, y: number, a: number, b: number, color: string) {
    for (let j = -b; j <= b; j++) {
      const r = Math.round(a * Math.sqrt(1 - j * j / (b * b)));
      dot(x - r, y + j, 2 * r + 1, 1, color);
    }
  }
  dot(0, 0, 180, 150, '#93c966');
  for (let i = 0; i < 440; i++) {
    const x = i * 79 % 181, y = (i * 123 + i * i) % 151;
    dot(x, y, 3, 1, '#78ae59'); dot(x + 1, y - 1, 2, 1, '#b8dc70');
    if (i % 7 === 0) { dot(x, y, 3, 2, '#fff5d0'); dot(x + 1, y, 1, 1, '#f89942'); }
  }
  oval(cx, cy + 2, rx + 7, ry + 6, '#477e51');
  for (let i = 0; i < 54; i++) {
    const a = i * Math.PI / 27, x = cx + (rx + 2) * Math.cos(a), y = cy + (ry + 2) * Math.sin(a);
    oval(x, y, 6, 5, '#714340'); oval(x, y - 1, 5, 4, i % 3 ? '#ce8c5f' : '#ac7161');
    dot(x - 3, y - 4, 5, 1, '#ffdda1');
  }
  oval(cx, cy, rx, ry, '#246371');
  oval(cx, cy + 1, rx - 1, ry - 2, '#93dec3');
  oval(cx, cy + 1, rx - 4, ry - 4, '#54bdba');
  oval(cx, cy, rx - 10, ry - 9, '#429eae');
  for (let i = 0; i < 58; i++) {
    const x = i * 37 % 151 - 75, y = i * 23 % 97 - 48;
    if ((x / rx) ** 2 + (y / ry) ** 2 < .73) {
      dot(cx + x, cy + y, i % 5 + 2, 1, '#73ccca');
      dot(cx + x + 4, cy + y - 1, 2, 1, '#a8e4db');
    }
  }
  for (const [x, y] of [[20, 57], [30, 45], [136, 113], [150, 106], [158, 95]]) {
    oval(x, y, 7, 4, '#216961'); oval(x, y - 1, 6, 3, '#94c957');
    dot(x - 4, y - 2, 4, 1, '#d6ea7a');
    const flower = pixelIcon('🪷');
    if (flower && x % 3 === 0) c.drawImage(flower, x - 7, y - 11, 14, 14);
  }
  return bg;
}

export function splash(c: CanvasRenderingContext2D, x: number, y: number, phase: number) {
  if (phase < 0 || phase > 1) return;
  c.save();
  c.globalAlpha = 1 - phase;
  for (let i = 0; i < 9; i++) {
    const a = i * 2 * Math.PI / 9;
    const dx = Math.cos(a) * (10 + phase * 32), dy = Math.sin(a) * (6 + phase * 20) - Math.sin(phase * Math.PI) * 19;
    c.fillStyle = '#236877'; c.fillRect(Math.round(x + dx), Math.round(y + dy), 4, 6);
    c.fillStyle = '#eaffea'; c.fillRect(Math.round(x + dx), Math.round(y + dy), 4, 4);
  }
  c.restore();
}
