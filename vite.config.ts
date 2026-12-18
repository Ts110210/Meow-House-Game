import { defineConfig } from 'vite';
import { readdirSync } from 'node:fs';
import { sep } from 'node:path';

// base 用相对路径：同一份 dist 既能放在网页上预览，也能被 Capacitor 直接装进安卓 App。
export default defineConfig({
  base: './',
  define: {
    __MEOW_IMAGES__: JSON.stringify(readdirSync('public/assets', { recursive: true })
      .filter(name => name.endsWith('.png')).map(name => name.split(sep).join('/')).sort()),
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/game.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
        codeSplitting: false,
      },
    },
  },
});
