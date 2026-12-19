// 本机导入模式优先读取上传图。像素缺图依次回退到内置水粉、程序绘制。
import { ASSETS, PIXEL_ART, resolveArtTheme, type ArtTheme } from './assets.config';
import { DESTS, FUR_COLORS, SEASON_NAMES, ZONES, DECOR, SKINS, ROOM_THEMES, DEFAULT_ROOM, DEFAULT_SKIN } from './config';
import { blobs, kv } from './platform/storage';
import { fileToDataUrl, knockOutWhite, loadImage } from './sprites';
import { loadIcons } from './art/icons';

export type Pic = HTMLCanvasElement;
// 皮肤和自定义槽位大多没有内置文件，避免首次打开时逐个发起无效请求。
declare const __MEOW_IMAGES__: string[];
const bundled = typeof __MEOW_IMAGES__ === 'undefined' ? null : new Set(__MEOW_IMAGES__);
export interface Slot { key: string; group: string; name: string; src: string; hint: string; kind: 'room' | 'object' | 'pet' | 'postcard' | 'avatar' }

export const ART_THEME_KEY = 'meow-art-theme';
export const LEGACY_PREVIEW_KEY = 'meow-gouache-preview';
export function selectedTheme(dev: boolean) {
  return resolveArtTheme(dev, kv.get(ART_THEME_KEY), kv.get(LEGACY_PREVIEW_KEY));
}

export class AssetStore {
  theme: ArtTheme = 'auto';
  get preview() { return this.theme !== 'auto'; }
  private pixelArt = new WeakSet<Pic>();
  private paintedVariants = new WeakSet<Pic>();
  private colorVariants = new Map<string, Pic>();
  isPixel(pic?: Pic) { return !!pic && this.pixelArt.has(pic); }
  private pics = new Map<string, Pic>();
  private from = new Map<string, 'file' | 'upload'>();
  private listeners = new Set<(key: string) => void>();

  slots(): Slot[] {
    const out: Slot[] = [];
    out.push({ key: 'room.strip', group: '房间背景', name: `长图（盖住左边 ${ASSETS.room.strip.coverZones} 个区域）`, src: ASSETS.room.strip.src, hint: '约 3:1，建议 2160×720', kind: 'room' });
    out.push({ key: 'room.full', group: '房间背景', name: '整张图（上下两层：屋顶和天空、8 个区域）', src: ASSETS.room.full.src, hint: '3456×1440，也可以是它的 2 倍、3 倍或比例差一点的大图（越大在手机上放大越清楚）；有它就不用别的背景图；按 docs/构图底稿.png 的构图生成', kind: 'room' });
    out.push({ key: 'room.top', group: '房间背景', name: '上面一层（屋顶和天空）', src: ASSETS.room.top, hint: '3456×720，横向 8 等分对着下面 8 个区域', kind: 'room' });
    for (const z of ZONES) out.push({ key: `room.zone.${z.id}`, group: '房间背景', name: `${z.name}（单独一张）`, src: ASSETS.room.zones[z.id], hint: '3:5，建议 432×720 的倍数', kind: 'room' });
    for (const [k, d] of Object.entries(ASSETS.objects)) {
      // 跟着季节换图的（院子的树）：四季各一张，没有默认那张
      if (d.seasonal) { for (const [sid, sn] of Object.entries(SEASON_NAMES)) out.push({ key: `object.${k}@${sid}`, group: '家具和物品', name: `${d.label}（${sn}）`, src: d.src.replace(/\.png$/, `-${sid}.png`), hint: `透明背景 PNG，显示高度 ${d.height}`, kind: 'object' }); continue; }
      out.push({ key: `object.${k}`, group: '家具和物品', name: d.label, src: d.src, hint: `透明背景 PNG，显示高度 ${d.height}`, kind: 'object' });
    }
    for (const [k, src] of Object.entries(ASSETS.decor)) out.push({ key: `decor.${k}`, group: '装饰', name: DECOR[k]?.name ?? k, src, hint: `透明背景 PNG，底边贴地，显示高度 ${DECOR[k]?.height ?? 80}`, kind: 'object' });
    for (const [k, d] of Object.entries(ASSETS.wants)) out.push({ key: `want.${k}`, group: '猫头上「想要」的小气泡', name: d.label, src: d.src, hint: '透明背景 PNG，正方形，整个气泡连里面的图标一起画，尖角朝下（指着猫的头）', kind: 'object' });
    for (const [k, d] of Object.entries(ASSETS.props)) out.push({ key: `prop.${k}`, group: '吃饭时摆在地上的', name: d.label, src: d.src, hint: d.height ? `透明背景 PNG，底边贴地，显示高度 ${d.height}` : '透明背景 PNG，和饭碗的图一样大、对齐，只画碗里那堆粮（满的样子）', kind: 'object' });
    for (const [k, src] of Object.entries(ASSETS.pets)) out.push({ key: `pet.${k}`, group: '默认宠物精灵图', name: FUR_COLORS[k]?.name ?? k, src, hint: '4 列，每格 256×256，每行一个动作', kind: 'pet' });
    for (const [k, src] of Object.entries(ASSETS.pets)) out.push({ key: `pet2.${k}`, group: '默认宠物精灵图（第二张：爬梯子等）', name: FUR_COLORS[k]?.name ?? k, src: src.replace(/\.png$/, '-2.png'), hint: '4 列，每格 256×256；第 1 行爬梯子，后面的行留给以后的新动作', kind: 'pet' });
    for (const [k, src] of Object.entries(ASSETS.pets)) out.push({ key: `avatar.${k}`, group: '默认宠物头像', name: FUR_COLORS[k]?.name ?? k, src: src.replace(/\.png$/, '-avatar.png'), hint: '正方形，建议 256×256', kind: 'avatar' });
    // 皮肤和房间风格的图片：文件名 = 默认款的文件名加上「-皮肤名」，比如 objects/bed-mint.png、room/strip-seaside.png
    const withId = (src: string, id: string) => src.replace(/\.png$/, `-${id}.png`);
    for (const r of ROOM_THEMES.slice(1)) {
      out.push({ key: `room.strip@${r.id}`, group: `房间风格 · ${r.name}`, name: '长图', src: withId(ASSETS.room.strip.src, r.id), hint: '和默认的长图一样的尺寸和布局（地板线、分界线共用）', kind: 'room' });
      out.push({ key: `room.full@${r.id}`, group: `房间风格 · ${r.name}`, name: '整张图', src: withId(ASSETS.room.full.src, r.id), hint: '和默认的整张图一样大、一样的构图', kind: 'room' });
      out.push({ key: `room.top@${r.id}`, group: `房间风格 · ${r.name}`, name: '上面一层（屋顶和天空）', src: withId(ASSETS.room.top, r.id), hint: '和默认的那张一样大', kind: 'room' });
      for (const z of ZONES) out.push({ key: `room.zone.${z.id}@${r.id}`, group: `房间风格 · ${r.name}`, name: `${z.name}（单独一张）`, src: withId(ASSETS.room.zones[z.id], r.id), hint: '3:5，和默认的那张一样大', kind: 'room' });
    }
    for (const k of SKINS.slice(1)) {
      for (const [o, d] of Object.entries(ASSETS.objects)) if (!d.seasonal) out.push({ key: `object.${o}@${k.id}`, group: `皮肤 · ${k.name}`, name: d.label, src: withId(d.src, k.id), hint: '和默认款一样的大小和轮廓，底边贴地', kind: 'object' });
      for (const [o, src] of Object.entries(ASSETS.decor)) out.push({ key: `decor.${o}@${k.id}`, group: `皮肤 · ${k.name}`, name: DECOR[o]?.name ?? o, src: withId(src, k.id), hint: '和默认款一样的大小和轮廓，底边贴地', kind: 'object' });
    }
    for (const d of DESTS) out.push({ key: `postcard.${d.id}`, group: '明信片背景', name: d.name, src: ASSETS.postcards[d.id], hint: '3:2，建议 1200×800', kind: 'postcard' });
    return out;
  }

  get(key: string): Pic | undefined {
    // 自己上传了猫的主图时，不能串用水粉猫的头像和爬梯子动作。
    if (this.from.get(key) === 'file' && (key.startsWith('avatar.') || key.startsWith('pet2.'))
        && this.from.get('pet.' + key.split('.')[1]) === 'upload') return undefined;
    return this.pics.get(key);
  }
  /** 从内置原图生成各款皮肤，保留窗格、笔触和透明边缘。 */
  getSkinned(key: string, id?: string): Pic | undefined {
    const variant = id && this.pics.get(`${key}@${id}`);
    if (variant) return variant;
    const base = key.startsWith('room.') ? DEFAULT_ROOM : DEFAULT_SKIN;
    const pic = this.pics.get(key);
    if (!id || id === base || this.from.get(key) === 'upload') return pic;
    if (!pic || (!this.isPixel(pic) && this.theme !== 'gouache')) return undefined;
    const name = key + '@' + id;
    const cached = this.colorVariants.get(name);
    if (cached) return cached;
    const palette = key.startsWith('room.') ? ROOM_THEMES.find(t => t.id === id)?.palette : SKINS.find(t => t.id === id)?.palette;
    if (!palette) return undefined;
    const cv = document.createElement('canvas');
    cv.width = pic.width; cv.height = pic.height;
    const ctx = cv.getContext('2d')!;
    ctx.drawImage(pic, 0, 0);
    const image = ctx.getImageData(0, 0, cv.width, cv.height);
    const d = image.data;
    const tones = [palette.woodDark, palette.wood, palette.sage, palette.mist, palette.coral, palette.wall ?? palette.white]
      .map(c => parseInt((c ?? '#ffffff').slice(1), 16));
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const light = (r + 2 * g + b) / 4;
      if (light < 50 || light > 244) continue;
      const tone = tones[g > r ? (b > g ? 3 : 2) : b > g * 0.86 && r > g * 1.35 ? 4 : light > 194 ? 5 : light < 125 ? 0 : 1];
      for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * 0.32 + (((tone >> (16 - j * 8)) & 255) + (light - 165) * 0.63) * 0.68;
    }
    ctx.putImageData(image, 0, 0);
    if (this.isPixel(pic)) this.pixelArt.add(cv);
    else this.paintedVariants.add(cv);
    this.colorVariants.set(name, cv);
    return cv;
  }

  /** 只对随包附带的默认图片使用配套的定位数据。 */
  isBundled(key: string, pic?: Pic): boolean {
    return !!pic && this.from.get(key) === 'file' && (this.pics.get(key) === pic || this.isPixel(pic) || this.paintedVariants.has(pic));
  }
  status(key: string): 'upload' | 'file' | 'code' { return this.from.get(key) ?? 'code'; }
  onChange(fn: (key: string) => void) { this.listeners.add(fn); }

  private toCanvas(img: HTMLImageElement, slot: Slot, removeWhite: boolean, pixel = false): Pic {
    // 内置像素猫每个逻辑像素为 4×4。缓存原网格，只为出场的猫展开完整动作图。
    const scale = slot.kind !== 'pet' ? 1 : pixel ? 4 : this.theme === 'gouache' ? 2 : 1;
    const cv = document.createElement('canvas'); cv.width = img.naturalWidth / scale; cv.height = img.naturalHeight / scale;
    const ctx = cv.getContext('2d', { willReadFrequently: removeWhite })!;
    ctx.imageSmoothingEnabled = !pixel;
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    if (removeWhite) knockOutWhite(ctx, cv.width, cv.height, slot.kind === 'pet' ? cv.width / 4 : 0);
    return cv;
  }
  private defaultRemoveWhite(slot: Slot) {
    return slot.kind === 'pet' ? ASSETS.removeWhiteBackground.pets : slot.kind === 'object' ? ASSETS.removeWhiteBackground.objects : false;
  }

  private async loadSlot(slot: Slot) {
    this.pics.delete(slot.key); this.from.delete(slot.key);
    try {
      const raw = this.preview ? null : await blobs.get('asset:' + slot.key);
      if (raw) {
        const { url, removeWhite } = JSON.parse(raw) as { url: string; removeWhite: boolean };
        this.pics.set(slot.key, this.toCanvas(await loadImage(url), slot, removeWhite)); this.from.set(slot.key, 'upload');
        return;
      }
    } catch { /* 读不出来就继续找文件 */ }
    const paths = this.theme === 'pixel' && PIXEL_ART.files.has(slot.src) ? [PIXEL_ART.base, ''] : [''];
    for (const prefix of paths) {
      if (bundled && !bundled.has(prefix + slot.src)) continue;
      try {
        const img = await loadImage(ASSETS.base + prefix + slot.src);
        const pic = this.toCanvas(img, slot, !prefix && this.defaultRemoveWhite(slot), !!prefix);
        if (prefix) this.pixelArt.add(pic);
        this.pics.set(slot.key, pic); this.from.set(slot.key, 'file');
        return;
      } catch { /* 单张图片损坏或缺失时，继续尝试默认图，最后用程序画。 */ }
    }
  }

  async loadAll(dev: boolean) {
    this.theme = selectedTheme(dev);
    try { await loadIcons(this.theme); } catch (error) { console.warn('图标读取失败，使用原符号', error); }
    this.colorVariants.clear();
    const slots = this.slots();
    await Promise.all(slots.filter(s => s.kind !== 'pet').map(s => this.loadSlot(s)));
    for (const slot of slots) if (slot.kind === 'pet') await this.loadSlot(slot);
  }

  /** 在页面里上传一张图来预览（存在这个浏览器里） */
  async upload(key: string, file: File, removeWhite: boolean): Promise<boolean> {
    return this.uploadDataUrl(key, await fileToDataUrl(file), removeWhite);
  }
  async uploadDataUrl(key: string, url: string, removeWhite: boolean): Promise<boolean> {
    const slot = this.slots().find((s) => s.key === key); if (!slot) return false;
    const saved = await blobs.set('asset:' + key, JSON.stringify({ url, removeWhite }));
    await this.loadSlot(slot);
    this.listeners.forEach((l) => l(key));
    return saved;
  }

  async clear(key: string) {
    const slot = this.slots().find((s) => s.key === key); if (!slot) return;
    await blobs.remove('asset:' + key);
    await this.loadSlot(slot);
    this.listeners.forEach((l) => l(key));
  }
}
