// 瞬间相册里的照片：游戏自己抓拍的时刻。照片不存图片，只存「谁、在哪、在做什么」，要看的时候用背景、家具和宠物的动作帧拼出来，
// 所以换了正式素材之后，旧照片也会跟着变成新画风。每种瞬间里宠物站在哪、做什么动作，写在下面的 LAYOUT 里。
import { CONFIG, DECOR, FIRSTS, MOMENTS, SPRITE, ZONES, type ActionName, type DayTime, type Season } from '../config';
import type { AssetStore } from '../assets';
import { ASSETS, PIXEL_ART } from '../assets.config';
import { pixelIcon } from './icons';
import { pixelOutdoor, pixelWindow } from './pixelOutdoor';
import { gouacheOutdoor } from './gouache';
import { hideSpot, tunnelHole } from './hideaway';
import { drawObject, drawTop, drawWindowView, drawZone } from './room';
import { drawDecor } from './decor';
import { drawFrame, type SpriteSet } from '../sprites';

/** 一只宠物在照片里的位置（按 432×720 的区域算，x、y 是脚底）、动作、用第几帧、是不是朝左 */
type Pose = [x: number, y: number, action: ActionName, frame: number, flip?: boolean];
/** objects = 这张照片里要画的家具；front = 画完宠物之后，再把这件家具的前半边盖上去（宠物在它里面）；guest = 最后一个位置给邻居猫 */
/** at = 写这些位置时那件家具在哪（种类、x、底边 y、高度）：家具挪了、变大了，照片里的宠物跟着挪 */
const LAYOUT: Record<string, { at?: [string, number, number, number]; objects: string[]; front?: string; poses: Pose[]; guest?: boolean; note?: string }> = {
  bedFull: { at: ['bed', 240, 566, 150], objects: ['nightstand', 'bed'], poses: [[176, 491, 'sleep', 0], [257, 491, 'sleep', 1], [339, 491, 'sleep', 2, true]] },
  treeFull: { at: ['cattree', 330, 566, 340], objects: ['sofa', 'cattree'], poses: [[282, 273, 'sit', 0], [380, 380, 'sleep', 1, true], [290, 487, 'idle', 0]] },
  fishing: { at: ['pond', 262, 700, 84], objects: ['pond'], poses: [[84, 662, 'fish', 2], [190, 608, 'fish', 1], [334, 608, 'fish', 2, true]] },
  butterfly: { at: ['pond', 262, 700, 84], objects: ['pond'], poses: [[150, 604, 'fish', 1], [236, 604, 'jump', 2, true]] },
  // 屋顶那一层：从平顶右边裁一块（ROOF_X 起 432 宽），两只坐在平顶上
  stargaze: { objects: [], poses: [[153, 440, 'sit', 0, true], [253, 440, 'sit', 2, true]] },
  groom: { objects: ['sofa'], poses: [[208, 640, 'groom', 0], [308, 642, 'happy', 1, true], [82, 645, 'sit', 0]] },
  box: { at: ['box', 340, 654, 92], objects: ['door', 'box'], front: 'box', poses: [[340, 650, 'idle', 0]] },
  tunnel: { at: ['tunnel', 170, 672, 80], objects: ['tunnel'], front: 'tunnel', poses: [[251, 670, 'idle', 0]] },
  rainWatch: { objects: ['counter', 'bowl'], poses: [[121, 306, 'sit', 0], [300, 660, 'sit', 2, true]] },
  heater: { at: ['heater', 238, 656, 129], objects: ['nightstand', 'bed', 'heater'], poses: [[96, 586, 'sleep', 0], [140, 655, 'sit', 1], [346, 646, 'sleep', 2, true]] },
  sulk: { objects: ['sofa'], poses: [[216, 650, 'sit', 3, true]], note: '哼' },
  neighbor: { objects: ['sofa'], guest: true, poses: [[148, 644, 'play', 1], [288, 646, 'play', 2, true]] },
  // 「第一次」纪念册（照片的 kind 是 first_ 加 FIRSTS 的键），都只有这一只猫（交朋友那张加上邻居）
  first_meal: { at: ['bowl', 135, 661, 44], objects: ['counter', 'bowl'], poses: [[214, 664, 'eat', 1, true]] },
  first_pet: { objects: ['sofa'], poses: [[236, 650, 'happy', 1]] },
  first_treeTop: { at: ['cattree', 320, 612, 380], objects: ['sofa', 'cattree'], poses: [[282, 273, 'sit', 0]] },
  first_roof: { objects: [], poses: [[250, 440, 'sit', 0, true]] },
  first_trip: { objects: [], poses: [[312, 652, 'happy', 0, true]] },
  first_friend: { objects: ['sofa'], guest: true, poses: [[148, 644, 'play', 1], [288, 646, 'play', 2, true]] },
  first_grewYouth: { objects: ['sofa'], poses: [[226, 650, 'sit', 0]] },
  first_grewAdult: { objects: ['sofa'], poses: [[226, 650, 'stretch', 1]] },
  first_bond: { objects: ['sofa'], poses: [[226, 650, 'groom', 0]] },
};

/** 屋顶的照片从上层图的哪里开始裁（平顶的右边，和游戏里看星星的位置一样） */
const ROOF_X = 2364;
/** PET = 「最初设计」大小的猫在照片里画多大（432 宽的区域里），每只再乘自己的大小 */
const W = 432, TOP = 100, VIEW_H = 576, OUT_W = 480, OUT_H = 640, PET = 201.6;

export interface MomentInfo { kind: string; season: string; time: string }

/** sets = 照片里每只宠物的精灵图（按 petIds 的顺序）；guest = 邻居猫的精灵图；skin = 每件家具现在用哪款皮肤；room = 房间风格 */
export function renderMoment(m: MomentInfo, sets: (SpriteSet | undefined)[], opts: { assets?: AssetStore; guest?: SpriteSet; /** 每只的大小（按最初设计算，和 sets 同顺序；邻居的在 guest 那个位置） */ sizes?: number[]; /** 这个区域里摆着的装饰（照片里也画出来） */ decor?: { kind: string; x: number; y: number }[]; skin?: (kind: string) => string; room?: string } = {}): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = OUT_W; cv.height = OUT_H; const c = cv.getContext('2d')!;
  const def = m.kind.startsWith('first_') ? FIRSTS[m.kind.slice(6)] : MOMENTS[m.kind], lay = LAYOUT[m.kind]; if (!def || !lay) return cv;
  const zi = ZONES.findIndex((z) => z.id === def.zone); const time = m.time as DayTime, season = m.season as Season;
  const k = OUT_W / W; c.save(); c.scale(k, k); c.translate(0, -TOP);
  const env = { time, season, weather: m.kind === 'rainWatch' ? 'rain' as const : 'clear' as const };
  const assets = opts.assets, pixel = assets?.theme === 'pixel';
  c.imageSmoothingEnabled = !pixel;
  const key = def.zone === 'roof' ? 'room.top' : 'room.zone.' + def.zone;
  let bg = assets?.getSkinned(key, opts.room);
  const outdoors = ['roof', 'balcony', 'garden'].includes(def.zone);
  if (outdoors && bg && assets?.isBundled(key, bg)) {
    if (assets.isPixel(bg)) bg = pixelOutdoor(key, bg, assets.get(key)!, env);
    else if (assets.theme === 'gouache') bg = gouacheOutdoor(key, bg, env);
    else if (time !== 'day' || season === 'winter') bg = undefined;
  }
  if (bg && def.zone === 'roof') {
    const scale = bg.width / ASSETS.room.full.size[0];
    c.drawImage(bg, ROOF_X * scale, 0, W * scale, bg.height, 0, 0, W, 720);
  } else c.drawImage(bg ?? (def.zone === 'roof' ? drawTop(ROOF_X, W, env, opts.room) : drawZone(def.zone, zi, env, opts.room)), 0, 0, W, 720);
  const cache = new Map<string, HTMLCanvasElement | null>();
  function picture(kind: string) {
    if (!cache.has(kind)) {
      const skin = ASSETS.objects[kind]?.seasonal ? season : opts.skin?.(kind);
      cache.set(kind, assets?.getSkinned('object.' + kind, skin) ?? drawObject(kind, skin));
    }
    return cache.get(kind);
  }
  const obj = (kind: string, from = 0) => {
    const d = ASSETS.objects[kind], img = picture(kind); if (!d || !img) return;
    const h = d.height, w = (h * img.width) / img.height;
    if (d.glass) {
      const [x0, y0, x1, y1] = d.glass;
      const gw = w * (x1 - x0), gh = h * (y1 - y0);
      const gx = d.x - w / 2 + x0 * w, gy = d.y - h + y0 * h;
      c.drawImage((pixel ? pixelWindow : drawWindowView)(gw, gh, env, d.x), gx, gy, gw, gh);
      if (env.weather === 'rain') {
        c.fillStyle = season === 'winter' ? '#fffdf6' : '#d7ebf9';
        for (let i = 0; i < 18; i++) {
          const x = gx + (i * 37) % (gw - 4), y = gy + (i * 29 + i * i * 7) % (gh - 12);
          if (season === 'winter') c.fillRect(x, y, 3, 3);
          else { c.fillRect(x + 2, y, 2, 6); c.fillRect(x, y + 6, 2, 6); }
        }
      }
    }
    c.drawImage(img, 0, img.height * from, img.width, img.height * (1 - from), d.x - w / 2, d.y - h + h * from, w, h * (1 - from));
    if (kind === 'bowl') {
      const food = assets?.get('prop.bowlFood');
      if (food) c.drawImage(food, d.x - w / 2, d.y - h, w, h);
    }
  };
  // 照片里画：铺在地上的装饰 → 墙上的装饰 → 这个区域的固定家具、照片要的家具、摆在地上的装饰（按底边排前后）
  const dec = (d: { kind: string; x: number; y: number }) => {
    const dd = DECOR[d.kind], skin = opts.skin?.(d.kind);
    const img = assets?.getSkinned('decor.' + d.kind, skin) ?? drawDecor(d.kind, skin);
    if (dd && img) {
      const h = dd.height, w = h * img.width / img.height;
      c.drawImage(img, d.x - w / 2, d.y - h, w, h);
    }
  };
  const decor = opts.decor ?? [];
  decor.filter((d) => DECOR[d.kind]?.layer === 'floor').forEach(dec); decor.filter((d) => DECOR[d.kind]?.layer === 'wall').forEach(dec);
  const kinds = new Set([...Object.entries(ASSETS.objects).filter(([, d]) => d.zone === def.zone && !d.needsOwned).map(([k2]) => k2), ...lay.objects]);
  const draws = [...kinds].map(kind => ({ y: ASSETS.objects[kind].flat ? -1 : ASSETS.objects[kind].y, fn: () => obj(kind) }));
  for (const d of decor) if (DECOR[d.kind]?.layer === 'stand') draws.push({ y: d.y, fn: () => dec(d) });
  draws.sort((a, b) => a.y - b.y).forEach((d) => d.fn());
  const cast = [...sets]; if (lay.guest && opts.guest) cast[lay.poses.length - 1] = opts.guest;
  const sz = [...(opts.sizes ?? [])]; if (lay.guest && opts.guest && opts.sizes?.length) sz[lay.poses.length - 1] = opts.sizes[opts.sizes.length - 1];
  // 家具挪过、变大过：宠物的位置按家具现在的位置和大小换算
  const at = lay.at ? ASSETS.objects[lay.at[0]] : null; const r = at ? at.height / lay.at![3] : 1;
  const place = (x: number, y: number): [number, number] => at ? [Math.max(40, Math.min(W - 40, at.x + (x - lay.at![1]) * r)), at.y - (lay.at![2] - y) * r] : [x, y];
  const icon = (symbol: string, x: number, y: number, size: number) => {
    const img = pixelIcon(symbol);
    if (img) c.drawImage(img, x - size / 2, y - size / 2, size, size);
  };
  if (m.kind === 'fishing' && at) {
    icon('🐟', at.x - 49, at.y - 46, 40);
    icon('🐟', at.x + 39, at.y - 33, 32);
  }
  lay.poses.forEach(([x0, y0, action, frame, flip], i) => {
    const set = cast[i]; if (!set) return;
    let [x, y] = place(x0, y0);
    const P = PET * ASSETS.petScale * (sz[i] ?? 0.85), sc = P / SPRITE.cell;
    c.save();
    if (at && lay.at) {
      const kind = lay.at[0], img = picture(kind);
      if (img) {
        const h = at.height, w = h * img.width / img.height;
        const pixelArt = !!assets?.isPixel(img);
        const bundled = assets?.isBundled('object.' + kind, img);
        const hide = bundled && hideSpot(kind, pixelArt, at.x, at.y, w, h, sc, action === 'sleep');
        const perch = (pixelArt ? PIXEL_ART : ASSETS).perchOnArt[kind]?.[i];
        if (perch && bundled) {
          x = Math.min(at.x + w * perch[0], W - 15 - 0.36 * P); y = at.y - h * perch[1];
        } else if (hide) {
          if (kind === 'tunnel') {
            const hole = tunnelHole(pixelArt, at.x, at.y, w, h);
            c.beginPath(); c.ellipse(hole.x, hole.y, hole.rx, hole.ry, 0, 0, 2 * Math.PI);
            if (pixelArt) { c.fillStyle = '#63263a'; c.fill(); }
            c.clip();
          } else if (!pixelArt) {
            const rim = at.y - h * (1 - at.frontFrom!);
            c.beginPath(); c.rect(0, 0, W, rim); c.clip();
          }
          x = hide.x; y = hide.y;
        } else if (kind === 'bowl' && at.mouth) {
          const [l, t, r, b] = at.mouth;
          x = at.x + w * (l + (r - l) * 0.86 - 0.5) + (SPRITE.mouth[0] - SPRITE.cell / 2) * sc;
          y = at.y + h * (t + (b - t) * 0.6 - 1) - (SPRITE.mouth[1] - SPRITE.cell * 0.9) * sc;
        }
      }
    } else if (m.kind === 'rainWatch' && !i) {
      const d = ASSETS.objects.kitchenWindow; x = d.x; y = d.y - d.height * 0.05;
    }
    drawFrame(c, set, action, frame, x - P / 2, y - P * 0.9, P, !!flip);
    c.restore();
  });
  const paintedTunnel = lay.front === 'tunnel' && assets?.isBundled('object.tunnel', picture('tunnel') ?? undefined) && !pixel;
  if (lay.front && !paintedTunnel) obj(lay.front, ASSETS.objects[lay.front]?.frontFrom ?? 0);
  if (lay.note && !pixel) { const [x, y] = place(lay.poses[0][0], lay.poses[0][1]); c.fillStyle = '#E88A7A'; c.beginPath(); c.roundRect(x - 26, y - PET * 0.86, 52, 34, 17); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 20px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(lay.note, x, y - PET * 0.86 + 24); }
  if (m.kind === 'butterfly') icon('🦋', 193, 440, 52);
  if (m.kind === 'first_trip') icon('🧳', 184, 606, 104);
  if (m.kind === 'first_pet' || m.kind === 'first_friend' || m.kind === 'first_bond' || m.kind === 'groom') icon('💗', 224, 470, 48);
  if (lay.note) icon('😾', 220, 463, 52);
  c.restore();
  // 傍晚和夜里：和游戏里一样整张压暗一点（屋里偏暖，露天偏蓝）
  if (time !== 'day') { const tone = CONFIG.light[time]; c.globalCompositeOperation = 'multiply'; c.fillStyle = ['balcony', 'garden', 'roof'].includes(def.zone) ? tone.outdoor : tone.indoor; c.fillRect(0, 0, OUT_W, OUT_H); c.globalCompositeOperation = 'source-over'; }
  // 相片的白边
  c.strokeStyle = '#FFFDF6'; c.lineWidth = 14; c.strokeRect(7, 7, OUT_W - 14, OUT_H - 14);
  return cv;
}
