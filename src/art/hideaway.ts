import { ASSETS } from '../assets.config';

// 内置两套画的洞口大小不同。房间和相册共用同一组边界和猫脸定位。
export function tunnelHole(pixel: boolean, x: number, y: number, w: number, h: number) {
  return pixel ? { x: x + w * .34, y: y - h * .5, rx: w * .143, ry: h * .438 }
    : { x: x + w * .362, y: y - h * .497, rx: w * .088, ry: h * .395 };
}

export function hideSpot(kind: string, pixel: boolean, x: number, y: number, w: number, h: number, scale: number, asleep = false) {
  if (kind === 'tunnel') {
    const hole = tunnelHole(pixel, x, y, w, h);
    return { x: hole.x - (pixel ? 45 : 57) * scale, y: hole.y + (asleep && !pixel ? 52 : 86) * scale };
  }
  if (kind !== 'box' && (kind !== 'basket' || pixel)) return null;
  const rim = y - h * (1 - ASSETS.objects[kind].frontFrom!);
  return { x: x - (pixel ? 0 : 18) * scale, y: rim + (asleep && !pixel ? 27 : 56) * scale };
}
