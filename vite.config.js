import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 产物是单个 index.html（JS/CSS 全部内联）；manifest / sw / 图标在 public/，原样复制
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: {
    target: 'esnext',
    cssMinify: true,
    cssTarget: 'esnext',
    chunkSizeWarningLimit: 2000,
  },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
