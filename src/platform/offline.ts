import { isNative } from './native';

const enabled = import.meta.env.PROD && !isNative;
export const offline = {
  status: enabled ? '正在检查离线资源' : '',
  retry: false,
};
let registration: ServiceWorkerRegistration | undefined;
let notify: (s: string) => void = () => {};
const ready = '可离线玩';
const waiting = '新版已就绪，关闭所有喵屋窗口后重开';
function show(status: string, retry = false) {
  offline.status = status;
  offline.retry = retry;
}

function verify(worker: ServiceWorker) {
  const channel = new MessageChannel();
  channel.port1.onmessage = event => {
    channel.port1.close();
    if (registration?.installing || registration?.waiting) return;
    if (event.data) show(ready);
    else show('离线资源不完整', true);
  };
  worker.postMessage('meow-check', [channel.port2]);
}

function track(worker: ServiceWorker) {
  const changed = () => {
    switch (worker.state) {
      case 'installing': show('正在准备离线资源'); break;
      case 'installed':
        if (registration?.active) { show(waiting); notify(waiting); }
        break;
      case 'activated': show(ready); notify('离线资源已备好'); break;
      case 'redundant':
        if (!registration?.installing && !registration?.waiting) {
          show(registration?.active ? '更新中断，原版仍可用' : '离线资源未下载完', true);
        }
        break;
    }
  };
  worker.addEventListener('statechange', changed);
  changed();
}

export async function checkOffline() {
  if (!enabled) return;
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    show('此浏览器暂不支持离线游戏');
    return;
  }
  show('正在检查离线资源');
  try {
    const previous = await navigator.serviceWorker.getRegistration('./');
    const scope = new URL('./', location.href).href;
    const existing = previous?.scope === scope && previous.active?.scriptURL === scope + 'sw.js';
    const reg = existing ? previous : await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' });
    if (registration !== reg) {
      registration = reg;
      reg.addEventListener('updatefound', () => { if (reg.installing) track(reg.installing); });
    }
    if (reg.installing) track(reg.installing);
    else if (reg.waiting) show(waiting);
    else if (reg.active) {
      verify(reg.active);
      if (navigator.onLine) void reg.update().catch(() => { /* 离线打开时沿用已安装版本 */ });
    } else show('离线资源未下载完', true);
  } catch {
    show('离线资源未下载完', true);
  }
}

export function startOffline(toast: (s: string) => void) {
  if (!enabled) return;
  notify = toast;
  navigator.serviceWorker?.addEventListener('message', event => {
    const data = event.data;
    if (data?.type === 'meow-progress' && data.total > 0 && event.source === registration?.installing) {
      show('正在准备离线资源 ' + Math.floor(data.completed / data.total * 100) + '%');
    }
  });
  window.addEventListener('online', () => { void checkOffline(); });
  void checkOffline();
}
