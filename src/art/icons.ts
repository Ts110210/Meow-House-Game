// 共用图标表。按物品 ID 优先取图，保留原符号用于本机导入和读取失败时的回退。
export const ICON_COLUMNS = 12;
export const ICON_SIZE = 32;
export const ICON_KEYS = [
  '🐟 🥣 🥫 🍱 📷 🛟 ☂ 🥾 ⛺ 🍢 🍪 🔔',
  '🧶 ⚙ 📦 🧺 🌿 🕳 🔮 🔥 🪶 🪵 ⚽ 🗼',
  '💡 🏮 🛋 🦁 🍯 ☕ 🥮 🐚 🧋 🐘 🪷 🌼',
  '🎭 🍵 🍓 🗿 🪔 👒 🦪 🪴 🦜 🍚 🤍 ✨',
  '🧭 ♂ ♀ 🌸 🌱 🍀 🍁 🍂 🌰 ❄ 🌲 🔴',
  '🛏 🎣 💗 🌧 😾 🐾 🦋 🔘 🪨 🎀 🟤 🍾',
  '🔵 🦗 🌾 ⛵ 🤚 🏠 🧳 🌳 💞 🟨 🖼 🟦',
  '🟩 🌞 🕯 🌙 📚 🌏 ⛄ 🏆 🌊 🎁 🔁 ✉',
  '✅ ⬜ 🔒 📔 ☀ paperumbrella shellchime petalWhite firefly featherCharm shellBox feeder',
  'catgrass wand lamp sidelamp globe mat poster leafpic duopic triopic vase bigplant',
  'jar wreath lantern parcel goldframe rug nightlight shelf pitcherplant note fry holly',
  'bell pendantShelf sprout dandelion yarnend shell sunpic neighbor family album decorate fishpond',
].flatMap(row => row.split(' '));
const tiles = new Map<string, HTMLCanvasElement>();
export const ICON_PATH = 'assets/ui/pixel-icons.png';

export const GOUACHE_ICON_PATH = 'assets/ui/gouache-icons.png';
export const GOUACHE_ICON_SIZE = 80;
export async function loadIcons(theme: 'pixel' | 'gouache' | 'auto') {
  tiles.clear();
  if (theme === 'auto') return;
  const size = theme === 'pixel' ? ICON_SIZE : GOUACHE_ICON_SIZE;
  const image = new Image();
  image.src = theme === 'pixel' ? ICON_PATH : GOUACHE_ICON_PATH;
  await image.decode();
  if (image.width !== ICON_COLUMNS * size || image.height !== Math.ceil(ICON_KEYS.length / ICON_COLUMNS) * size) {
    throw new Error('图标表尺寸不匹配');
  }
  ICON_KEYS.forEach((key, i) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    cv.getContext('2d')!.drawImage(image, i % ICON_COLUMNS * size, Math.floor(i / ICON_COLUMNS) * size,
      size, size, 0, 0, size, size);
    tiles.set(key, cv);
  });
}

export function iconKey(symbol: string, itemId?: string) {
  if (itemId && ICON_KEYS.includes(itemId)) return itemId;
  const s = symbol.replace(/\ufe0f/g, '');
  return s === '♥' || s === '❤' ? '💗' : s;
}

export function pixelIcon(symbol: string, itemId?: string) {
  return tiles.get(iconKey(symbol, itemId));
}
