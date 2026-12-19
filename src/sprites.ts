// 读取精灵图：默认宠物和上传的宠物走同一套格式。
import { CanvasSource, Rectangle, Texture } from 'pixi.js';
import { SPRITE, type ActionName, type ExtraAction } from './config';

const C = SPRITE.cell;
const N = SPRITE.framesPerRow;

export interface SpriteSet {
  id: string;
  sheet: HTMLCanvasElement;
  rows: number;
  avatar: HTMLCanvasElement;
  tex: Texture[][];
  /** 第二张精灵图（爬梯子等），没有就是空的 */
  tex2: Texture[][];
  pixel?: boolean;
}

/** 内置像素猫和水粉猫分别缓存 64×64 和 128×128 的格子，Pixi 的坐标和锚点仍然按 256×256 计算。 */
function sheetSource(sheet: HTMLCanvasElement, pixel: boolean) {
  if (!pixel && sheet.width === N * C) return Texture.from(sheet).source;
  return new CanvasSource({ resource: sheet, resolution: sheet.width / (N * C), scaleMode: pixel ? 'nearest' : 'linear' });
}

/** sheet2 = 第二张精灵图（没有就不传） */
export function buildSet(id: string, sheet: HTMLCanvasElement, avatar?: HTMLCanvasElement | null, sheet2?: HTMLCanvasElement | null, pixel = false): SpriteSet {
  const rows = Math.min(SPRITE.rows.length, Math.floor(sheet.height * N / sheet.width));
  const source = sheetSource(sheet, pixel);
  const tex: Texture[][] = [];
  for (let r = 0; r < rows; r++) {
    tex.push(Array.from({ length: N }, (_, f) => new Texture({ source, frame: new Rectangle(f * C, r * C, C, C) })));
  }
  const tex2: Texture[][] = [];
  if (sheet2) {
    const source2 = sheetSource(sheet2, pixel);
    const rows2 = Math.min(SPRITE.rows2.length, Math.floor(sheet2.height * N / sheet2.width));
    for (let r = 0; r < rows2; r++) tex2.push(Array.from({ length: N }, (_, f) => new Texture({ source: source2, frame: new Rectangle(f * C, r * C, C, C) })));
  }
  return { id, sheet, rows, avatar: avatar ?? firstFrame(sheet, pixel), tex, tex2, pixel };
}

/** 第二张精灵图里某个动作的一帧；没有这张图（或这一行）时返回 null，调用的地方用第一张里的代替动作 */
export function extraFrame(set: SpriteSet, action: ExtraAction, t: number): Texture | null {
  const r = (SPRITE.rows2 as readonly string[]).indexOf(action); const row = set.tex2[r]; if (!row) return null;
  return row[Math.floor((t / 1000) * (SPRITE.fps2[action] ?? 6)) % N] ?? null;
}

/** 第二张精灵图（只有一行时 256 高也可以）：宽分 4 格，高度是格子的整数倍 */
export function normalizeSheet2(img: HTMLImageElement | HTMLCanvasElement, pixel = false): HTMLCanvasElement | null {
  const cellW = img.width / N; const rows = Math.round(img.height / cellW);
  if (cellW < 32 || rows < 1 || Math.abs(img.height / cellW - rows) > 0.12) return null;
  const use = Math.min(rows, SPRITE.rows2.length); const cv = document.createElement('canvas'); cv.width = C * N; cv.height = C * use;
  const ctx = cv.getContext('2d')!; ctx.imageSmoothingEnabled = !pixel; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, img.width, cellW * use, 0, 0, cv.width, cv.height); return cv;
}

/** 只给面板里的预览动画用的轻量版：不建 Pixi 贴图 */
export function previewSet(sheet: HTMLCanvasElement, pixel = false): SpriteSet {
  return { id: 'preview', sheet, rows: Math.min(SPRITE.rows.length, Math.floor(sheet.height * N / sheet.width)), avatar: sheet, tex: [], tex2: [], pixel };
}

function firstFrame(sheet: HTMLCanvasElement, pixel: boolean) {
  const cv = document.createElement('canvas'); cv.width = C; cv.height = C;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = !pixel;
  const cell = sheet.width / N;
  ctx.drawImage(sheet, 0, 0, cell, cell, 0, 0, C, C);
  return cv;
}

/** 这个动作实际用第几行（缺了的可选动作会换成代替动作） */
export function rowFor(set: SpriteSet, action: ActionName): number {
  let a: string = action;
  for (let i = 0; i < 3; i++) {
    const idx = (SPRITE.rows as readonly string[]).indexOf(a);
    if (idx >= 0 && idx < set.rows) return idx;
    a = SPRITE.fallback[a] ?? 'idle';
  }
  return 0;
}

export const hasRow = (set: SpriteSet, action: ActionName) => (SPRITE.rows as readonly string[]).indexOf(action) < set.rows;

export function frameIndex(action: ActionName, t: number) {
  return Math.floor((t / 1000) * (SPRITE.fps[action] ?? 4)) % N;
}

/** 在普通 canvas 上画一帧（明信片、背屏预览、面板里的小动画都用它） */
export function drawFrame(ctx: CanvasRenderingContext2D, set: SpriteSet, action: ActionName, frame: number, x: number, y: number, size: number, flip = false) {
  const r = rowFor(set, action), cell = set.sheet.width / N;
  ctx.save();
  ctx.imageSmoothingEnabled = !set.pixel;
  if (flip) { ctx.translate(x + size, y); ctx.scale(-1, 1); }
  ctx.drawImage(set.sheet, (frame % N) * cell, r * cell, cell, cell, flip ? 0 : x, flip ? 0 : y, size, size);
  ctx.restore();
}

// ---------- 导入上传的图片 ----------

export interface ImportResult { ok: boolean; msg?: string; sheet?: HTMLCanvasElement; rows?: number }

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片读不出来'));
    img.src = src;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as string);
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(file);
  });
}

/** 按格子切开：宽度分成 4 列，每格是正方形，行数由高度决定。大小不是 256 的会自动缩放。 */
export function normalizeSheet(img: HTMLImageElement | HTMLCanvasElement, removeWhite: boolean, pixel = false): ImportResult {
  const cellW = img.width / N;
  const rowsF = img.height / cellW;
  const rows = Math.round(rowsF);
  if (cellW < 32) return { ok: false, msg: '图片太小了' };
  if (Math.abs(rowsF - rows) > 0.12) return { ok: false, msg: `尺寸对不上：宽度分成 4 格后，每格 ${Math.round(cellW)} 像素，高度应该是它的整数倍` };
  if (rows < SPRITE.requiredRows) return { ok: false, msg: `至少要有 ${SPRITE.requiredRows} 行（待机、走路、吃东西、睡觉、开心），这张只有 ${rows} 行` };
  const useRows = Math.min(rows, SPRITE.rows.length);
  const cv = document.createElement('canvas'); cv.width = C * N; cv.height = C * useRows;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = !pixel;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, img.width, cellW * useRows, 0, 0, cv.width, cv.height);
  if (removeWhite) knockOutWhite(ctx, cv.width, cv.height, C);
  return { ok: true, sheet: cv, rows: useRows };
}

/** 去掉和图片边缘连在一起的白色背景（被线条围住的白色不会被去掉）。
 *  cell > 0 时，每一格的四条边都当作起点，这样精灵图格子之间的白色也能去掉。 */
export function knockOutWhite(ctx: CanvasRenderingContext2D, w: number, h: number, cell = 0) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const isWhite = (i: number) => d[i * 4 + 3] > 0 && d[i * 4] > 232 && d[i * 4 + 1] > 232 && d[i * 4 + 2] > 232;
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (i: number) => { if (!seen[i] && isWhite(i)) { seen[i] = 1; stack.push(i); } };
  const cw = cell > 0 ? Math.max(1, Math.round(cell)) : w, ch = cell > 0 ? cw : h;
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y += ch) { push(y * w + x); push(Math.min(h - 1, y + ch - 1) * w + x); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x += cw) { push(y * w + x); push(y * w + Math.min(w - 1, x + cw - 1)); }
  while (stack.length) {
    const i = stack.pop()!;
    d[i * 4 + 3] = 0;
    const x = i % w, y = (i / w) | 0;
    if (x > 0) push(i - 1); if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w); if (y < h - 1) push(i + w);
  }
  ctx.putImageData(img, 0, 0);
}

export function imageToAvatar(img: HTMLImageElement): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = C; cv.height = C;
  const s = Math.min(img.width, img.height);
  cv.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, C, C);
  return cv;
}
